export type BayCity = 'Oakland' | 'San Jose' | 'San Francisco';

export type HiringSegment = 'ready_to_hire' | 'fence_sitter' | 'skeptical';

export type AccidentStage =
  | 'acute_er_48h'
  | 'adjuster_lowball_2w'
  | 'medical_lien_squeeze_6w'
  | 'complex_liability_3m';

export type LanguageCode = 'en' | 'es' | 'yue' | 'zh' | 'vi' | 'tl';

export type HealthInsuranceType =
  | 'Kaiser HMO'
  | 'Employer PPO'
  | 'Medi-Cal'
  | 'Uninsured';

export type AutoInsuranceStatus =
  | 'Full + High UM/UIM'
  | 'CA Minimum 30/60/15'
  | 'Uninsured (Prop 213 Risk)'
  | 'Passenger / No Car';

export type ProviderId = 'offline' | 'openai' | 'anthropic' | 'gemini';

export interface ProviderConfig {
  provider: ProviderId;
  model?: string;
  apiKey?: string;
}

export interface ProviderCatalogEntry {
  id: ProviderId;
  name: string;
  description: string;
  requiresKey: boolean;
  serverKeyConfigured: boolean;
  defaultModel: string;
  models: string[];
}

export interface CrashContext {
  corridor: string;
  crashType: string;
  atFaultParty: string;
  accidentStage: AccidentStage;
  daysSinceCrash: number;
  injuries: string[];
  injurySeverity: 'moderate' | 'serious' | 'catastrophic';
  hospitalVisited: string;
  healthInsurance: HealthInsuranceType;
  autoInsurance: AutoInsuranceStatus;
  estimatedMedicalBills: number;
  lostWagesToDate: number;
  adjusterOfferAmount: number | null;
  legalFlags: string[];
}

export interface PersonaPsychometrics {
  hiringSegment: HiringSegment;
  attorneyHiringIntent: number;
  billboardSkepticism: number;
  contingencyFeeConcern: number;
  courtroomFear: number;
  medicalLienAnxiety: number;
  privacyOrImmigrationConcern: number;
}

export interface PersonaProfile {
  id: string;
  name: string;
  isFlagship: boolean;
  age: number;
  gender: string;
  city: BayCity;
  neighborhood: string;
  zipCode: string;
  occupation: string;
  annualIncome: number;
  householdType: string;
  culturalBackground: string;
  primaryLanguage: LanguageCode;
  languageLabel: string;
  englishProficiency: 'native' | 'fluent' | 'conversational' | 'limited';
  crashContext: CrashContext;
  psychometrics: PersonaPsychometrics;
  researchChannels: string[];
  trustTriggers: string[];
  dealBreakers: string[];
  backstory: string;
  voiceStyle: string;
  sampleQuote: string;
  createdAt: string;
}

export interface GenerateCohortRequest {
  count: number;
  city?: BayCity | 'all';
  hiringSegment?: HiringSegment | 'all';
  accidentStage?: AccidentStage | 'all';
  language?: LanguageCode | 'all';
  focusTopic?: string;
}

export type CreativeAssetType =
  | 'google_search_ad'
  | 'meta_tiktok_ad'
  | 'highway_billboard'
  | 'landing_page'
  | 'intake_sms_script'
  | 'video_tv_script';

export interface CrawledPageSignals {
  hasLocalBayAreaAddressOrAreaCode: boolean;
  detectedCities: string[];
  hasMultilingualSupport: boolean;
  detectedLanguages: string[];
  hasFeeTransparency: boolean;
  hasReviewsOrSocialProof: boolean;
  hasClickToCall: boolean;
  detectedPhones: string[];
  hasMedicalLienInfo: boolean;
  hasRideshareOr2026LawInfo: boolean;
  wordCount: number;
}

export interface CrawledPageResult {
  url: string;
  finalUrl: string;
  fetchedAt: string;
  title: string;
  metaDescription: string;
  h1: string;
  subheadings: string[];
  ctaCandidates: string[];
  extractedHeadline: string;
  extractedBody: string;
  extractedCta: string;
  signals: CrawledPageSignals;
}

export interface CreativeVariantInput {
  label: string;
  headline: string;
  body: string;
  cta: string;
  sourceUrl?: string;
  crawledSignals?: CrawledPageSignals;
}

export interface FocusGroupRequest {
  title: string;
  assetType: CreativeAssetType;
  mode: 'single' | 'ab_test';
  variantA: CreativeVariantInput;
  variantB?: CreativeVariantInput;
  personaIds: string[];
  includeNativeLanguage?: boolean;
}

export interface VariantEvaluation {
  conversionLikelihood: number;
  trustScore: number;
  emotionalResonance: number;
  clarityScore: number;
  likelyAction: 'call_or_submit' | 'research_reviews_first' | 'save_for_later' | 'ignore_or_bounce';
  hookedBy: string;
  repelledBy: string;
  topObjection: string;
  unansweredQuestion: string;
  verbatimQuote: string;
  nativeLanguageQuote?: string;
}

export interface TwinFocusGroupResponse {
  personaId: string;
  personaName: string;
  city: BayCity;
  neighborhood: string;
  hiringSegment: HiringSegment;
  primaryLanguage: LanguageCode;
  languageLabel: string;
  accidentStage: AccidentStage;
  evalA: VariantEvaluation;
  evalB?: VariantEvaluation;
  preferredVariant?: 'A' | 'B' | 'tie';
  preferenceReason?: string;
}

export interface SegmentScoreSummary {
  key: string;
  label: string;
  count: number;
  avgConversionA: number;
  avgTrustA: number;
  avgResonanceA: number;
  avgClarityA: number;
  avgConversionB?: number;
  avgTrustB?: number;
  avgResonanceB?: number;
  avgClarityB?: number;
  bWinRate?: number;
}

export interface FocusGroupAggregate {
  totalRespondents: number;
  avgConversionA: number;
  avgTrustA: number;
  avgResonanceA: number;
  avgClarityA: number;
  bounceRateA: number;
  avgConversionB?: number;
  avgTrustB?: number;
  avgResonanceB?: number;
  avgClarityB?: number;
  bounceRateB?: number;
  winner?: 'A' | 'B' | 'tie';
  winCounts?: { A: number; B: number; tie: number };
  byCity: SegmentScoreSummary[];
  byHiringSegment: SegmentScoreSummary[];
  byLanguage: SegmentScoreSummary[];
  topObjections: { theme: string; count: number; sampleQuote: string }[];
  rewriteSuggestions: string[];
}

export interface FocusGroupRun {
  id: string;
  title: string;
  assetType: CreativeAssetType;
  mode: 'single' | 'ab_test';
  provider: ProviderId;
  model: string;
  variantA: CreativeVariantInput;
  variantB?: CreativeVariantInput;
  personaIds: string[];
  responses: TwinFocusGroupResponse[];
  aggregate: FocusGroupAggregate;
  createdAt: string;
}

export type RoleplayMode = 'intake_screening' | 'discovery_interview';
export type RoleplayLanguageMode = 'english' | 'native_with_translation';

export interface RoleplayMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'twin' | 'system';
  content: string;
  englishTranslation?: string;
  trustScoreAfter?: number;
  trustDelta?: number;
  internalThought?: string;
  addressedConcerns?: string[];
  missedOpportunities?: string[];
  createdAt: string;
}

export interface RoleplayScorecard {
  overallScore: number;
  outcome: 'Signed Retainer' | 'Booked Attorney Callback' | 'Still Comparing Firms' | 'Lost Lead / Hung Up';
  rubrics: {
    empathyAndDeescalation: number;
    feeAndProcessTransparency: number;
    caLegalAccuracy: number;
    objectionResolution: number;
    conversionReadiness: number;
  };
  strengths: string[];
  improvements: string[];
  summary: string;
  generatedAt: string;
}

export interface RoleplaySession {
  id: string;
  personaId: string;
  personaName: string;
  personaCity: BayCity;
  personaLanguage: string;
  mode: RoleplayMode;
  languageMode: RoleplayLanguageMode;
  provider: ProviderId;
  model: string;
  currentTrustScore: number;
  initialTrustScore: number;
  status: 'active' | 'completed';
  scorecard?: RoleplayScorecard;
  messages: RoleplayMessage[];
  createdAt: string;
  updatedAt: string;
}

export type SurveyQuestionType = 'single_choice' | 'likert_5' | 'ab_choice' | 'open_ended';

export interface SurveyQuestion {
  id: string;
  prompt: string;
  type: SurveyQuestionType;
  options?: string[];
  scaleLabels?: [string, string];
}

export interface SurveyRequest {
  title: string;
  description?: string;
  questions: SurveyQuestion[];
  personaIds: string[];
}

export interface TwinSurveyAnswer {
  questionId: string;
  choiceValue?: string;
  likertValue?: number;
  rationale: string;
}

export interface TwinSurveyResponse {
  personaId: string;
  personaName: string;
  city: BayCity;
  hiringSegment: HiringSegment;
  primaryLanguage: LanguageCode;
  languageLabel: string;
  accidentStage: AccidentStage;
  healthInsurance: HealthInsuranceType;
  answers: TwinSurveyAnswer[];
}

export interface SurveyRun {
  id: string;
  title: string;
  description: string;
  provider: ProviderId;
  model: string;
  questions: SurveyQuestion[];
  personaIds: string[];
  responses: TwinSurveyResponse[];
  createdAt: string;
}

export type ExportFormat =
  | 'llm_prompt_pack'
  | 'voice_agent_config'
  | 'cohort_json'
  | 'cohort_csv'
  | 'persona_dossier_md';

export interface ExportRequest {
  format: ExportFormat;
  personaIds: string[];
  useCase?: 'intake_roleplay' | 'ad_focus_group' | 'qualitative_interview';
}

export interface ExportResult {
  format: ExportFormat;
  filename: string;
  mimeType: string;
  content: string;
  personaCount: number;
}

export interface CityPrior {
  city: BayCity;
  county: string;
  population: number;
  medianHouseholdIncome: number;
  medianAge: number;
  povertyRatePct: number;
  nonEnglishHomePct: number;
  demographics: { group: string; pct: number }[];
  topLanguages: { code: LanguageCode; label: string; weight: number }[];
  highRiskCorridors: string[];
  neighborhoods: { name: string; zip: string; vibe: string }[];
  hospitals: { name: string; level: string }[];
}

export interface LegalContextRule {
  id: string;
  code: string;
  title: string;
  effectiveDate: string;
  summary: string;
  victimImpact: string;
}

export interface FocusGroupPreset {
  id: string;
  name: string;
  description: string;
  assetType: CreativeAssetType;
  mode: 'single' | 'ab_test';
  variantA: CreativeVariantInput;
  variantB?: CreativeVariantInput;
}

export interface SurveyTemplate {
  id: string;
  title: string;
  description: string;
  questions: SurveyQuestion[];
}
