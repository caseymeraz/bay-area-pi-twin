import crypto from 'node:crypto';
import type {
  PersonaProfile,
  ProviderConfig,
  SurveyRequest,
  SurveyRun,
  TwinSurveyAnswer,
  TwinSurveyResponse,
} from '../../../shared/types.js';
import { getPersonasByIds, listPersonas, saveSurveyRun } from '../db/repositories.js';
import { simulateSurveyAnswers } from '../llm/offlineSimulator.js';
import { buildSurveyPrompts } from '../llm/promptBuilder.js';
import { createLiveProvider, PROVIDER_DEFAULTS } from '../llm/providerFactory.js';

async function runSurveyForPersona(
  persona: PersonaProfile,
  req: SurveyRequest,
  providerConfig: ProviderConfig
): Promise<TwinSurveyResponse> {
  const fallback = simulateSurveyAnswers(persona, req.questions);
  let answers: TwinSurveyAnswer[] = fallback;

  const live = createLiveProvider(providerConfig);
  if (live) {
    const prompts = buildSurveyPrompts(persona, req.title, req.questions);
    const parsed = await live.generateJSON<{ answers?: Partial<TwinSurveyAnswer>[] }>(
      prompts.system,
      prompts.user
    );
    if (Array.isArray(parsed.answers)) {
      answers = req.questions.map((q, idx) => {
        const fb = fallback[idx];
        const raw = parsed.answers!.find((a) => a.questionId === q.id) ?? parsed.answers![idx];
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
        return {
          questionId: q.id,
          rationale: raw.rationale || fb.rationale,
        };
      });
    }
  }

  return {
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
}

export async function runSurvey(
  req: SurveyRequest,
  providerConfig: ProviderConfig,
  onProgress?: (event: { index: number; total: number; response: TwinSurveyResponse }) => void
): Promise<SurveyRun> {
  const personas =
    req.personaIds && req.personaIds.length > 0
      ? getPersonasByIds(req.personaIds)
      : listPersonas().slice(0, 18);

  if (personas.length === 0) {
    throw new Error('No personas selected for survey run.');
  }
  if (!req.questions || req.questions.length === 0) {
    throw new Error('Survey must contain at least one question.');
  }

  const responses: TwinSurveyResponse[] = [];
  const concurrency = providerConfig.provider === 'offline' ? 6 : 4;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < personas.length) {
      const idx = cursor++;
      const res = await runSurveyForPersona(personas[idx], req, providerConfig);
      responses[idx] = res;
      onProgress?.({
        index: responses.filter(Boolean).length,
        total: personas.length,
        response: res,
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, personas.length) }, () => worker()));

  const run: SurveyRun = {
    id: `sv-${crypto.randomUUID().slice(0, 10)}`,
    title: req.title.trim() || 'Bay Area PI Synthetic Survey',
    description: req.description?.trim() ?? '',
    provider: providerConfig.provider,
    model: providerConfig.model || PROVIDER_DEFAULTS[providerConfig.provider].defaultModel,
    questions: req.questions,
    personaIds: personas.map((p) => p.id),
    responses,
    createdAt: new Date().toISOString(),
  };

  saveSurveyRun(run);
  return run;
}

function csvEscape(val: string | number | undefined): string {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeSurveyToCsv(run: SurveyRun): string {
  const headers = [
    'persona_id',
    'persona_name',
    'city',
    'hiring_segment',
    'language',
    'accident_stage',
    'health_insurance',
    ...run.questions.flatMap((q, i) => [`Q${i + 1}_answer`, `Q${i + 1}_rationale`]),
  ];

  const rows = run.responses.map((r) => {
    const qCells = run.questions.flatMap((q) => {
      const a = r.answers.find((ans) => ans.questionId === q.id);
      const val = a?.choiceValue ?? (a?.likertValue != null ? String(a.likertValue) : a?.rationale ?? '');
      return [val, a?.rationale ?? ''];
    });
    return [
      r.personaId,
      r.personaName,
      r.city,
      r.hiringSegment,
      r.languageLabel,
      r.accidentStage,
      r.healthInsurance,
      ...qCells,
    ]
      .map(csvEscape)
      .join(',');
  });

  return [headers.map(csvEscape).join(','), ...rows].join('\n');
}
