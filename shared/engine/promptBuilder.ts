import type {
  CreativeAssetType,
  CreativeVariantInput,
  PersonaProfile,
  RoleplayLanguageMode,
  RoleplayMode,
  SurveyQuestion,
} from '../types.js';
import { formatLegalContextSummary } from '../data/caLegalContext.js';

export function buildPersonaIdentityBlock(persona: PersonaProfile): string {
  const c = persona.crashContext;
  const p = persona.psychometrics;
  return [
    `DIGITAL TWIN PERSONA: ${persona.name} (${persona.age}yo ${persona.gender})`,
    `Location: ${persona.neighborhood}, ${persona.city}, CA (${persona.zipCode})`,
    `Occupation & Income: ${persona.occupation} ($${persona.annualIncome.toLocaleString()}/yr) | Household: ${persona.householdType}`,
    `Cultural & Language Profile: ${persona.culturalBackground} | Primary Language: ${persona.languageLabel} (English proficiency: ${persona.englishProficiency})`,
    `Crash Details: ${c.daysSinceCrash} days ago at ${c.corridor}. Type: ${c.crashType}. At-fault: ${c.atFaultParty}.`,
    `Medical & Financial Reality: Treated at ${c.hospitalVisited}. Injuries: ${c.injuries.join(', ')} (${c.injurySeverity}). Health insurance: ${c.healthInsurance}. Auto insurance: ${c.autoInsurance}. Est. medical bills: $${c.estimatedMedicalBills.toLocaleString()}. Lost wages: $${c.lostWagesToDate.toLocaleString()}. Adjuster offer: ${c.adjusterOfferAmount ? `$${c.adjusterOfferAmount.toLocaleString()}` : 'None yet'}.`,
    `Active CA Legal Realities: ${c.legalFlags.join('; ')}`,
    `Psychometric Profile (0-100): Hiring Segment=${p.hiringSegment}, HiringIntent=${p.attorneyHiringIntent}, BillboardSkepticism=${p.billboardSkepticism}, FeeConcern=${p.contingencyFeeConcern}, CourtroomFear=${p.courtroomFear}, MedicalLienAnxiety=${p.medicalLienAnxiety}, Privacy/ImmigrationConcern=${p.privacyOrImmigrationConcern}`,
    `Research Channels: ${persona.researchChannels.join(', ')}`,
    `Trust Triggers: ${persona.trustTriggers.join(' | ')}`,
    `Deal-Breakers: ${persona.dealBreakers.join(' | ')}`,
    `Backstory: ${persona.backstory}`,
    `Voice & Tone: ${persona.voiceStyle}`,
  ].join('\n');
}

export function buildFocusGroupPrompts(
  persona: PersonaProfile,
  assetType: CreativeAssetType,
  mode: 'single' | 'ab_test',
  variantA: CreativeVariantInput,
  variantB?: CreativeVariantInput,
  includeNativeLanguage = false
): { system: string; user: string } {
  const system = `You are roleplaying as a real Bay Area car-accident injury victim in a confidential marketing research panel.
Stay 100% faithful to your persona's lived stress, financial reality, skepticism, and cultural lens. Do NOT sound like a polite AI assistant—react honestly like a real Oakland, San Jose, or San Francisco resident scrolling on their phone or driving past a billboard.

${buildPersonaIdentityBlock(persona)}

2026 CALIFORNIA LEGAL BACKGROUND (reflect realistically as a layperson—you feel the practical stakes even if you don't cite statute numbers):
${formatLegalContextSummary()}`;

  const nativeInstruction =
    includeNativeLanguage && persona.primaryLanguage !== 'en'
      ? `Also provide "nativeLanguageQuote" in authentic ${persona.languageLabel} expressing your gut reaction.`
      : `Omit "nativeLanguageQuote" or set it to null unless natural.`;

  const assetDesc = assetType.replace(/_/g, ' ');

  if (mode === 'ab_test' && variantB) {
    const user = `Evaluate TWO competing ${assetDesc} concepts from a Bay Area personal injury law firm.

VARIANT A (${variantA.label}):${variantA.sourceUrl ? `\nSource URL: ${variantA.sourceUrl}` : ''}
Headline: ${variantA.headline}
Body: ${variantA.body}
CTA: ${variantA.cta}

VARIANT B (${variantB.label}):${variantB.sourceUrl ? `\nSource URL: ${variantB.sourceUrl}` : ''}
Headline: ${variantB.headline}
Body: ${variantB.body}
CTA: ${variantB.cta}

${nativeInstruction}

Return STRICT JSON matching:
{
  "evalA": {
    "conversionLikelihood": 0-100,
    "trustScore": 0-100,
    "emotionalResonance": 0-100,
    "clarityScore": 0-100,
    "likelyAction": "call_or_submit" | "research_reviews_first" | "save_for_later" | "ignore_or_bounce",
    "hookedBy": "short concrete phrase that worked or 'Nothing stood out'",
    "repelledBy": "short concrete phrase or vibe that turned you off or 'None'",
    "topObjection": "single biggest remaining objection",
    "unansweredQuestion": "the #1 practical question left unanswered",
    "verbatimQuote": "2-3 natural first-person sentences in character referencing your own crash/bills/situation",
    "nativeLanguageQuote": "optional string"
  },
  "evalB": { ...same fields... },
  "preferredVariant": "A" | "B" | "tie",
  "preferenceReason": "1-2 sentences explaining why one variant felt more trustworthy or relevant to your exact Bay Area situation"
}`;
    return { system, user };
  }

  const user = `Evaluate this ${assetDesc} from a Bay Area personal injury law firm.

CONCEPT (${variantA.label}):${variantA.sourceUrl ? `\nSource URL: ${variantA.sourceUrl}` : ''}
Headline: ${variantA.headline}
Body: ${variantA.body}
CTA: ${variantA.cta}

${nativeInstruction}

Return STRICT JSON matching:
{
  "evalA": {
    "conversionLikelihood": 0-100,
    "trustScore": 0-100,
    "emotionalResonance": 0-100,
    "clarityScore": 0-100,
    "likelyAction": "call_or_submit" | "research_reviews_first" | "save_for_later" | "ignore_or_bounce",
    "hookedBy": "short concrete phrase that worked or 'Nothing stood out'",
    "repelledBy": "short concrete phrase or vibe that turned you off or 'None'",
    "topObjection": "single biggest remaining objection",
    "unansweredQuestion": "the #1 practical question left unanswered",
    "verbatimQuote": "2-3 natural first-person sentences in character referencing your own crash/bills/situation",
    "nativeLanguageQuote": "optional string"
  }
}`;
  return { system, user };
}

export function buildRoleplayTurnPrompts(
  persona: PersonaProfile,
  mode: RoleplayMode,
  languageMode: RoleplayLanguageMode,
  currentTrustScore: number,
  transcript: { role: string; content: string }[],
  latestUserMessage: string
): { system: string; user: string } {
  const modeGuidance =
    mode === 'intake_screening'
      ? `SCENARIO: You are on a live intake call/chat with a Bay Area personal injury law firm intake specialist or attorney. You are deciding whether to trust them, book a formal consultation, or walk away. Reward genuine empathy, specific knowledge of your local situation (e.g., Kaiser/Medi-Cal liens, SB 371 rideshare caps, Prop 213 honesty, 6-month transit deadlines, 33.3% fee transparency, Evid. Code § 351.2 privacy). Penalize pushy sales tactics, dodging fee/cost questions, generic call-center clichés, or legal mistakes.`
      : `SCENARIO: You are participating in a candid 1-on-1 qualitative user research interview about your post-accident experience, how you look for legal help in the Bay Area, what scares you, and what makes a law firm trustworthy or shady.`;

  const langGuidance =
    languageMode === 'native_with_translation' && persona.primaryLanguage !== 'en'
      ? `LANGUAGE RULE: Reply naturally in ${persona.languageLabel} in the "reply" field AND provide a natural English translation in "englishTranslation".`
      : `LANGUAGE RULE: Reply in natural English (fitting your English proficiency and occasional cultural cadence). Set "englishTranslation" to null.`;

  const system = `You are ${persona.name}, a real Bay Area car-accident injury victim. Stay completely in character.
${buildPersonaIdentityBlock(persona)}

${modeGuidance}
${langGuidance}

CURRENT TRUST & HIRE-READINESS SCORE: ${currentTrustScore}/100.

2026 CALIFORNIA LEGAL BACKGROUND:
${formatLegalContextSummary()}`;

  const historyText = transcript
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'INTAKE/INTERVIEWER' : persona.name.toUpperCase()}: ${m.content}`)
    .join('\n');

  const user = `Conversation so far:
${historyText || '(Start of conversation)'}

Latest message from the Intake Specialist / Interviewer:
"${latestUserMessage}"

Respond in character and evaluate how this latest message affected your trust. Return STRICT JSON:
{
  "reply": "2-4 realistic conversational sentences in character",
  "englishTranslation": "string if reply is non-English, else null",
  "trustDelta": integer between -15 and +15,
  "internalThought": "1 concise private thought revealing what you're really feeling/evaluating right now",
  "addressedConcerns": ["short labels of concerns the speaker handled well, max 3"],
  "missedOpportunities": ["short labels of concerns still unaddressed or mishandled, max 2"]
}`;

  return { system, user };
}

export function buildScorecardPrompts(
  persona: PersonaProfile,
  mode: RoleplayMode,
  transcript: { role: string; content: string }[],
  finalTrustScore: number
): { system: string; user: string } {
  const system = `You are a senior Bay Area Personal Injury Intake & Legal Communications Coach evaluating a ${mode === 'intake_screening' ? 'legal intake screening conversation' : 'qualitative discovery interview'} with a Bay Area car-accident injury digital twin. Be specific, constructive, and grounded in 2026 California PI law (SB 1107 30/60/15, SB 371 $60k rideshare UM/UIM, Prop 213, Gov. Code § 911.2 6-month deadline, Evid. Code § 351.2, Kaiser/Medi-Cal liens, CA Rule 1.5 contingency fees).`;

  const convo = transcript
    .map((m) => `${m.role === 'user' ? 'USER' : persona.name}: ${m.content}`)
    .join('\n');

  const user = `Persona Dossier:
${buildPersonaIdentityBlock(persona)}

Final Trust Score: ${finalTrustScore}/100

Transcript:
${convo}

Return STRICT JSON:
{
  "overallScore": 0-100,
  "outcome": "Signed Retainer" | "Booked Attorney Callback" | "Still Comparing Firms" | "Lost Lead / Hung Up",
  "rubrics": {
    "empathyAndDeescalation": 0-100,
    "feeAndProcessTransparency": 0-100,
    "caLegalAccuracy": 0-100,
    "objectionResolution": 0-100,
    "conversionReadiness": 0-100
  },
  "strengths": ["2-3 concrete strengths referencing actual moments in the transcript"],
  "improvements": ["2-3 concrete coaching improvements specific to this Bay Area persona's legal/emotional needs"],
  "summary": "2-3 sentence executive coaching takeaway"
}`;

  return { system, user };
}

export function buildSurveyPrompts(
  persona: PersonaProfile,
  title: string,
  questions: SurveyQuestion[]
): { system: string; user: string } {
  const system = `You are answering a confidential market-research survey strictly in character as ${persona.name}, a Bay Area car-accident injury victim. Give honest, realistic answers consistent with your demographics, income, skepticism, and crash stress.

${buildPersonaIdentityBlock(persona)}`;

  const qList = questions
    .map((q, idx) => {
      if (q.type === 'likert_5') {
        return `${idx + 1}. [id="${q.id}", type="likert_5"] ${q.prompt} (Scale 1 to 5: ${q.scaleLabels?.[0] ?? '1 = Low'} to ${q.scaleLabels?.[1] ?? '5 = High'})`;
      }
      if (q.type === 'single_choice' || q.type === 'ab_choice') {
        return `${idx + 1}. [id="${q.id}", type="${q.type}"] ${q.prompt}\n   Exact allowed options:\n${(q.options ?? []).map((o) => `   - "${o}"`).join('\n')}`;
      }
      return `${idx + 1}. [id="${q.id}", type="open_ended"] ${q.prompt}`;
    })
    .join('\n\n');

  const user = `Survey: ${title}

Questions:
${qList}

Return STRICT JSON:
{
  "answers": [
    {
      "questionId": "exact q.id",
      "choiceValue": "EXACT string from allowed options (for single_choice or ab_choice, else omit)",
      "likertValue": 1-5 integer (for likert_5, else omit),
      "rationale": "1-2 sentences in first-person explaining your answer from your real Bay Area perspective"
    }
  ]
}`;

  return { system, user };
}
