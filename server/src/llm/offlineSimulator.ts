import type {
  CreativeAssetType,
  CreativeVariantInput,
  PersonaProfile,
  RoleplayLanguageMode,
  RoleplayMode,
  RoleplayScorecard,
  SurveyQuestion,
  TwinSurveyAnswer,
  VariantEvaluation,
} from '../../../shared/types.js';

interface CreativeSignals {
  hype: number;
  urgencyPressure: number;
  empathy: number;
  feeTransparency: number;
  localBayArea: number;
  bilingual: number;
  medicalLiens: number;
  rideshareOrAV: number;
  govtDeadline: number;
  prop213OrUninsured: number;
  privacyReassurance: number;
  noCourtReassurance: number;
  propertyDamageFree: number;
  trialCredibility: number;
  reviewsProof: number;
  wordCount: number;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function clamp(val: number, min = 5, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function countMatches(text: string, patterns: RegExp[]): number {
  return patterns.reduce((acc, p) => acc + (p.test(text) ? 1 : 0), 0);
}

export function extractCreativeSignals(variant: CreativeVariantInput): CreativeSignals {
  const full = `${variant.headline} ${variant.body} ${variant.cta}`;
  const lower = full.toLowerCase();
  const capsWords = (full.match(/\b[A-Z]{4,}\b/g) ?? []).length;
  const exclamations = (full.match(/!/g) ?? []).length;

  const hype = Math.min(
    1,
    (countMatches(lower, [
      /million/,
      /maximum cash/,
      /cash fast/,
      /hate us/,
      /crush/,
      /mega/,
      /jackpot/,
      /big check/,
      /call now/,
      /get paid/,
    ]) *
      0.22 +
      Math.min(capsWords, 6) * 0.08 +
      Math.min(exclamations, 5) * 0.09)
  );

  const urgencyPressure = Math.min(
    1,
    countMatches(lower, [
      /don't wait/,
      /before it's too late/,
      /right now/,
      /act fast/,
      /limited time/,
      /call immediately/,
      /sign today/,
      /docusign/,
    ]) * 0.32
  );

  const empathy = Math.min(
    1,
    countMatches(lower, [
      /understand/,
      /stress/,
      /overwhelm/,
      /recovery/,
      /heal/,
      /family/,
      /zero pressure/,
      /no pressure/,
      /straight answers/,
      /compassion/,
      /protect/,
      /respect/,
    ]) * 0.25
  );

  const feeTransparency = Math.min(
    1,
    countMatches(lower, [
      /33\.?3?%/,
      /transparent/,
      /net-to-client/,
      /net recovery/,
      /no fee unless/,
      /\$0 upfront/,
      /zero upfront/,
      /no upfront/,
      /written/,
      /contingency/,
      /exact/,
    ]) * 0.28
  );

  const localBayArea = Math.min(
    1,
    countMatches(lower, [
      /oakland/,
      /san jose/,
      /san francisco/,
      /bay area/,
      /i-880/,
      /880/,
      /101/,
      /280/,
      /alameda/,
      /santa clara/,
      /local/,
      /east bay/,
      /south bay/,
    ]) * 0.26
  );

  const bilingual = Math.min(
    1,
    countMatches(lower, [
      /español/,
      /spanish/,
      /cantonese/,
      /mandarin/,
      /vietnamese/,
      /tiếng việt/,
      /tagalog/,
      /廣東話/,
      /中文/,
      /bilingual/,
      /your language/,
      /hablamos/,
    ]) * 0.35
  );

  const medicalLiens = Math.min(
    1,
    countMatches(lower, [
      /kaiser/,
      /medi-cal/,
      /lien/,
      /subrogation/,
      /hospital bill/,
      /medical care/,
      /er bill/,
      /mri/,
      /physical therapy/,
      /3040/,
    ]) * 0.32
  );

  const rideshareOrAV = Math.min(
    1,
    countMatches(lower, [
      /uber/,
      /lyft/,
      /waymo/,
      /rideshare/,
      /sb 371/,
      /sb371/,
      /60,000/,
      /\$60k/,
      /telemetry/,
      /1099/,
      /gig/,
    ]) * 0.34
  );

  const govtDeadline = Math.min(
    1,
    countMatches(lower, [/6-month/, /six-month/, /transit/, /muni/, /ac transit/, /vta/, /911\.2/, /government/]) * 0.4
  );

  const prop213OrUninsured = Math.min(
    1,
    countMatches(lower, [/prop 213/, /uninsured/, /30\/60\/15/, /sb 1107/, /um\/uim/, /underinsured/]) * 0.38
  );

  const privacyReassurance = Math.min(
    1,
    countMatches(lower, [/privacy/, /351\.2/, /immigration/, /confidential/, /safe/]) * 0.45
  );

  const noCourtReassurance = Math.min(
    1,
    countMatches(lower, [/without court/, /settle without/, /avoid court/, /quietly/, /no courtroom/, /before signing/]) * 0.45
  );

  const propertyDamageFree = Math.min(
    1,
    countMatches(lower, [/0% on your vehicle/, /property damage/, /car repair/, /rental/]) * 0.5
  );

  const trialCredibility = Math.min(
    1,
    countMatches(lower, [/trial attorney/, /trial lawyer/, /verdict/, /directly with/, /experienced/, /state bar/, /policy layer/]) * 0.3
  );

  const reviewsProof = Math.min(
    1,
    countMatches(lower, [/review/, /google/, /rated/, /client/, /testimonial/]) * 0.35
  );

  return {
    hype,
    urgencyPressure,
    empathy,
    feeTransparency,
    localBayArea,
    bilingual,
    medicalLiens,
    rideshareOrAV,
    govtDeadline,
    prop213OrUninsured,
    privacyReassurance,
    noCourtReassurance,
    propertyDamageFree,
    trialCredibility,
    reviewsProof,
    wordCount: full.trim().split(/\s+/).filter(Boolean).length,
  };
}

function buildNativeSnippet(persona: PersonaProfile, isPositive: boolean): string | undefined {
  if (persona.primaryLanguage === 'en') return undefined;
  const corridorShort = persona.crashContext.corridor.split('(')[0].trim();
  const map: Record<string, { pos: string; neg: string }> = {
    es: {
      pos: `Esto sí suena honesto y local en ${persona.city}. Me da tranquilidad ver que explican los gastos médicos y la privacidad sin presionarme después de mi choque en ${corridorShort}.`,
      neg: `Este anuncio suena igual que los carteles exagerados del freeway—hablan de millones pero no dicen cómo van a cubrir mi cuenta del hospital ni si hablan español de verdad.`,
    },
    yue: {
      pos: `呢個廣告講得清楚又唔誇張，有廣東話團隊又解釋埋醫療費用，我會叫屋企人幫手睇下約個免費諮詢。`,
      neg: `呢種廣告太浮誇喇，成日話贏幾百萬，又唔講清楚收費同點樣唔使上法庭，睇完好無信心。`,
    },
    zh: {
      pos: `这个文案比较务实，提到具体的费用结构和医疗追偿，比高速路边的夸张广告专业得多，值得进一步查口碑。`,
      neg: `太像典型的夸张营销广告了，完全没解释33.3%律师费和Kaiser追偿后实际能到手多少，我会直接划走。`,
    },
    vi: {
      pos: `Quảng cáo này rõ ràng, có hỗ trợ tiếng Việt ở ${persona.city} và giải thích minh bạch chi phí y tế nên tôi thấy yên tâm gọi hỏi thử.`,
      neg: `Nghe giống quảng cáo phóng đại quá, cứ hứa tiền triệu mà không nói rõ phần trăm phí hay cách chứng minh thu nhập bị mất của tôi.`,
    },
    tl: {
      pos: `Malinaw at magalang ang paliwanag nila tungkol sa gastusin sa ospital at walang paunang bayad—mas nakakapanatag ito kaysa sa mga maiingay na billboard.`,
      neg: `Parang masyadong mapilit at puro malalaking pangako lang—hindi man lang sinagot kung tataas ba ang insurance ko o magkano ang matitira pagkatapos ng bayarin.`,
    },
  };
  const entry = map[persona.primaryLanguage];
  return entry ? (isPositive ? entry.pos : entry.neg) : undefined;
}

export function simulateVariantEvaluation(
  persona: PersonaProfile,
  variant: CreativeVariantInput,
  assetType: CreativeAssetType,
  includeNativeLanguage = false
): VariantEvaluation {
  const sig = extractCreativeSignals(variant);
  const p = persona.psychometrics;
  const c = persona.crashContext;
  const jitter = (hashString(`${persona.id}:${variant.headline}:${variant.body}`) - 0.5) * 6;

  // Compute persona-specific affinity & penalties
  const skepticismFactor = p.billboardSkepticism / 100;
  const feeFactor = p.contingencyFeeConcern / 100;
  const lienFactor = p.medicalLienAnxiety / 100;
  const courtFactor = p.courtroomFear / 100;
  const privacyFactor = p.privacyOrImmigrationConcern / 100;

  const isRidesharePersona =
    /uber|lyft|waymo|rideshare/i.test(`${c.crashType} ${c.legalFlags.join(' ')}`);
  const isTransitPersona =
    /muni|ac transit|vta|government/i.test(`${c.atFaultParty} ${c.legalFlags.join(' ')}`);
  const isProp213Persona = /prop 213|proposition 213/i.test(`${c.autoInsurance} ${c.legalFlags.join(' ')}`);
  const isNonEnglish = persona.primaryLanguage !== 'en';
  const mentionsOwnCity = variant.headline.toLowerCase().includes(persona.city.toLowerCase()) ||
    variant.body.toLowerCase().includes(persona.city.toLowerCase());

  // Base Trust starts from 52 minus hype aversion
  let trust = 52;
  trust -= sig.hype * (22 + skepticismFactor * 34);
  trust -= sig.urgencyPressure * (10 + skepticismFactor * 18);
  trust += sig.empathy * 14;
  trust += sig.feeTransparency * (10 + feeFactor * 14);
  trust += sig.localBayArea * 10 + (mentionsOwnCity ? 5 : 0);
  trust += sig.trialCredibility * (9 + skepticismFactor * 10);
  trust += sig.reviewsProof * 7;
  trust += sig.medicalLiens * (7 + lienFactor * 12);
  trust += sig.noCourtReassurance * (courtFactor * 12);
  trust += sig.privacyReassurance * (privacyFactor * 15);
  if (isNonEnglish) {
    trust += sig.bilingual * (persona.englishProficiency === 'limited' ? 20 : 12);
    if (sig.bilingual === 0 && persona.englishProficiency === 'limited') trust -= 12;
  }
  if (isRidesharePersona && sig.rideshareOrAV > 0) trust += 14 * sig.rideshareOrAV;
  if (isTransitPersona && sig.govtDeadline > 0) trust += 13 * sig.govtDeadline;
  if (isProp213Persona && sig.prop213OrUninsured > 0) trust += 11 * sig.prop213OrUninsured;
  if (c.crashType.toLowerCase().includes('driver') && sig.propertyDamageFree > 0) trust += 9;

  // Billboard format slightly reduces baseline trust for skeptical Bay Area commuters
  if (assetType === 'highway_billboard') {
    trust -= skepticismFactor * 12;
  }

  // Calibrate realistic upper trust ceiling by hiring disposition
  const trustCeiling =
    p.hiringSegment === 'skeptical' ? 84 : p.hiringSegment === 'fence_sitter' ? 91 : 95;
  trust = clamp(trust + jitter, 8, trustCeiling);

  // Emotional resonance
  let resonance = 46;
  resonance += sig.empathy * 22;
  resonance += sig.medicalLiens * (10 + lienFactor * 14);
  resonance += sig.localBayArea * 10 + (mentionsOwnCity ? 7 : 0);
  resonance += sig.noCourtReassurance * (courtFactor * 16);
  resonance += sig.privacyReassurance * (privacyFactor * 18);
  if (isNonEnglish) resonance += sig.bilingual * 20;
  if (isRidesharePersona) resonance += sig.rideshareOrAV * 20;
  if (isTransitPersona) resonance += sig.govtDeadline * 16;
  resonance -= sig.hype * (skepticismFactor * 26);
  resonance = clamp(resonance + jitter * 0.8, 10, 96);

  // Clarity
  let clarity = 58;
  clarity += sig.feeTransparency * 18;
  clarity += sig.medicalLiens * 12;
  clarity += sig.trialCredibility * 8;
  clarity += sig.wordCount >= 22 && sig.wordCount <= 140 ? 10 : sig.wordCount < 14 ? -8 : 2;
  clarity -= sig.hype * 22;
  clarity = clamp(clarity + jitter * 0.6, 15, 97);

  // Conversion likelihood blends persona's baseline hiring intent with trust & resonance
  const intentAnchor = p.attorneyHiringIntent;
  let conversion = intentAnchor * 0.34 + trust * 0.42 + resonance * 0.16 + clarity * 0.08;
  if (trust < 35) conversion -= 14;
  if (p.hiringSegment === 'skeptical' && sig.hype > 0.45) conversion -= 12;
  if (isNonEnglish && persona.englishProficiency === 'limited' && sig.bilingual > 0.3) conversion += 8;
  conversion = clamp(conversion + jitter * 0.5, 5, 95);

  const likelyAction: VariantEvaluation['likelyAction'] =
    conversion >= 74
      ? 'call_or_submit'
      : conversion >= 56
        ? 'research_reviews_first'
        : conversion >= 38
          ? 'save_for_later'
          : 'ignore_or_bounce';

  // Pick specific hooked / repelled / objection text
  const hookedCandidates: string[] = [];
  if (sig.medicalLiens > 0.25) hookedCandidates.push(`Addressing ${c.healthInsurance} / hospital medical bills & liens`);
  if (sig.feeTransparency > 0.25) hookedCandidates.push('Upfront clarity on 33.3% fee / $0 out-of-pocket costs');
  if (isNonEnglish && sig.bilingual > 0.25) hookedCandidates.push(`Direct ${persona.languageLabel} support for my family`);
  if (isRidesharePersona && sig.rideshareOrAV > 0.25) hookedCandidates.push('Actually referencing 2026 SB 371 rideshare / Waymo coverage rules');
  if (isTransitPersona && sig.govtDeadline > 0.25) hookedCandidates.push('Flagging California’s strict 6-month public transit claim deadline');
  if (sig.privacyReassurance > 0.25 && privacyFactor > 0.5) hookedCandidates.push('Explicit CA Evidence Code § 351.2 family privacy protection');
  if (sig.noCourtReassurance > 0.25 && courtFactor > 0.6) hookedCandidates.push('Reassurance that cases usually settle without a courtroom battle');
  if (sig.localBayArea > 0.25) hookedCandidates.push(`Local ${persona.city} / Bay Area knowledge rather than a national call center`);
  if (sig.trialCredibility > 0.25) hookedCandidates.push('Direct access to real trial attorneys instead of intake script readers');

  const repelledCandidates: string[] = [];
  if (sig.hype > 0.35) repelledCandidates.push('Over-the-top "millions won / cash fast" billboard hype feels untrustworthy');
  if (sig.urgencyPressure > 0.3) repelledCandidates.push('High-pressure urgency ("call right now before it’s too late") triggers immediate skepticism');
  if (isNonEnglish && persona.englishProficiency === 'limited' && sig.bilingual === 0) {
    repelledCandidates.push(`No mention of ${persona.languageLabel} staff—makes me worry my family won’t be understood`);
  }
  if (sig.feeTransparency === 0 && feeFactor >= 72) {
    repelledCandidates.push('Doesn’t explain real net-to-client math after contingency fees and case expenses');
  }
  if (sig.medicalLiens === 0 && lienFactor >= 78) {
    repelledCandidates.push(`Ignores how ${c.healthInsurance} liens or my $${c.estimatedMedicalBills.toLocaleString()} ER bill get paid`);
  }
  if (isRidesharePersona && sig.rideshareOrAV === 0) {
    repelledCandidates.push('Generic car crash copy—no sign they understand 2026 SB 371 rideshare limits');
  }

  const hookedBy =
    hookedCandidates[0] ??
    (conversion >= 50 ? 'Zero upfront fee mention keeps it low-risk to look up reviews' : 'Nothing stood out—reads like generic legal advertising');
  const repelledBy =
    repelledCandidates[0] ??
    (trust >= 76 ? 'No major red flags, though I would still verify Google Reviews & CA State Bar record' : 'Still feels slightly promotional without concrete Bay Area case proof');

  // Top objection
  let topObjection = 'Unclear whether hiring an attorney nets me more after the 33.3% fee and case costs.';
  if (sig.hype > 0.4 && p.billboardSkepticism >= 75) {
    topObjection = 'Feels like a volume billboard settlement mill rather than careful Bay Area legal counsel.';
  } else if (isNonEnglish && sig.bilingual === 0) {
    topObjection = `No guarantee I can speak directly in ${persona.languageLabel} with someone who respects my family.`;
  } else if (c.healthInsurance === 'Kaiser HMO' && sig.medicalLiens < 0.25) {
    topObjection = 'Doesn’t explain how they negotiate down Kaiser Permanente’s subrogation lien.';
  } else if (isProp213Persona && sig.prop213OrUninsured < 0.25) {
    topObjection = 'Afraid they’ll reject my case or give false hope once they learn my auto insurance lapsed (Prop 213).';
  } else if (isRidesharePersona && sig.rideshareOrAV < 0.25) {
    topObjection = 'Doubt they know how to navigate 2026 SB 371’s $60k rideshare UM/UIM cap and policy stacking.';
  } else if (p.privacyOrImmigrationConcern >= 70 && sig.privacyReassurance < 0.25) {
    topObjection = 'Worried involving lawyers or courts could expose my family’s privacy or immigration status.';
  } else if (p.courtroomFear >= 78 && sig.noCourtReassurance < 0.25) {
    topObjection = 'Don’t want to get dragged into a stressful, drawn-out public courtroom trial.';
  }

  const unansweredQuestion =
    c.healthInsurance === 'Kaiser HMO'
      ? `After your fee and Kaiser’s reimbursement lien on my $${c.estimatedMedicalBills.toLocaleString()} bills, how much do I actually keep?`
      : isRidesharePersona
        ? 'How do you get around California’s 2026 SB 371 $60,000 rideshare UM/UIM limit?'
        : isTransitPersona
          ? 'How quickly do you file the 6-month California Government Claim and preserve transit bus video?'
          : isProp213Persona
            ? 'With Prop 213 because my auto policy lapsed, can you still cover my ER bills and lost wages?'
            : c.adjusterOfferAmount
              ? `The adjuster already offered $${c.adjusterOfferAmount.toLocaleString()}—how do I know you can beat that net of your 33.3% fee?`
              : `Will I actually speak with a local ${persona.city} attorney or get handed off to an out-of-state case manager?`;

  const corridorShort = c.corridor.split('(')[0].trim();
  const hospitalShort = c.hospitalVisited.split('(')[0].trim();
  const verbatimQuote =
    conversion >= 72
      ? `Living in ${persona.neighborhood} and dealing with $${c.estimatedMedicalBills.toLocaleString()} in bills from ${hospitalShort} after my crash on ${corridorShort}, this actually feels grounded and respectful. ${hookedBy} made me stop scrolling—I’d check their Google Reviews and likely reach out today.`
      : conversion >= 50
        ? `After getting hit near ${corridorShort}, I’m cautious about lawyers. I appreciate ${hookedBy.toLowerCase()}, but ${topObjection.charAt(0).toLowerCase()}${topObjection.slice(1)} I’d probably cross-check them on ${persona.researchChannels[0]} before calling.`
        : `Honestly, I’d scroll right past this. ${repelledBy}. I’m already stressed enough dealing with ${hospitalShort} bills${c.adjusterOfferAmount ? ` and a $${c.adjusterOfferAmount.toLocaleString()} lowball offer` : ''}—I don’t trust ads that ignore what actually matters to people in ${persona.city}.`;

  return {
    conversionLikelihood: conversion,
    trustScore: trust,
    emotionalResonance: resonance,
    clarityScore: clarity,
    likelyAction,
    hookedBy,
    repelledBy,
    topObjection,
    unansweredQuestion,
    verbatimQuote,
    nativeLanguageQuote: includeNativeLanguage
      ? buildNativeSnippet(persona, conversion >= 58)
      : undefined,
  };
}

export function simulateRoleplayOpening(
  persona: PersonaProfile,
  mode: RoleplayMode,
  languageMode: RoleplayLanguageMode
): { content: string; englishTranslation?: string; internalThought: string } {
  const c = persona.crashContext;
  const corridorShort = c.corridor.split('(')[0].trim();
  const hospitalShort = c.hospitalVisited.split('(')[0].trim();

  if (mode === 'discovery_interview') {
    const enText = `Hi, thanks for making time. I live in ${persona.neighborhood} in ${persona.city}. ${c.daysSinceCrash} days ago I was in a bad crash near ${corridorShort} and ended up at ${hospitalShort}. Honestly I'm still sore and trying to figure out whether talking to a personal injury lawyer is actually smart or just adds stress. What would you like to ask me?`;
    return {
      content:
        languageMode === 'native_with_translation' && persona.primaryLanguage !== 'en'
          ? persona.sampleQuote
          : enText,
      englishTranslation:
        languageMode === 'native_with_translation' && persona.primaryLanguage !== 'en'
          ? enText
          : undefined,
      internalThought: `Open to sharing my honest experience, especially around my $${c.estimatedMedicalBills.toLocaleString()} bills and why I'm ${persona.psychometrics.hiringSegment.replace(/_/g, ' ')}.`,
    };
  }

  // Intake screening mode
  const enOpening = `Hello—I found your firm while looking up ${persona.city} car accident attorneys. ${c.daysSinceCrash} days ago I was hit near ${corridorShort} (${c.crashType.toLowerCase()}) and went to ${hospitalShort}. My bills are already around $${c.estimatedMedicalBills.toLocaleString()}${c.adjusterOfferAmount ? ` and the insurance adjuster just offered me $${c.adjusterOfferAmount.toLocaleString()}` : ''}. Before I give you all my details, I have a few honest questions about how this actually works.`;

  const nativeMap: Partial<Record<PersonaProfile['primaryLanguage'], string>> = {
    es: `Hola—vi su firma buscando abogados de accidentes en ${persona.city}. Hace ${c.daysSinceCrash} días tuve un choque fuerte cerca de ${corridorShort} y fui a ${hospitalShort}. Las cuentas ya van por $${c.estimatedMedicalBills.toLocaleString()}${c.adjusterOfferAmount ? ` y la aseguradora solo me ofreció $${c.adjusterOfferAmount.toLocaleString()}` : ''}. Antes de dar todos mis datos, quiero hacer unas preguntas honestas.`,
    yue: `你好，我喺${persona.city}搵緊車禍律師。${c.daysSinceCrash}日前我喺${corridorShort}附近撞車，去咗${hospitalShort}，依家賬單成$${c.estimatedMedicalBills.toLocaleString()}。我想先問清楚收費同程序，睇下係咪真係要搵律師。`,
    zh: `你好，我住在${persona.city}，${c.daysSinceCrash}天前在${corridorShort}附近出了车祸，去了${hospitalShort}，医疗账单已经大概$${c.estimatedMedicalBills.toLocaleString()}${c.adjusterOfferAmount ? `，对方保险只愿赔$${c.adjusterOfferAmount.toLocaleString()}` : ''}。我想先了解你们的收费和实际流程。`,
    vi: `Chào anh/chị, tôi ở ${persona.city}. Cách đây ${c.daysSinceCrash} ngày tôi bị tai nạn gần ${corridorShort} và vào ${hospitalShort}, hóa đơn đã khoảng $${c.estimatedMedicalBills.toLocaleString()}. Trước khi ký gì tôi muốn hỏi rõ cách làm việc và phần trăm phí bên mình.`,
    tl: `Hello po, taga-${persona.city} ako. ${c.daysSinceCrash} araw na ang nakalipas nang mabangga ako malapit sa ${corridorShort} at dinala sa ${hospitalShort}. Umabot na sa $${c.estimatedMedicalBills.toLocaleString()} ang bills ko. Gusto ko lang munang magtanong nang tapat bago ako mag-decide.`,
  };

  const useNative = languageMode === 'native_with_translation' && persona.primaryLanguage !== 'en';
  return {
    content: useNative && nativeMap[persona.primaryLanguage] ? nativeMap[persona.primaryLanguage]! : enOpening,
    englishTranslation: useNative ? enOpening : undefined,
    internalThought: `Testing whether this firm sounds trustworthy and knows ${persona.city} / CA rules, or if they're just going to push me to sign immediately.`,
  };
}

export function simulateRoleplayTurn(
  persona: PersonaProfile,
  mode: RoleplayMode,
  languageMode: RoleplayLanguageMode,
  currentTrustScore: number,
  userMessage: string,
  turnCount: number
): {
  reply: string;
  englishTranslation?: string;
  trustDelta: number;
  internalThought: string;
  addressedConcerns: string[];
  missedOpportunities: string[];
} {
  const lower = userMessage.toLowerCase();
  const p = persona.psychometrics;
  const c = persona.crashContext;

  let delta = 0;
  const addressed: string[] = [];
  const missed: string[] = [];
  const replyParts: string[] = [];

  // Empathy check (English + Spanish/multilingual phrasing)
  if (/(sorry|glad you|hope you|how are you feeling|pain|recover|stress|understand|take your time|no rush|no pressure|lo siento|sin presi[oó]n|tranquil|entiendo|lamento|familia|dolor|sin apuro|cảm thông|đừng lo|huwag mag-alala)/.test(lower)) {
    delta += 5;
    addressed.push('Empathetic, unhurried opening');
  }

  // Fee transparency
  if (/(33|contingency|no upfront|\$0|zero upfront|no fee unless|40%|net|costs|transparent|written|sin pago|sin costo|gratis|por escrito|honorarios|minh bạch|walang paunang)/.test(lower)) {
    delta += 7;
    addressed.push('Transparent California contingency fee & net-recovery math');
    replyParts.push(
      'I appreciate you giving me straight numbers on the 33.3% pre-litigation fee and costs instead of dodging it.'
    );
  }

  // Kaiser / Medi-Cal / Medical lien handling
  if (/(kaiser|medi-cal|lien|subrogation|rawlings|3040|lop|letter of protection|hospital bill|mri|doctor|terapia|cl[ií]nica|m[eé]dic|bệnh viện|ospital)/.test(lower)) {
    delta += 8;
    addressed.push(`Addressed ${c.healthInsurance} lien & medical care path`);
    replyParts.push(
      `Hearing how you actually negotiate down ${c.healthInsurance === 'Uninsured' ? 'hospital bills and LOP care' : `${c.healthInsurance} subrogation liens`} takes a huge weight off my chest.`
    );
  }

  // 2026 SB 371 Rideshare / Waymo
  if (/(sb 371|sb371|60,?000|60k|uber|lyft|waymo|telemetry|lidar|period 2|policy layer|stack)/.test(lower)) {
    delta += 9;
    addressed.push('Accurate 2026 SB 371 rideshare / AV coverage strategy');
    replyParts.push(
      'Okay, you actually know the 2026 SB 371 rideshare rules and policy layering—the last firm I called didn’t even realize the UM limit dropped to $60k.'
    );
  }

  // Prop 213 / Uninsured / SB 1107 / Prop 103
  if (/(prop 213|3333\.4|economic damages|sb 1107|30\/60\/15|prop 103|rates? (won't|will not|cannot)|uninsured|uim)/.test(lower)) {
    delta += 8;
    addressed.push('Accurate CA insurance law guidance (Prop 213 / SB 1107 / UM)');
    replyParts.push(
      'Thank you for being honest about California insurance rules instead of feeding me a sales line.'
    );
  }

  // 6-Month Government Tort Claim (Muni / AC Transit / VTA)
  if (/(6[- ]?month|six[- ]?month|911\.2|government claim|sfmta|muni|ac transit|vta|footage|video|camera)/.test(lower)) {
    delta += 9;
    addressed.push('Flagged 6-month Gov. Code § 911.2 deadline & evidence preservation');
    replyParts.push(
      'That 6-month government claim deadline and preserving bus/traffic footage right away is exactly the kind of detail I needed someone to catch.'
    );
  }

  // Privacy / Evid Code 351.2
  if (/(351\.2|immigration|privacy|confidential|protected|status|inmigraci[oó]n|privacidad|confidencial|protegid)/.test(lower)) {
    delta += p.privacyOrImmigrationConcern >= 50 ? 10 : 4;
    addressed.push('Reassured family privacy under CA Evidence Code § 351.2');
    replyParts.push(
      'Knowing California law explicitly keeps immigration and personal status out of injury claims makes my family feel way safer.'
    );
  }

  // Recorded statement / Adjuster lowball advice
  if (/(recorded statement|don't sign|do not sign|lowball|adjuster|release|wait until|declaraci[oó]n grabada|no firme)/.test(lower)) {
    delta += 6;
    addressed.push('Warned against premature recorded statement / lowball release');
    replyParts.push(
      'Okay, I definitely won’t give the adjuster a recorded statement or sign anything until we look at my MRI and full bills.'
    );
  }

  // Property damage 0% fee
  if (/(property damage|0% on|car repair|rental|totaled|da[nñ]os al carro)/.test(lower)) {
    delta += 5;
    addressed.push('Clarified vehicle property damage / 0% fee policy');
  }

  // Bilingual / family inclusion / no-court
  if (/(spanish|español|cantonese|mandarin|vietnamese|tagalog|interpreter|language|family|daughter|wife|son|settle without|court|familia|sin ir a corte)/.test(lower)) {
    delta += 6;
    addressed.push('Cultural, language, or no-courtroom reassurance');
  }

  // Negative triggers: pushy, hype, dismissive
  if (/(sign right now|docusign right now|sign immediately|guaranteed million|easy million|act now or lose|just trust me|don't worry about fees)/.test(lower)) {
    delta -= 12;
    missed.push('Pushy / hype phrasing triggered Bay Area skepticism');
    replyParts.push(
      'Whoa—slow down. Telling me to sign right now or glossing over fees makes me feel like I’m talking to a billboard call center, and I’m not comfortable with that.'
    );
  }

  if (userMessage.trim().length < 25) {
    delta -= 3;
    missed.push('Response felt too brief to address real financial/medical anxiety');
  }

  // Identify remaining top unaddressed concern for next question
  let nextQuestion = '';
  const flagsStr = c.legalFlags.join(' ').toLowerCase();
  if (flagsStr.includes('911.2') && !addressed.some((a) => a.includes('911.2'))) {
    missed.push('Did not yet flag 6-month public transit claim deadline');
    nextQuestion = 'Wait—how long do I actually have to file a claim when a public transit bus is involved? Someone told me it might be shorter than two years.';
  } else if (flagsStr.includes('sb 371') && !addressed.some((a) => a.includes('SB 371'))) {
    missed.push('Did not yet explain 2026 SB 371 rideshare $60k UM/UIM cap');
    nextQuestion = 'My biggest worry is Uber/Lyft’s insurance—didn’t California slash their uninsured coverage to $60,000 this year? How do we handle that?';
  } else if (flagsStr.includes('prop 213') && !addressed.some((a) => a.includes('Prop 213'))) {
    missed.push('Did not yet address Prop 213 uninsured driver rule honestly');
    nextQuestion = 'I have to be honest—my auto insurance lapsed right before the crash. Does Prop 213 mean I can’t recover anything at all?';
  } else if (c.healthInsurance === 'Kaiser HMO' && !addressed.some((a) => a.includes('Kaiser'))) {
    missed.push('Did not yet explain Kaiser HMO subrogation lien reduction');
    nextQuestion = 'How does Kaiser’s reimbursement lien work? I keep reading on Reddit that Kaiser and lawyer fees eat the whole settlement.';
  } else if (!addressed.some((a) => a.includes('contingency'))) {
    missed.push('Contingency fee percentage & case costs not yet clarified');
    nextQuestion = 'Can you walk me through your exact contingency fee percentage and what happens with case costs or my car repair check?';
  } else if (currentTrustScore + delta >= 72 && mode === 'intake_screening') {
    nextQuestion =
      'That actually makes a lot of sense. If I want to move forward without rushing, can you send me a plain-English written fee summary and schedule a 15-minute call with the actual attorney handling my case?';
  } else {
    nextQuestion =
      mode === 'discovery_interview'
        ? `What else are you trying to understand about how people in ${persona.city} decide whether to hire an injury lawyer?`
        : 'And realistically, would I have to go to court, or do most Bay Area cases like mine settle out of court?';
  }

  if (replyParts.length === 0) {
    replyParts.push(
      mode === 'discovery_interview'
        ? `Speaking honestly from ${persona.neighborhood}, when you’re staring at $${c.estimatedMedicalBills.toLocaleString()} in bills from ${c.hospitalVisited.split('(')[0].trim()}, what matters most is straight talk and knowing someone understands ${persona.city} insurance headaches.`
        : `Okay, I hear you, though I’m still a little guarded because I’ve heard a lot of mixed stories about personal injury firms in the Bay Area.`
    );
  }

  const enReply = `${replyParts.join(' ')} ${nextQuestion}`.trim();
  const cappedDelta = Math.max(-15, Math.min(15, delta === 0 ? 1 : delta));
  const nextScore = clamp(currentTrustScore + cappedDelta, 5, 98);

  const useNative = languageMode === 'native_with_translation' && persona.primaryLanguage !== 'en';
  let finalReply = enReply;
  if (useNative) {
    const feeAddressed = addressed.some((a) => a.includes('contingency'));
    const lienAddressed = addressed.some((a) => a.includes('lien'));
    const privacyAddressed = addressed.some((a) => a.includes('351.2'));

    const nativeParts: string[] = [];
    if (persona.primaryLanguage === 'es') {
      if (feeAddressed) nativeParts.push('Le agradezco que me explique con transparencia el 33.3% de honorarios y sin costos por adelantado.');
      if (lienAddressed) nativeParts.push('Saber que me ayudan con el MRI y a negociar las cuentas del hospital me quita un gran peso de encima.');
      if (privacyAddressed) nativeParts.push('Y saber que la ley de California (Código de Evidencia 351.2) protege la privacidad de mi familia me da mucha más confianza.');
      if (nativeParts.length === 0) nativeParts.push(cappedDelta >= 4 ? 'Gracias por hablarme claro y sin presionarme.' : 'Todavía tengo dudas sobre cómo funciona esto en California.');
      nativeParts.push(
        nextScore >= 72
          ? 'Si me manda el resumen por escrito en español y coordinamos una llamada de 15 minutos con el abogado para revisarlo con mi familia, con gusto seguimos.'
          : '¿Me puede explicar exactamente cuánto queda después de los biles del hospital y su porcentaje?'
      );
      finalReply = nativeParts.join(' ');
    } else if (persona.primaryLanguage === 'yue') {
      if (feeAddressed) nativeParts.push('多謝你老實講清楚33.3%律師費同零預付費用。');
      if (lienAddressed) nativeParts.push('聽到你哋會幫手處理醫院賬單同醫療追償，我同屋企人都安心好多。');
      if (nativeParts.length === 0) nativeParts.push('多謝你耐心解釋，我最擔心就係收費同上法庭。');
      nativeParts.push(
        nextScore >= 72
          ? '可唔可以發一份清楚嘅書面收費摘要畀我個仔/女睇下，再約律師傾15分鐘？'
          : '究竟律師費同醫療欠款扣完之後大概點計？'
      );
      finalReply = nativeParts.join('');
    } else if (persona.primaryLanguage === 'zh') {
      if (feeAddressed) nativeParts.push('感谢你把33.3%的律师费和成本结构讲得这么透明。');
      if (lienAddressed) nativeParts.push('听到你们具体处理Kaiser/医院追偿的方式确实专业得多。');
      if (nativeParts.length === 0) nativeParts.push('我最在意的还是净赔偿比例和时间成本。');
      nativeParts.push(
        nextScore >= 72
          ? '麻烦把书面费用说明发我一份，并安排15分钟与主办律师的沟通。'
          : '那扣除医疗追偿和费用后，实际净赔付怎么评估？'
      );
      finalReply = nativeParts.join('');
    } else if (persona.primaryLanguage === 'vi') {
      if (feeAddressed) nativeParts.push('Cảm ơn anh/chị đã nói rõ mức phí 33.3% và không thu tiền trước.');
      if (lienAddressed) nativeParts.push('Nghe cách bên mình thương lượng hóa đơn bệnh viện và bảo vệ thu nhập của tôi giúp tôi yên tâm hơn nhiều.');
      if (nativeParts.length === 0) nativeParts.push('Tôi vẫn muốn chắc chắn mọi chi phí đều rõ ràng trước khi quyết định.');
      nativeParts.push(
        nextScore >= 72
          ? 'Anh/chị gửi giúp bản tóm tắt phí rõ ràng và hẹn 15 phút nói chuyện trực tiếp với luật sư để tôi bàn với gia đình nhé?'
          : 'Vậy sau khi trừ hóa đơn bệnh viện và phí luật sư thì phần tôi nhận lại tính thế nào?'
      );
      finalReply = nativeParts.join(' ');
    } else if (persona.primaryLanguage === 'tl') {
      if (feeAddressed) nativeParts.push('Salamat po sa tapat na paliwanag tungkol sa 33.3% fee at walang paunang bayad.');
      if (lienAddressed) nativeParts.push('Malaking ginhawa po na alam kong tutulungan ninyo akong bawasan ang bayarin sa ospital at insurance.');
      if (nativeParts.length === 0) nativeParts.push('Nag-iingat lang po talaga ako para hindi kami malubog sa gastos.');
      nativeParts.push(
        nextScore >= 72
          ? 'Puwede po bang ipadala ang malinaw na written summary ng fees at mag-schedule ng 15-minute call kasama ang mismong abogado?'
          : 'Paano po ang gastos sa ospital at sigurado po bang hindi tataas ang sarili kong insurance?'
      );
      finalReply = nativeParts.join(' ');
    }
  }

  const internalThought =
    cappedDelta >= 6
      ? `Trust jumped (+${cappedDelta}) — they actually addressed ${addressed[0]?.toLowerCase() ?? 'my core stress'} with real California specifics.`
      : cappedDelta < 0
        ? `Red flag (${cappedDelta}) — felt pressured or brushed off; close to hanging up if they keep pushing.`
        : `Turn ${turnCount + 1}: Staying cautious (${nextScore}/100) until I hear concrete details on ${missed[0]?.toLowerCase() ?? 'fees and medical bills'}.`;

  return {
    reply: finalReply,
    englishTranslation: useNative ? enReply : undefined,
    trustDelta: cappedDelta,
    internalThought,
    addressedConcerns: addressed.slice(0, 3),
    missedOpportunities: missed.slice(0, 2),
  };
}

export function simulateScorecard(
  persona: PersonaProfile,
  finalTrustScore: number,
  userMessages: string[],
  addressedAll: string[],
  missedAll: string[]
): RoleplayScorecard {
  const joined = userMessages.join(' ').toLowerCase();
  const empathy = clamp(
    50 +
      (/(sorry|understand|pain|family|no rush|no pressure|take your time|lo siento|sin presi[oó]n|tranquil|entiendo|lamento|familia|dolor)/.test(joined) ? 34 : 8) -
      (/(sign right now|act now)/.test(joined) ? 25 : 0),
    20,
    98
  );
  const feeTransparency = clamp(
    45 +
      (/(33|contingency|0%|no upfront|\$0|written|costs|net|sin pago|sin costo|por escrito|honorarios)/.test(joined) ? 38 : 10) -
      (/(don't worry about fees)/.test(joined) ? 25 : 0),
    20,
    98
  );
  const legalAccuracy = clamp(
    48 +
      countMatches(joined, [
        /sb 371|60k|60,000/,
        /prop 213|3333\.4/,
        /kaiser|medi-cal|lien|3040|mri|terapia|hospital/,
        /911\.2|6[- ]?month/,
        /351\.2|privacy|immigration|inmigraci[oó]n|privacidad/,
        /30\/60\/15|sb 1107|uim/,
        /recorded statement|declaraci[oó]n grabada/,
      ]) *
        14,
    25,
    98
  );
  const objectionResolution = clamp(
    42 + Math.min(addressedAll.length, 5) * 11 - Math.min(missedAll.length, 3) * 6,
    20,
    97
  );
  const conversionReadiness = clamp(finalTrustScore, 15, 98);

  const overallScore = Math.round(
    empathy * 0.2 +
      feeTransparency * 0.2 +
      legalAccuracy * 0.22 +
      objectionResolution * 0.18 +
      conversionReadiness * 0.2
  );

  const outcome: RoleplayScorecard['outcome'] =
    finalTrustScore >= 82
      ? 'Signed Retainer'
      : finalTrustScore >= 68
        ? 'Booked Attorney Callback'
        : finalTrustScore >= 46
          ? 'Still Comparing Firms'
          : 'Lost Lead / Hung Up';

  const uniqueAddressed = Array.from(new Set(addressedAll));
  const uniqueMissed = Array.from(new Set(missedAll));

  return {
    overallScore,
    outcome,
    rubrics: {
      empathyAndDeescalation: empathy,
      feeAndProcessTransparency: feeTransparency,
      caLegalAccuracy: legalAccuracy,
      objectionResolution,
      conversionReadiness,
    },
    strengths:
      uniqueAddressed.length > 0
        ? uniqueAddressed.slice(0, 3)
        : ['Maintained professional tone during conversation', `Engaged ${persona.name} on their ${persona.city} crash details`],
    improvements:
      uniqueMissed.length > 0
        ? uniqueMissed.slice(0, 3)
        : [
            `Proactively confirm ${persona.crashContext.legalFlags[0] ?? '2026 CA coverage limits'} in plain language`,
            'Offer a written net-to-client fee & lien explanation before asking for a retainer signature',
          ],
    summary: `Finished with ${persona.name} (${persona.city} — ${persona.psychometrics.hiringSegment.replace(/_/g, ' ')}) at ${finalTrustScore}/100 trust (${outcome}). ${
      overallScore >= 75
        ? 'Strong balance of Bay Area local credibility, empathetic pacing, and 2026 California legal clarity.'
        : 'Focusing earlier on transparent net-recovery math and this persona’s specific California insurance/lien pressure points will lift conversion.'
    }`,
    generatedAt: new Date().toISOString(),
  };
}

export function simulateSurveyAnswers(
  persona: PersonaProfile,
  questions: SurveyQuestion[]
): TwinSurveyAnswer[] {
  const p = persona.psychometrics;
  const c = persona.crashContext;

  return questions.map((q) => {
    const jitter = hashString(`${persona.id}:${q.id}:${q.prompt}`);
    const promptLower = q.prompt.toLowerCase();

    if (q.type === 'likert_5') {
      let score = 3;
      if (promptLower.includes('billboard')) {
        score = p.billboardSkepticism >= 85 ? 1 : p.billboardSkepticism >= 68 ? 2 : 3;
      } else if (promptLower.includes('lien') || promptLower.includes('fee') || promptLower.includes('take home')) {
        const avg = (p.contingencyFeeConcern + p.medicalLienAnxiety) / 2;
        score = avg >= 82 ? 5 : avg >= 68 ? 4 : 3;
      } else if (promptLower.includes('language') || promptLower.includes('cultur')) {
        score =
          persona.primaryLanguage !== 'en'
            ? persona.englishProficiency === 'limited'
              ? 5
              : 4
            : 2 + (jitter > 0.65 ? 1 : 0);
      } else {
        score = clamp(Math.round(1 + (p.attorneyHiringIntent / 100) * 4), 1, 5);
      }

      const rationale = promptLower.includes('billboard')
        ? `Seeing highway billboards along ${c.corridor.split('(')[0].trim()} ${score <= 2 ? 'makes me more skeptical—it feels like an ad factory' : 'builds name recognition, though I still verify reviews first'}.`
        : promptLower.includes('language')
          ? persona.primaryLanguage !== 'en'
            ? `Having ${persona.languageLabel} support makes it much easier for me and my family to trust legal paperwork.`
            : 'English is my primary language, though local Bay Area cultural awareness still matters.'
          : `With $${c.estimatedMedicalBills.toLocaleString()} in ${c.hospitalVisited.split('(')[0].trim()} bills and ${c.healthInsurance}, I’m very focused on what I actually net after fees and liens.`;

      return { questionId: q.id, likertValue: score, rationale };
    }

    if (q.type === 'ab_choice' && q.options && q.options.length >= 2) {
      const optA = q.options[0];
      const optB = q.options[1];
      const aHype = /million|cash fast|docusign|lock in|instant/i.test(optA);
      const bTransparent = /transparent|net|lien|written|review with family|33\.?3%/i.test(optB);

      let chooseB = false;
      if (aHype && bTransparent) {
        chooseB = p.billboardSkepticism >= 52 || p.contingencyFeeConcern >= 65 || p.courtroomFear >= 60;
      } else {
        chooseB = jitter > 0.45;
      }
      const chosen = chooseB ? optB : optA;
      return {
        questionId: q.id,
        choiceValue: chosen,
        rationale: chooseB
          ? `As a ${persona.occupation.toLowerCase()} in ${persona.city}, transparency and reviewing clear numbers without pressure earns far more trust than hype.`
          : `Right now I’m stressed about fast bills and lost income, so immediate speed and strong track record catch my eye first.`,
      };
    }

    if (q.type === 'single_choice' && q.options && q.options.length > 0) {
      let chosen = q.options[0];

      if (promptLower.includes('look first')) {
        if (persona.primaryLanguage !== 'en' && persona.englishProficiency !== 'fluent') {
          chosen = q.options.find((o) => /family|whatsapp|wechat|zalo/i.test(o)) ?? q.options[0];
        } else if (persona.researchChannels.some((ch) => /reddit|nextdoor|1point3acres/i.test(ch))) {
          chosen = q.options.find((o) => /reddit|nextdoor/i.test(o)) ?? q.options[0];
        } else if (persona.researchChannels.some((ch) => /state bar/i.test(ch)) && p.billboardSkepticism > 90) {
          chosen = q.options.find((o) => /state bar/i.test(o)) ?? q.options[0];
        } else {
          chosen = q.options.find((o) => /google/i.test(o)) ?? q.options[0];
        }
      } else if (promptLower.includes('worth their contingency') || promptLower.includes('honest')) {
        if (persona.primaryLanguage !== 'en' && persona.englishProficiency === 'limited') {
          chosen = q.options.find((o) => /language/i.test(o)) ?? q.options[0];
        } else if (/driver|uber|lyft/i.test(persona.occupation.toLowerCase())) {
          chosen = q.options.find((o) => /property damage|0%/i.test(o)) ?? q.options[0];
        } else if (p.contingencyFeeConcern >= 80 || c.healthInsurance === 'Kaiser HMO') {
          chosen = q.options.find((o) => /net-to-client|math|lien/i.test(o)) ?? q.options[0];
        } else {
          chosen = q.options.find((o) => /actual attorney/i.test(o)) ?? q.options[0];
        }
      } else if (promptLower.includes('3,000') || promptLower.includes('adjuster offered')) {
        if (p.hiringSegment === 'ready_to_hire') {
          chosen = q.options.find((o) => /reject/i.test(o)) ?? q.options[0];
        } else if (p.hiringSegment === 'skeptical') {
          chosen = q.options.find((o) => /negotiating higher by myself/i.test(o)) ?? q.options[1] ?? q.options[0];
        } else if (persona.annualIncome < 70000 && c.accidentStage === 'acute_er_48h') {
          chosen = q.options.find((o) => /consider taking it/i.test(o)) ?? q.options[1] ?? q.options[0];
        } else {
          chosen = q.options.find((o) => /wait until mri/i.test(o)) ?? q.options[0];
        }
      } else if (promptLower.includes('first contact')) {
        if (persona.primaryLanguage === 'yue' && persona.age >= 55) {
          chosen = q.options.find((o) => /family member/i.test(o)) ?? q.options[0];
        } else if (persona.primaryLanguage === 'es' || persona.primaryLanguage === 'vi' || persona.age < 36) {
          chosen = q.options.find((o) => /sms|text|whatsapp/i.test(o)) ?? q.options[0];
        } else if (p.hiringSegment === 'skeptical') {
          chosen = q.options.find((o) => /online intake form/i.test(o)) ?? q.options[0];
        } else {
          chosen = q.options.find((o) => /direct phone/i.test(o)) ?? q.options[0];
        }
      } else {
        chosen = q.options[Math.floor(jitter * q.options.length)];
      }

      return {
        questionId: q.id,
        choiceValue: chosen,
        rationale: `Matches how I actually make high-stakes decisions in ${persona.neighborhood}, ${persona.city} given my ${c.healthInsurance} bills and ${persona.researchChannels[0]} habits.`,
      };
    }

    // Open-ended
    const openText = promptLower.includes('hang up') || promptLower.includes('close the tab')
      ? persona.dealBreakers[0]
      : promptLower.includes('first 3 minutes') || promptLower.includes('test if they know')
        ? `I would ask directly about ${c.legalFlags[0]} and how they calculate my exact net payout after 33.3% fees and ${c.healthInsurance} bills.`
        : `My biggest hesitation is ${p.contingencyFeeConcern >= 80 ? 'losing 33.3% plus hidden costs and ending up with less after Kaiser/hospital liens' : p.courtroomFear >= 75 ? 'getting dragged into a stressful courtroom trial or causing trouble for my family' : `trusting ${persona.city === 'Oakland' ? 'an' : 'a'} ${persona.city} firm to actually care about my ${c.corridor.split('(')[0].trim()} case instead of treating me like a number`}.`;

    return {
      questionId: q.id,
      rationale: openText,
    };
  });
}
