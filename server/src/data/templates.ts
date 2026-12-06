import type { FocusGroupPreset, SurveyTemplate } from '../../../shared/types.js';

export const FOCUS_GROUP_PRESETS: FocusGroupPreset[] = [
  {
    id: 'preset-billboard-vs-local',
    name: 'A/B Benchmark: Aggressive I-880 Billboard vs. Transparent Bay Area Trial Counsel',
    description:
      'Tests classic high-hype personal injury messaging against calm, locally grounded California legal education (Kaiser liens, 33.3% clarity, local offices).',
    assetType: 'landing_page',
    mode: 'ab_test',
    variantA: {
      label: 'Variant A — High-Urgency Billboard Style',
      headline: 'HURT IN A BAY AREA CAR CRASH? WE WIN MILLIONS — CALL NOW!',
      body: 'Insurance companies HATE us! Don’t wait another second—accident victims who call us get MAXIMUM CASH FAST. Over $500 MILLION recovered statewide. Call our 24/7 hotline right now before it’s too late! No fee unless we win!',
      cta: 'GET MY CASH ESTIMATE NOW →',
    },
    variantB: {
      label: 'Variant B — Local Bay Area Counsel & Lien Clarity',
      headline: 'Injured on I-880, US-101, or in SF? Understand Your Real Recovery Before Signing Anything.',
      body: 'Before you give a recorded statement or accept a fast $2,500 check, talk directly with a local Oakland, San Jose, or San Francisco trial attorney. We walk you through exact net-to-client math—including our transparent 33.3% pre-litigation fee, Kaiser & Medi-Cal lien reduction, 2026 SB 371 rideshare limits, and 6-month transit deadlines. Fluent Spanish, Cantonese, Mandarin, Vietnamese & Tagalog teams. Zero upfront cost, zero pressure.',
      cta: 'Book a Free 15-Min Bay Area Case Review',
    },
  },
  {
    id: 'preset-bilingual-google-ad',
    name: 'A/B Test: Generic English Google Ad vs. Bilingual Privacy & Medical-Care Ad',
    description:
      'Measures lift among Spanish, Vietnamese, Cantonese, Mandarin, and Tagalog Bay Area crash victims when privacy (Evid. Code § 351.2) and zero-upfront care are addressed.',
    assetType: 'google_search_ad',
    mode: 'ab_test',
    variantA: {
      label: 'Variant A — Standard Search Ad',
      headline: 'Bay Area Car Accident Lawyers | Free Consultation | Top Rated',
      body: 'Injured in a car accident in Oakland, San Jose, or San Francisco? Our experienced attorneys fight for full compensation. No fee unless we win. Call 24/7.',
      cta: 'Call Now For Free Evaluation',
    },
    variantB: {
      label: 'Variant B — Multilingual Medical & Privacy-First Ad',
      headline: 'Oakland, SJ & SF Crash Lawyers | Hablamos Español, Tiếng Việt & 廣東話',
      body: 'Hospital bills piling up after a crash? Get medical care with $0 upfront, protect your family’s privacy under CA law (Evid. Code § 351.2), and speak directly in your language with local Bay Area attorneys. Most cases settle without court.',
      cta: 'Text or Call Local Team (Free)',
    },
  },
  {
    id: 'preset-rideshare-2026',
    name: 'Single Concept: 2026 SB 371 Uber, Lyft & Waymo Crash Landing Page',
    description:
      'Evaluates a specialized Bay Area rideshare & autonomous-vehicle landing page highlighting 2026 SB 371 coverage cuts.',
    assetType: 'landing_page',
    mode: 'single',
    variantA: {
      label: '2026 Rideshare & Waymo Specialist Hero',
      headline: 'Hurt in an Uber, Lyft, or Waymo Crash in the Bay Area? 2026 Insurance Rules Changed Everything.',
      body: 'As of Jan 1, 2026, California’s SB 371 slashed rideshare uninsured motorist coverage from $1M down to $60,000. Our SF, Oakland, and San Jose trial lawyers uncover every policy layer—preserving Waymo 360° telemetry, investigating third-party & commercial fault, documenting 1099 gig wages, and taking 0% on your vehicle property damage.',
      cta: 'Check Your 2026 Coverage Layers Free',
    },
  },
];

export const SURVEY_TEMPLATES: SurveyTemplate[] = [
  {
    id: 'survey-attorney-trust',
    title: 'Bay Area PI Attorney Trust & Channel Discovery Study',
    description:
      'Measures where Oakland, San Jose, and San Francisco car-accident victims look first, how they react to highway billboards, and what triggers a consultation call.',
    questions: [
      {
        id: 'q1',
        prompt: 'In the first week after an injury crash, where would you look FIRST to evaluate a personal injury lawyer?',
        type: 'single_choice',
        options: [
          'Google Search & reading verified Google Reviews',
          'Asking family, friends, or community chats (WhatsApp / WeChat / Zalo)',
          'Reddit (r/bayarea, r/oakland, r/SanJose, r/sanfrancisco) or Nextdoor',
          'Calling a firm I recognize from I-880 / US-101 billboards or radio/TV',
          'Checking CA State Bar records or asking a lawyer/doctor I already know',
        ],
      },
      {
        id: 'q2',
        prompt: 'How much does seeing a firm on an I-880 or US-101 billboard increase your trust in hiring them?',
        type: 'likert_5',
        scaleLabels: ['1 — Strongly lowers my trust', '5 — Strongly increases my trust'],
      },
      {
        id: 'q3',
        prompt: 'Which headline promise would make you more likely to schedule a free consultation?',
        type: 'ab_choice',
        options: [
          'Option A: "$500M+ Won for California Crash Victims — Maximum Cash Fast!"',
          'Option B: "See Your Real Net Recovery: Transparent 33.3% Fee & Kaiser/Hospital Lien Reduction"',
        ],
      },
      {
        id: 'q4',
        prompt: 'What is your single biggest hesitation right now about calling a personal injury attorney?',
        type: 'open_ended',
      },
    ],
  },
  {
    id: 'survey-fees-liens-law',
    title: 'Fee Transparency, Kaiser Liens & 2026 California Law Awareness',
    description:
      'Tests victim anxiety around contingency fees, Kaiser/Medi-Cal subrogation, Prop 213, and SB 371 rideshare limits.',
    questions: [
      {
        id: 'q1',
        prompt: 'How worried are you that after attorney fees (33.3%) and hospital/Kaiser liens, you will take home very little?',
        type: 'likert_5',
        scaleLabels: ['1 — Not worried at all', '5 — Extremely worried'],
      },
      {
        id: 'q2',
        prompt: 'Which factor would most convince you a Bay Area PI firm is honest and worth their contingency fee?',
        type: 'single_choice',
        options: [
          'Showing sample net-to-client settlement math (including lien reductions & costs)',
          'Guaranteeing they take 0% fee on my car property damage / repair check',
          'Speaking directly with the actual attorney (not a call center) on call #1',
          'Offering fluent service in my preferred home language with zero court pressure',
        ],
      },
      {
        id: 'q3',
        prompt: 'If an insurance adjuster offered you $3,000 within 10 days of your crash, what would you do?',
        type: 'single_choice',
        options: [
          'Reject it immediately and hire a personal injury attorney',
          'Wait until MRI / doctor follow-up and talk to 1–2 lawyers first',
          'Try negotiating higher by myself before deciding on a lawyer',
          'Seriously consider taking it to pay immediate rent/bills and avoid stress',
        ],
      },
      {
        id: 'q4',
        prompt: 'What one question would you ask a Bay Area attorney in the first 3 minutes of an intake call to test if they know what they are doing?',
        type: 'open_ended',
      },
    ],
  },
  {
    id: 'survey-multilingual-intake',
    title: 'Multilingual & Community Intake Friction Audit',
    description:
      'Evaluates preferred contact channels, language comfort, privacy concerns, and intake speed across Bay Area communities.',
    questions: [
      {
        id: 'q1',
        prompt: 'How do you prefer to make FIRST contact with a personal injury law firm?',
        type: 'single_choice',
        options: [
          'Direct phone call with a real local person (no automated maze)',
          'SMS / text message or WhatsApp / WeChat before getting on a call',
          'Short online intake form followed by an email/scheduled 15-min call',
          'Having a family member or trusted friend call on my behalf first',
        ],
      },
      {
        id: 'q2',
        prompt: 'How important is having fluent native-language support (or culturally aligned staff) during your legal case?',
        type: 'likert_5',
        scaleLabels: ['1 — Not important', '5 — Essential deal-maker'],
      },
      {
        id: 'q3',
        prompt: 'Which intake approach feels more trustworthy to you?',
        type: 'ab_choice',
        options: [
          'Option A: Send an instant DocuSign retainer link on the first 5-minute call to "lock in representation immediately"',
          'Option B: Send a plain-language written summary + fee sheet first and let me review with family overnight',
        ],
      },
      {
        id: 'q4',
        prompt: 'Describe one thing a law firm could say on a phone call or landing page that would immediately make you hang up or close the tab.',
        type: 'open_ended',
      },
    ],
  },
];
