import crypto from 'node:crypto';
import type {
  FocusGroupAggregate,
  FocusGroupRequest,
  FocusGroupRun,
  PersonaProfile,
  ProviderConfig,
  SegmentScoreSummary,
  TwinFocusGroupResponse,
  VariantEvaluation,
} from '../../../shared/types.js';
import { getPersonasByIds, listPersonas, saveFocusGroupRun } from '../db/repositories.js';
import { simulateVariantEvaluation } from '../llm/offlineSimulator.js';
import { buildFocusGroupPrompts } from '../llm/promptBuilder.js';
import { createLiveProvider, PROVIDER_DEFAULTS } from '../llm/providerFactory.js';

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function summarizeGroup(
  items: TwinFocusGroupResponse[],
  key: string,
  label: string,
  isAB: boolean
): SegmentScoreSummary {
  const base: SegmentScoreSummary = {
    key,
    label,
    count: items.length,
    avgConversionA: avg(items.map((r) => r.evalA.conversionLikelihood)),
    avgTrustA: avg(items.map((r) => r.evalA.trustScore)),
    avgResonanceA: avg(items.map((r) => r.evalA.emotionalResonance)),
    avgClarityA: avg(items.map((r) => r.evalA.clarityScore)),
  };

  if (isAB) {
    const withB = items.filter((r) => r.evalB);
    base.avgConversionB = avg(withB.map((r) => r.evalB!.conversionLikelihood));
    base.avgTrustB = avg(withB.map((r) => r.evalB!.trustScore));
    base.avgResonanceB = avg(withB.map((r) => r.evalB!.emotionalResonance));
    base.avgClarityB = avg(withB.map((r) => r.evalB!.clarityScore));
    const bWins = withB.filter((r) => r.preferredVariant === 'B').length;
    base.bWinRate = withB.length > 0 ? Math.round((bWins / withB.length) * 100) : 0;
  }

  return base;
}

function clusterObjections(
  responses: TwinFocusGroupResponse[],
  isAB: boolean
): { theme: string; count: number; sampleQuote: string }[] {
  const buckets = new Map<string, { count: number; sampleQuote: string }>();

  const classify = (text: string): string => {
    const lower = text.toLowerCase();
    if (/billboard|mill|hype|sales|spam|pushy/.test(lower)) return 'Billboard / Settlement-Mill Skepticism';
    if (/fee|33|cost|net|percent/.test(lower)) return 'Contingency Fee & Net-to-Client Math';
    if (/kaiser|medi-cal|lien|hospital|bill|subrogation/.test(lower)) return 'Kaiser / Medi-Cal & Hospital Medical Liens';
    if (/language|spanish|vietnamese|cantonese|mandarin|tagalog|bilingual/.test(lower))
      return 'Native-Language Access & Cultural Trust';
    if (/sb 371|uber|lyft|rideshare|waymo|60k|policy/.test(lower)) return '2026 SB 371 Rideshare / Multi-Policy Coverage';
    if (/prop 213|uninsured|lapsed/.test(lower)) return 'Prop 213 Uninsured Driver Recovery Fear';
    if (/privacy|immigration|351\.2|status/.test(lower)) return 'Family Privacy & Immigration Safety';
    if (/court|trial|suing|litigious/.test(lower)) return 'Fear of Prolonged Courtroom Litigation';
    return 'Local Bay Area Credibility & Attorney Access';
  };

  for (const r of responses) {
    const evalTarget = isAB && r.evalB && r.preferredVariant === 'B' ? r.evalB : r.evalA;
    const theme = classify(evalTarget.topObjection);
    const existing = buckets.get(theme);
    if (existing) {
      existing.count += 1;
    } else {
      buckets.set(theme, { count: 1, sampleQuote: evalTarget.topObjection });
    }
  }

  return Array.from(buckets.entries())
    .map(([theme, data]) => ({ theme, ...data }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

function buildRewriteSuggestions(
  aggregate: Omit<FocusGroupAggregate, 'rewriteSuggestions'>,
  isAB: boolean
): string[] {
  const suggestions: string[] = [];
  const topThemes = aggregate.topObjections.map((o) => o.theme);

  if (topThemes.some((t) => t.includes('Billboard'))) {
    suggestions.push(
      'Replace all-caps urgency and "millions won" claims with calm, verifiable Alameda/Santa Clara/SF trial credentials and real Google review excerpts.'
    );
  }
  if (topThemes.some((t) => t.includes('Contingency Fee'))) {
    suggestions.push(
      'Add a plain-English "Net Recovery Breakdown" explaining standard 33.3% pre-litigation fees, case costs, and 0% fee on vehicle property damage.'
    );
  }
  if (topThemes.some((t) => t.includes('Kaiser'))) {
    suggestions.push(
      'Explicitly address Kaiser Permanente HMO subrogation (CA Civ. Code § 3040), Medi-Cal liens, and $0-upfront medical care options.'
    );
  }
  if (topThemes.some((t) => t.includes('Native-Language'))) {
    suggestions.push(
      'Highlight dedicated in-house Spanish, Cantonese, Mandarin, Vietnamese, and Tagalog case teams—and note CA Evidence Code § 351.2 privacy protection.'
    );
  }
  if (topThemes.some((t) => t.includes('SB 371'))) {
    suggestions.push(
      'Mention 2026 California SB 371 rideshare UM/UIM changes ($60k cap) and how your firm stacks third-party, commercial, or Waymo/AV liability policies.'
    );
  }
  if (topThemes.some((t) => t.includes('Courtroom'))) {
    suggestions.push(
      'Reassure anxious Bay Area families that most cases settle out of court without putting them or their children on a witness stand.'
    );
  }

  if (isAB && aggregate.winner === 'B' && aggregate.avgConversionB && aggregate.avgConversionB > aggregate.avgConversionA) {
    suggestions.unshift(
      `Adopt Variant B as your primary control (+${aggregate.avgConversionB - aggregate.avgConversionA} pts conversion lift, +${(aggregate.avgTrustB ?? 0) - aggregate.avgTrustA} pts trust lift across Bay Area cohorts).`
    );
  }

  if (suggestions.length === 0) {
    suggestions.push(
      'Offer a friction-free SMS/WhatsApp or 15-minute local attorney callback option alongside your primary phone CTA.'
    );
  }
  return suggestions.slice(0, 5);
}

export function computeFocusGroupAggregate(
  responses: TwinFocusGroupResponse[],
  mode: 'single' | 'ab_test'
): FocusGroupAggregate {
  const isAB = mode === 'ab_test';
  const total = responses.length;
  const bounceA = responses.filter((r) => r.evalA.likelyAction === 'ignore_or_bounce').length;

  const cities = ['Oakland', 'San Jose', 'San Francisco'] as const;
  const byCity = cities
    .map((city) => summarizeGroup(responses.filter((r) => r.city === city), city, city, isAB))
    .filter((s) => s.count > 0);

  const segmentDefs = [
    { key: 'ready_to_hire', label: 'Ready to Hire' },
    { key: 'fence_sitter', label: 'Anxious Fence-Sitter' },
    { key: 'skeptical', label: 'Skeptical / Resistant' },
  ];
  const byHiringSegment = segmentDefs
    .map((seg) =>
      summarizeGroup(
        responses.filter((r) => r.hiringSegment === seg.key),
        seg.key,
        seg.label,
        isAB
      )
    )
    .filter((s) => s.count > 0);

  const langKeys = Array.from(new Set(responses.map((r) => r.primaryLanguage)));
  const byLanguage = langKeys
    .map((lang) => {
      const subset = responses.filter((r) => r.primaryLanguage === lang);
      return summarizeGroup(subset, lang, subset[0]?.languageLabel ?? lang, isAB);
    })
    .filter((s) => s.count > 0);

  const base: Omit<FocusGroupAggregate, 'rewriteSuggestions'> = {
    totalRespondents: total,
    avgConversionA: avg(responses.map((r) => r.evalA.conversionLikelihood)),
    avgTrustA: avg(responses.map((r) => r.evalA.trustScore)),
    avgResonanceA: avg(responses.map((r) => r.evalA.emotionalResonance)),
    avgClarityA: avg(responses.map((r) => r.evalA.clarityScore)),
    bounceRateA: total > 0 ? Math.round((bounceA / total) * 100) : 0,
    byCity,
    byHiringSegment,
    byLanguage,
    topObjections: clusterObjections(responses, isAB),
  };

  if (isAB) {
    const withB = responses.filter((r) => r.evalB);
    const bounceB = withB.filter((r) => r.evalB!.likelyAction === 'ignore_or_bounce').length;
    base.avgConversionB = avg(withB.map((r) => r.evalB!.conversionLikelihood));
    base.avgTrustB = avg(withB.map((r) => r.evalB!.trustScore));
    base.avgResonanceB = avg(withB.map((r) => r.evalB!.emotionalResonance));
    base.avgClarityB = avg(withB.map((r) => r.evalB!.clarityScore));
    base.bounceRateB = withB.length > 0 ? Math.round((bounceB / withB.length) * 100) : 0;

    const aWins = withB.filter((r) => r.preferredVariant === 'A').length;
    const bWins = withB.filter((r) => r.preferredVariant === 'B').length;
    const ties = withB.length - aWins - bWins;
    base.winCounts = { A: aWins, B: bWins, tie: ties };
    base.winner = bWins > aWins ? 'B' : aWins > bWins ? 'A' : 'tie';
  }

  return {
    ...base,
    rewriteSuggestions: buildRewriteSuggestions(base, isAB),
  };
}

function normalizeEval(raw: Partial<VariantEvaluation> | undefined, fallback: VariantEvaluation): VariantEvaluation {
  if (!raw) return fallback;
  const clampScore = (v: unknown, fb: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : fb;
  const validActions = new Set([
    'call_or_submit',
    'research_reviews_first',
    'save_for_later',
    'ignore_or_bounce',
  ]);
  return {
    conversionLikelihood: clampScore(raw.conversionLikelihood, fallback.conversionLikelihood),
    trustScore: clampScore(raw.trustScore, fallback.trustScore),
    emotionalResonance: clampScore(raw.emotionalResonance, fallback.emotionalResonance),
    clarityScore: clampScore(raw.clarityScore, fallback.clarityScore),
    likelyAction:
      typeof raw.likelyAction === 'string' && validActions.has(raw.likelyAction)
        ? (raw.likelyAction as VariantEvaluation['likelyAction'])
        : fallback.likelyAction,
    hookedBy: raw.hookedBy || fallback.hookedBy,
    repelledBy: raw.repelledBy || fallback.repelledBy,
    topObjection: raw.topObjection || fallback.topObjection,
    unansweredQuestion: raw.unansweredQuestion || fallback.unansweredQuestion,
    verbatimQuote: raw.verbatimQuote || fallback.verbatimQuote,
    nativeLanguageQuote: raw.nativeLanguageQuote || fallback.nativeLanguageQuote,
  };
}

async function evaluateOnePersona(
  persona: PersonaProfile,
  req: FocusGroupRequest,
  providerConfig: ProviderConfig
): Promise<TwinFocusGroupResponse> {
  const live = createLiveProvider(providerConfig);

  const fallbackA = simulateVariantEvaluation(
    persona,
    req.variantA,
    req.assetType,
    Boolean(req.includeNativeLanguage)
  );
  const fallbackB =
    req.mode === 'ab_test' && req.variantB
      ? simulateVariantEvaluation(
          persona,
          req.variantB,
          req.assetType,
          Boolean(req.includeNativeLanguage)
        )
      : undefined;

  let evalA = fallbackA;
  let evalB = fallbackB;
  let preferredVariant: 'A' | 'B' | 'tie' | undefined;
  let preferenceReason: string | undefined;

  if (live) {
    const prompts = buildFocusGroupPrompts(
      persona,
      req.assetType,
      req.mode,
      req.variantA,
      req.variantB,
      Boolean(req.includeNativeLanguage)
    );
    const parsed = await live.generateJSON<{
      evalA?: Partial<VariantEvaluation>;
      evalB?: Partial<VariantEvaluation>;
      preferredVariant?: 'A' | 'B' | 'tie';
      preferenceReason?: string;
    }>(prompts.system, prompts.user);

    evalA = normalizeEval(parsed.evalA, fallbackA);
    if (req.mode === 'ab_test' && fallbackB) {
      evalB = normalizeEval(parsed.evalB, fallbackB);
      preferredVariant =
        parsed.preferredVariant === 'A' || parsed.preferredVariant === 'B' || parsed.preferredVariant === 'tie'
          ? parsed.preferredVariant
          : undefined;
      preferenceReason = parsed.preferenceReason;
    }
  }

  if (req.mode === 'ab_test' && evalB) {
    if (!preferredVariant) {
      const scoreA = evalA.conversionLikelihood * 0.55 + evalA.trustScore * 0.45;
      const scoreB = evalB.conversionLikelihood * 0.55 + evalB.trustScore * 0.45;
      preferredVariant = scoreB - scoreA >= 3 ? 'B' : scoreA - scoreB >= 3 ? 'A' : 'tie';
    }
    if (!preferenceReason) {
      if (preferredVariant === 'B') {
        preferenceReason = `Variant B felt much more credible for my ${persona.city} situation (${evalB.hookedBy.toLowerCase()}) without triggering my skepticism.`;
      } else if (preferredVariant === 'A') {
        preferenceReason = `Variant A spoke more directly to my immediate urgency (${evalA.hookedBy.toLowerCase()}).`;
      } else {
        preferenceReason = `Both variants felt roughly similar—neither fully resolved my top concern (${evalA.topObjection.toLowerCase()}).`;
      }
    }
  }

  return {
    personaId: persona.id,
    personaName: persona.name,
    city: persona.city,
    neighborhood: persona.neighborhood,
    hiringSegment: persona.psychometrics.hiringSegment,
    primaryLanguage: persona.primaryLanguage,
    languageLabel: persona.languageLabel,
    accidentStage: persona.crashContext.accidentStage,
    evalA,
    evalB,
    preferredVariant,
    preferenceReason,
  };
}

export async function runFocusGroup(
  req: FocusGroupRequest,
  providerConfig: ProviderConfig,
  onProgress?: (event: { index: number; total: number; response: TwinFocusGroupResponse }) => void
): Promise<FocusGroupRun> {
  const personas =
    req.personaIds && req.personaIds.length > 0
      ? getPersonasByIds(req.personaIds)
      : listPersonas().slice(0, 18);

  if (personas.length === 0) {
    throw new Error('No matching personas found for this focus group run.');
  }

  const responses: TwinFocusGroupResponse[] = [];
  const concurrency = providerConfig.provider === 'offline' ? 6 : 4;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < personas.length) {
      const idx = cursor++;
      const persona = personas[idx];
      const res = await evaluateOnePersona(persona, req, providerConfig);
      responses[idx] = res;
      onProgress?.({
        index: responses.filter(Boolean).length,
        total: personas.length,
        response: res,
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, personas.length) }, () => worker()));

  const run: FocusGroupRun = {
    id: `fg-${crypto.randomUUID().slice(0, 10)}`,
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

  saveFocusGroupRun(run);
  return run;
}
