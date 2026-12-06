import type {
  CityPrior,
  ExportRequest,
  ExportResult,
  FocusGroupPreset,
  FocusGroupRequest,
  FocusGroupRun,
  GenerateCohortRequest,
  LegalContextRule,
  PersonaProfile,
  ProviderCatalogEntry,
  ProviderConfig,
  RoleplayLanguageMode,
  RoleplayMessage,
  RoleplayMode,
  RoleplayScorecard,
  RoleplaySession,
  SurveyRequest,
  SurveyRun,
  SurveyTemplate,
  TwinFocusGroupResponse,
  TwinSurveyAnswer,
  TwinSurveyResponse,
} from '../../../shared/types';
import { BAY_AREA_PRIOR_LIST } from '../../../shared/data/bayAreaPriors';
import { CA_PI_LEGAL_RULES } from '../../../shared/data/caLegalContext';
import { generateCalibratedCohort } from '../../../shared/data/cohortGenerator';
import { SEED_PERSONAS } from '../../../shared/data/seedPersonas';
import { FOCUS_GROUP_PRESETS, SURVEY_TEMPLATES } from '../../../shared/data/templates';
import { generateExportFromPersonas } from '../../../shared/engine/exportEngine';
import {
  computeFocusGroupAggregate,
  evaluateFocusGroupPersona,
} from '../../../shared/engine/focusGroupMath';
import {
  buildProviderCatalog,
  createUniversalLiveProvider,
  PROVIDER_DEFAULTS,
} from '../../../shared/engine/llmAdapters';
import {
  simulateRoleplayOpening,
  simulateRoleplayTurn,
  simulateScorecard,
  simulateSurveyAnswers,
} from '../../../shared/engine/offlineSimulator';
import {
  buildRoleplayTurnPrompts,
  buildScorecardPrompts,
  buildSurveyPrompts,
} from '../../../shared/engine/promptBuilder';

const LS_PERSONAS = 'baytwin_pi_personas_v1';
const LS_FOCUS_GROUPS = 'baytwin_pi_focus_groups_v1';
const LS_ROLEPLAY = 'baytwin_pi_roleplay_sessions_v1';
const LS_SURVEYS = 'baytwin_pi_surveys_v1';

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writeStore<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function loadPersonas(): PersonaProfile[] {
  const saved = readStore<PersonaProfile[] | null>(LS_PERSONAS, null);
  if (saved && saved.length > 0) return saved;
  writeStore(LS_PERSONAS, SEED_PERSONAS);
  return [...SEED_PERSONAS];
}

export function browserFetchPriors(): {
  cities: CityPrior[];
  legalRules: LegalContextRule[];
  focusGroupPresets: FocusGroupPreset[];
  surveyTemplates: SurveyTemplate[];
} {
  return {
    cities: BAY_AREA_PRIOR_LIST,
    legalRules: CA_PI_LEGAL_RULES,
    focusGroupPresets: FOCUS_GROUP_PRESETS,
    surveyTemplates: SURVEY_TEMPLATES,
  };
}

export function browserFetchPersonas(): { personas: PersonaProfile[]; total: number } {
  const personas = loadPersonas();
  return { personas, total: personas.length };
}

export function browserGenerateCohort(req: GenerateCohortRequest): {
  generated: PersonaProfile[];
  count: number;
} {
  const generated = generateCalibratedCohort(req);
  const current = loadPersonas();
  writeStore(LS_PERSONAS, [...current, ...generated]);
  return { generated, count: generated.length };
}

export function browserDeletePersona(id: string): { deleted: boolean } {
  const current = loadPersonas();
  const target = current.find((p) => p.id === id);
  if (!target) throw new Error('Persona not found');
  if (target.isFlagship) {
    throw new Error('Flagship Bay Area calibration personas cannot be deleted.');
  }
  writeStore(
    LS_PERSONAS,
    current.filter((p) => p.id !== id)
  );
  return { deleted: true };
}

export function browserFetchFocusGroupRuns(): { runs: FocusGroupRun[] } {
  return { runs: readStore<FocusGroupRun[]>(LS_FOCUS_GROUPS, []) };
}

export async function browserStreamFocusGroupRun(
  req: FocusGroupRequest,
  providerConfig: ProviderConfig,
  onProgress: (ev: { index: number; total: number; response: TwinFocusGroupResponse }) => void
): Promise<FocusGroupRun> {
  const all = loadPersonas();
  const personas =
    req.personaIds.length > 0
      ? req.personaIds
          .map((id) => all.find((p) => p.id === id))
          .filter((p): p is PersonaProfile => Boolean(p))
      : all.slice(0, 18);

  if (personas.length === 0) {
    throw new Error('Select at least one digital twin persona to run the focus group.');
  }

  const responses: TwinFocusGroupResponse[] = [];
  const concurrency = providerConfig.provider === 'offline' ? 4 : 3;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < personas.length) {
      const idx = cursor++;
      const persona = personas[idx];
      const res = await evaluateFocusGroupPersona(persona, req, providerConfig);
      responses[idx] = res;
      if (providerConfig.provider === 'offline') {
        await new Promise((r) => setTimeout(r, 25));
      }
      onProgress({
        index: responses.filter(Boolean).length,
        total: personas.length,
        response: res,
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, personas.length) }, () => worker()));

  const run: FocusGroupRun = {
    id: `fg-${globalThis.crypto.randomUUID().slice(0, 10)}`,
    title: req.title.trim() || `${req.assetType.replace(/_/g, ' ')} Focus Group`,
    assetType: req.assetType,
    mode: req.mode,
    provider: providerConfig.provider,
    model: providerConfig.model || PROVIDER_DEFAULTS[providerConfig.provider].defaultModel,
    variantA: req.variantA,
    variantB: req.mode === 'ab_test' ? req.variantB : undefined,
    personaIds: personas.map((p) => p.id),
    responses,
    aggregate: computeFocusGroupAggregate(responses, req.mode),
    createdAt: new Date().toISOString(),
  };

  const prev = readStore<FocusGroupRun[]>(LS_FOCUS_GROUPS, []);
  writeStore(LS_FOCUS_GROUPS, [run, ...prev].slice(0, 25));
  return run;
}

export function browserFetchRoleplaySessions(): {
  sessions: Omit<RoleplaySession, 'messages'>[];
} {
  const all = readStore<RoleplaySession[]>(LS_ROLEPLAY, []);
  return {
    sessions: all.map(({ messages: _messages, ...meta }) => meta),
  };
}

export function browserFetchRoleplaySession(id: string): { session: RoleplaySession } {
  const all = readStore<RoleplaySession[]>(LS_ROLEPLAY, []);
  const found = all.find((s) => s.id === id);
  if (!found) throw new Error('Roleplay session not found');
  return { session: found };
}

export function browserCreateRoleplaySession(
  params: {
    personaId: string;
    mode: RoleplayMode;
    languageMode: RoleplayLanguageMode;
  },
  providerConfig: ProviderConfig
): { session: RoleplaySession } {
  const persona = loadPersonas().find((p) => p.id === params.personaId);
  if (!persona) throw new Error('Selected digital twin persona not found.');

  const initialTrust = Math.max(
    20,
    Math.min(
      72,
      Math.round(
        persona.psychometrics.attorneyHiringIntent * 0.55 +
          (100 - persona.psychometrics.billboardSkepticism) * 0.25 +
          12
      )
    )
  );

  const now = new Date().toISOString();
  const sessionId = `rp-${globalThis.crypto.randomUUID().slice(0, 10)}`;
  const opening = simulateRoleplayOpening(persona, params.mode, params.languageMode);

  const openingMsg: RoleplayMessage = {
    id: `msg-${globalThis.crypto.randomUUID().slice(0, 10)}`,
    sessionId,
    role: 'twin',
    content: opening.content,
    englishTranslation: opening.englishTranslation,
    trustScoreAfter: initialTrust,
    trustDelta: 0,
    internalThought: opening.internalThought,
    createdAt: now,
  };

  const session: RoleplaySession = {
    id: sessionId,
    personaId: persona.id,
    personaName: persona.name,
    personaCity: persona.city,
    personaLanguage: persona.languageLabel,
    mode: params.mode,
    languageMode: params.languageMode,
    provider: providerConfig.provider,
    model: providerConfig.model || PROVIDER_DEFAULTS[providerConfig.provider].defaultModel,
    currentTrustScore: initialTrust,
    initialTrustScore: initialTrust,
    status: 'active',
    messages: [openingMsg],
    createdAt: now,
    updatedAt: now,
  };

  const prev = readStore<RoleplaySession[]>(LS_ROLEPLAY, []);
  writeStore(LS_ROLEPLAY, [session, ...prev].slice(0, 25));
  return { session };
}

export async function browserPostRoleplayMessage(
  sessionId: string,
  userText: string,
  providerConfig: ProviderConfig
): Promise<{ session: RoleplaySession; twinMessage: RoleplayMessage }> {
  const all = readStore<RoleplaySession[]>(LS_ROLEPLAY, []);
  const session = all.find((s) => s.id === sessionId);
  if (!session) throw new Error('Roleplay session not found');
  const persona = loadPersonas().find((p) => p.id === session.personaId);
  if (!persona) throw new Error('Persona associated with session not found');

  const userMsg: RoleplayMessage = {
    id: `msg-${globalThis.crypto.randomUUID().slice(0, 10)}`,
    sessionId,
    role: 'user',
    content: userText.trim(),
    createdAt: new Date().toISOString(),
  };

  const live = createUniversalLiveProvider(providerConfig);
  const turnCount = session.messages.filter((m) => m.role === 'user').length;
  const fallback = simulateRoleplayTurn(
    persona,
    session.mode,
    session.languageMode,
    session.currentTrustScore,
    userMsg.content,
    turnCount
  );

  let reply = fallback.reply;
  let englishTranslation = fallback.englishTranslation;
  let trustDelta = fallback.trustDelta;
  let internalThought = fallback.internalThought;
  let addressedConcerns = fallback.addressedConcerns;
  let missedOpportunities = fallback.missedOpportunities;

  if (live) {
    const prompts = buildRoleplayTurnPrompts(
      persona,
      session.mode,
      session.languageMode,
      session.currentTrustScore,
      session.messages.map((m) => ({ role: m.role, content: m.content })),
      userMsg.content
    );
    const parsed = await live.generateJSON<{
      reply?: string;
      englishTranslation?: string | null;
      trustDelta?: number;
      internalThought?: string;
      addressedConcerns?: string[];
      missedOpportunities?: string[];
    }>(prompts.system, prompts.user);

    reply = parsed.reply?.trim() || fallback.reply;
    englishTranslation = parsed.englishTranslation || undefined;
    trustDelta =
      typeof parsed.trustDelta === 'number' && Number.isFinite(parsed.trustDelta)
        ? Math.max(-15, Math.min(15, Math.round(parsed.trustDelta)))
        : fallback.trustDelta;
    internalThought = parsed.internalThought || fallback.internalThought;
    addressedConcerns = Array.isArray(parsed.addressedConcerns)
      ? parsed.addressedConcerns.slice(0, 3)
      : fallback.addressedConcerns;
    missedOpportunities = Array.isArray(parsed.missedOpportunities)
      ? parsed.missedOpportunities.slice(0, 2)
      : fallback.missedOpportunities;
  }

  const nextTrustScore = Math.max(5, Math.min(98, session.currentTrustScore + trustDelta));

  const twinMessage: RoleplayMessage = {
    id: `msg-${globalThis.crypto.randomUUID().slice(0, 10)}`,
    sessionId,
    role: 'twin',
    content: reply,
    englishTranslation,
    trustScoreAfter: nextTrustScore,
    trustDelta,
    internalThought,
    addressedConcerns,
    missedOpportunities,
    createdAt: new Date(Date.now() + 10).toISOString(),
  };

  const updated: RoleplaySession = {
    ...session,
    currentTrustScore: nextTrustScore,
    messages: [...session.messages, userMsg, twinMessage],
    updatedAt: new Date().toISOString(),
  };

  writeStore(
    LS_ROLEPLAY,
    all.map((s) => (s.id === sessionId ? updated : s))
  );
  return { session: updated, twinMessage };
}

export async function browserRequestRoleplayScorecard(
  sessionId: string,
  providerConfig: ProviderConfig
): Promise<{ session: RoleplaySession }> {
  const all = readStore<RoleplaySession[]>(LS_ROLEPLAY, []);
  const session = all.find((s) => s.id === sessionId);
  if (!session) throw new Error('Roleplay session not found');
  const persona = loadPersonas().find((p) => p.id === session.personaId);
  if (!persona) throw new Error('Persona associated with session not found');

  const userMessages = session.messages.filter((m) => m.role === 'user').map((m) => m.content);
  const addressedAll = session.messages.flatMap((m) => m.addressedConcerns ?? []);
  const missedAll = session.messages.flatMap((m) => m.missedOpportunities ?? []);

  const fallback = simulateScorecard(
    persona,
    session.currentTrustScore,
    userMessages,
    addressedAll,
    missedAll
  );

  let scorecard: RoleplayScorecard = fallback;
  const live = createUniversalLiveProvider(providerConfig);

  if (live && userMessages.length > 0) {
    const prompts = buildScorecardPrompts(
      persona,
      session.mode,
      session.messages.map((m) => ({ role: m.role, content: m.content })),
      session.currentTrustScore
    );
    const parsed = await live.generateJSON<Partial<RoleplayScorecard>>(prompts.system, prompts.user);
    scorecard = {
      overallScore:
        typeof parsed.overallScore === 'number'
          ? Math.max(0, Math.min(100, Math.round(parsed.overallScore)))
          : fallback.overallScore,
      outcome: parsed.outcome ?? fallback.outcome,
      rubrics: {
        empathyAndDeescalation: parsed.rubrics?.empathyAndDeescalation ?? fallback.rubrics.empathyAndDeescalation,
        feeAndProcessTransparency:
          parsed.rubrics?.feeAndProcessTransparency ?? fallback.rubrics.feeAndProcessTransparency,
        caLegalAccuracy: parsed.rubrics?.caLegalAccuracy ?? fallback.rubrics.caLegalAccuracy,
        objectionResolution: parsed.rubrics?.objectionResolution ?? fallback.rubrics.objectionResolution,
        conversionReadiness: parsed.rubrics?.conversionReadiness ?? fallback.rubrics.conversionReadiness,
      },
      strengths: Array.isArray(parsed.strengths) && parsed.strengths.length > 0 ? parsed.strengths : fallback.strengths,
      improvements:
        Array.isArray(parsed.improvements) && parsed.improvements.length > 0
          ? parsed.improvements
          : fallback.improvements,
      summary: parsed.summary || fallback.summary,
      generatedAt: new Date().toISOString(),
    };
  }

  const updated: RoleplaySession = {
    ...session,
    status: 'completed',
    scorecard,
    updatedAt: new Date().toISOString(),
  };

  writeStore(
    LS_ROLEPLAY,
    all.map((s) => (s.id === sessionId ? updated : s))
  );
  return { session: updated };
}

export function browserFetchSurveyRuns(): { runs: SurveyRun[] } {
  return { runs: readStore<SurveyRun[]>(LS_SURVEYS, []) };
}

export async function browserStreamSurveyRun(
  req: SurveyRequest,
  providerConfig: ProviderConfig,
  onProgress: (ev: { index: number; total: number; response: TwinSurveyResponse }) => void
): Promise<SurveyRun> {
  const all = loadPersonas();
  const personas =
    req.personaIds.length > 0
      ? req.personaIds
          .map((id) => all.find((p) => p.id === id))
          .filter((p): p is PersonaProfile => Boolean(p))
      : all.slice(0, 18);

  if (personas.length === 0) throw new Error('No personas selected for survey run.');

  const live = createUniversalLiveProvider(providerConfig);
  const responses: TwinSurveyResponse[] = [];
  const concurrency = providerConfig.provider === 'offline' ? 5 : 3;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < personas.length) {
      const idx = cursor++;
      const persona = personas[idx];
      const fallback = simulateSurveyAnswers(persona, req.questions);
      let answers: TwinSurveyAnswer[] = fallback;

      if (live) {
        const prompts = buildSurveyPrompts(persona, req.title, req.questions);
        const parsed = await live.generateJSON<{ answers?: Partial<TwinSurveyAnswer>[] }>(
          prompts.system,
          prompts.user
        );
        if (Array.isArray(parsed.answers)) {
          answers = req.questions.map((q, qIdx) => {
            const fb = fallback[qIdx];
            const raw = parsed.answers!.find((a) => a.questionId === q.id) ?? parsed.answers![qIdx];
            if (!raw) return fb;
            if (q.type === 'likert_5') {
              const v =
                typeof raw.likertValue === 'number' && raw.likertValue >= 1 && raw.likertValue <= 5
                  ? Math.round(raw.likertValue)
                  : fb.likertValue;
              return { questionId: q.id, likertValue: v, rationale: raw.rationale || fb.rationale };
            }
            if ((q.type === 'single_choice' || q.type === 'ab_choice') && q.options?.length) {
              const exact = q.options.find(
                (o) => o.toLowerCase() === String(raw.choiceValue ?? '').toLowerCase()
              );
              const fuzzy =
                exact ??
                q.options.find((o) =>
                  o.toLowerCase().includes(String(raw.choiceValue ?? '').toLowerCase().slice(0, 18))
                );
              return {
                questionId: q.id,
                choiceValue: fuzzy ?? fb.choiceValue,
                rationale: raw.rationale || fb.rationale,
              };
            }
            return { questionId: q.id, rationale: raw.rationale || fb.rationale };
          });
        }
      } else {
        await new Promise((r) => setTimeout(r, 20));
      }

      const res: TwinSurveyResponse = {
        personaId: persona.id,
        personaName: persona.name,
        city: persona.city,
        hiringSegment: persona.psychometrics.hiringSegment,
        primaryLanguage: persona.primaryLanguage,
        languageLabel: persona.languageLabel,
        accidentStage: persona.crashContext.accidentStage,
        healthInsurance: persona.crashContext.healthInsurance,
        answers,
      };
      responses[idx] = res;
      onProgress({
        index: responses.filter(Boolean).length,
        total: personas.length,
        response: res,
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, personas.length) }, () => worker()));

  const run: SurveyRun = {
    id: `sv-${globalThis.crypto.randomUUID().slice(0, 10)}`,
    title: req.title.trim() || 'Bay Area PI Synthetic Survey',
    description: req.description?.trim() ?? '',
    provider: providerConfig.provider,
    model: providerConfig.model || PROVIDER_DEFAULTS[providerConfig.provider].defaultModel,
    questions: req.questions,
    personaIds: personas.map((p) => p.id),
    responses,
    createdAt: new Date().toISOString(),
  };

  const prev = readStore<SurveyRun[]>(LS_SURVEYS, []);
  writeStore(LS_SURVEYS, [run, ...prev].slice(0, 25));
  return run;
}

export function browserGenerateExport(req: ExportRequest): { export: ExportResult } {
  const all = loadPersonas();
  const personas =
    req.personaIds.length > 0
      ? req.personaIds
          .map((id) => all.find((p) => p.id === id))
          .filter((p): p is PersonaProfile => Boolean(p))
      : all;
  return {
    export: generateExportFromPersonas(req.format, personas, req.useCase ?? 'intake_roleplay'),
  };
}

export function browserFetchProviderCatalog(): { providers: ProviderCatalogEntry[] } {
  return { providers: buildProviderCatalog() };
}

export async function browserTestProviderConfig(config: ProviderConfig): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
}> {
  if (config.provider === 'offline') {
    return {
      ok: true,
      latencyMs: 1,
      message: 'Calibrated Offline Psychometric Simulator is ready (zero API key required).',
    };
  }
  try {
    const live = createUniversalLiveProvider(config);
    if (!live) return { ok: false, latencyMs: 0, message: 'Unable to initialize provider.' };
    return await live.testConnection();
  } catch (err) {
    return {
      ok: false,
      latencyMs: 0,
      message: err instanceof Error ? err.message : 'Provider connection failed',
    };
  }
}
