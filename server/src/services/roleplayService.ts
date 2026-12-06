import crypto from 'node:crypto';
import type {
  ProviderConfig,
  RoleplayLanguageMode,
  RoleplayMessage,
  RoleplayMode,
  RoleplayScorecard,
  RoleplaySession,
} from '../../../shared/types.js';
import {
  addRoleplayMessage,
  createRoleplaySessionRecord,
  getPersonaById,
  getRoleplaySessionById,
  updateRoleplaySessionState,
} from '../db/repositories.js';
import {
  simulateRoleplayOpening,
  simulateRoleplayTurn,
  simulateScorecard,
} from '../llm/offlineSimulator.js';
import { buildRoleplayTurnPrompts, buildScorecardPrompts } from '../llm/promptBuilder.js';
import { createLiveProvider, PROVIDER_DEFAULTS } from '../llm/providerFactory.js';

export async function startRoleplaySession(
  params: {
    personaId: string;
    mode: RoleplayMode;
    languageMode: RoleplayLanguageMode;
  },
  providerConfig: ProviderConfig
): Promise<RoleplaySession> {
  const persona = getPersonaById(params.personaId);
  if (!persona) {
    throw new Error('Selected digital twin persona not found.');
  }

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
  const sessionId = `rp-${crypto.randomUUID().slice(0, 10)}`;
  const model = providerConfig.model || PROVIDER_DEFAULTS[providerConfig.provider].defaultModel;

  createRoleplaySessionRecord({
    id: sessionId,
    personaId: persona.id,
    personaName: persona.name,
    personaCity: persona.city,
    personaLanguage: persona.languageLabel,
    mode: params.mode,
    languageMode: params.languageMode,
    provider: providerConfig.provider,
    model,
    currentTrustScore: initialTrust,
    initialTrustScore: initialTrust,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  const opening = simulateRoleplayOpening(persona, params.mode, params.languageMode);

  const openingMessage: RoleplayMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 10)}`,
    sessionId,
    role: 'twin',
    content: opening.content,
    englishTranslation: opening.englishTranslation,
    trustScoreAfter: initialTrust,
    trustDelta: 0,
    internalThought: opening.internalThought,
    createdAt: new Date(Date.now() + 10).toISOString(),
  };

  addRoleplayMessage(openingMessage);
  return getRoleplaySessionById(sessionId)!;
}

export async function sendRoleplayMessage(
  sessionId: string,
  userText: string,
  providerConfig: ProviderConfig
): Promise<{ session: RoleplaySession; twinMessage: RoleplayMessage }> {
  const session = getRoleplaySessionById(sessionId);
  if (!session) throw new Error('Roleplay session not found.');

  const persona = getPersonaById(session.personaId);
  if (!persona) throw new Error('Persona associated with session no longer exists.');

  const userMsg: RoleplayMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 10)}`,
    sessionId,
    role: 'user',
    content: userText.trim(),
    createdAt: new Date().toISOString(),
  };
  addRoleplayMessage(userMsg);

  const live = createLiveProvider(providerConfig);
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
    id: `msg-${crypto.randomUUID().slice(0, 10)}`,
    sessionId,
    role: 'twin',
    content: reply,
    englishTranslation,
    trustScoreAfter: nextTrustScore,
    trustDelta,
    internalThought,
    addressedConcerns,
    missedOpportunities,
    createdAt: new Date(Date.now() + 20).toISOString(),
  };

  addRoleplayMessage(twinMessage);
  updateRoleplaySessionState(sessionId, { currentTrustScore: nextTrustScore });

  return {
    session: getRoleplaySessionById(sessionId)!,
    twinMessage,
  };
}

export async function generateRoleplayScorecard(
  sessionId: string,
  providerConfig: ProviderConfig
): Promise<RoleplaySession> {
  const session = getRoleplaySessionById(sessionId);
  if (!session) throw new Error('Roleplay session not found.');

  const persona = getPersonaById(session.personaId);
  if (!persona) throw new Error('Persona associated with session not found.');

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
  const live = createLiveProvider(providerConfig);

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

  updateRoleplaySessionState(sessionId, { status: 'completed', scorecard });
  return getRoleplaySessionById(sessionId)!;
}
