import crypto from 'node:crypto';
import type {
  AccidentStage,
  AutoInsuranceStatus,
  BayCity,
  GenerateCohortRequest,
  HealthInsuranceType,
  HiringSegment,
  LanguageCode,
  PersonaProfile,
} from '../../../shared/types.js';
import { BAY_AREA_PRIORS } from './bayAreaPriors.js';

const NAME_POOLS: Record<LanguageCode, { first: string[]; last: string[] }> = {
  en: {
    first: ['Jordan', 'Taylor', 'Marcus', 'Samantha', 'Andre', 'Lauren', 'Kyle', 'Brianna', 'Trevor', 'Aaliyah', 'Nate', 'Chloe'],
    last: ['Carter', 'Simmons', 'Reynolds', 'Bennett', 'Cooper', 'Hayes', 'Foster', 'Wallace', 'Brooks', 'Kim', 'Patel', 'O’Connor'],
  },
  es: {
    first: ['Diego', 'Sofia', 'Luis', 'Valeria', 'Hector', 'Camila', 'Jorge', 'Lucia', 'Miguel', 'Gabriela'],
    last: ['Hernandez', 'Castillo', 'Morales', 'Vargas', 'Rojas', 'Navarro', 'Ortega', 'Guzman', 'Salazar', 'Reyes'],
  },
  yue: {
    first: ['Wai-Man', 'Siu-Fong', 'Ka-Ho', 'Wing-Yan', 'Chi-Keung', 'Pui-Shan', 'Tsz-Hin', 'Yuk-Ling'],
    last: ['Leung', 'Cheung', 'Tam', 'Ho', 'Ng', 'Kwok', 'Chan', 'Lam'],
  },
  zh: {
    first: ['Jian', 'Xin', 'Yifan', 'Meng', 'Bo', 'Shu', 'Lin', 'Hao'],
    last: ['Liu', 'Wang', 'Chen', 'Yang', 'Zhao', 'Zhou', 'Sun', 'Xu'],
  },
  vi: {
    first: ['Minh', 'Trang', 'Quoc', 'Hanh', 'Tuan', 'Phuong', 'Khanh', 'Thao'],
    last: ['Tran', 'Le', 'Pham', 'Hoang', 'Vo', 'Dang', 'Bui', 'Do'],
  },
  tl: {
    first: ['Carlo', 'Grace', 'Ramon', 'Joy', 'Paolo', 'Liza', 'Jomar', 'Clarissa'],
    last: ['Reyes', 'Cruz', 'Mendoza', 'Villanueva', 'Aquino', 'Bautista', 'Garcia', 'Torres'],
  },
};

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  es: 'Spanish (Español)',
  yue: 'Cantonese (廣東話)',
  zh: 'Mandarin (普通话)',
  vi: 'Vietnamese (Tiếng Việt)',
  tl: 'Tagalog',
};

const OCCUPATIONS_BY_INCOME: { band: 'low' | 'mid' | 'high'; roles: { title: string; min: number; max: number }[] }[] = [
  {
    band: 'low',
    roles: [
      { title: 'Warehouse Fulfillment Associate', min: 48000, max: 66000 },
      { title: 'Hospitality & Restaurant Shift Lead', min: 45000, max: 64000 },
      { title: 'Rideshare & Delivery Driver (Uber/Lyft/DoorDash)', min: 46000, max: 72000 },
      { title: 'Home Health Caregiver', min: 50000, max: 68000 },
      { title: 'Commercial Cleaning Crew Supervisor', min: 52000, max: 70000 },
    ],
  },
  {
    band: 'mid',
    roles: [
      { title: 'Hospital Medical Assistant / Phlebotomist', min: 74000, max: 102000 },
      { title: 'Union Electrician Apprentice', min: 82000, max: 118000 },
      { title: 'Public School Teacher', min: 84000, max: 112000 },
      { title: 'Small Business Salon / Cafe Owner', min: 78000, max: 125000 },
      { title: 'County Logistics Coordinator', min: 76000, max: 105000 },
    ],
  },
  {
    band: 'high',
    roles: [
      { title: 'Senior Software Engineer', min: 175000, max: 260000 },
      { title: 'Biotech Clinical Research Manager', min: 145000, max: 205000 },
      { title: 'Registered Nurse (ER / Med-Surg)', min: 140000, max: 185000 },
      { title: 'Hardware Systems Architect', min: 180000, max: 255000 },
      { title: 'Product Designer (Tech)', min: 155000, max: 215000 },
    ],
  },
];

const CRASH_SCENARIOS = [
  {
    type: 'High-speed rear-end freeway collision in sudden stop-and-go congestion',
    atFault: 'Distracted insured driver (CA minimum 30/60/15 policy)',
    injuries: ['Cervical disc bulge', 'Lumbar strain', 'Post-concussive headaches'],
    severity: 'serious' as const,
    flag: 'SB 1107 30/60/15 Policy Limit Pressure',
  },
  {
    type: 'Intersection T-bone collision caused by red-light runner',
    atFault: 'Commercial delivery van (fleet liability policy)',
    injuries: ['Rotator cuff tear', 'Rib contusions', 'Acute whiplash'],
    severity: 'serious' as const,
    flag: 'Commercial Fleet Policy Investigation Needed',
  },
  {
    type: 'Uber / Lyft passenger injured when uninsured sedan struck the rideshare',
    atFault: 'Uninsured third-party driver + TNC UM/UIM layer',
    injuries: ['Lumbar herniated disc', 'Wrist sprain', 'Mild concussion'],
    severity: 'serious' as const,
    flag: 'SB 371 (2026) Rideshare UM/UIM $60k Cap',
  },
  {
    type: 'Multi-car chain reaction sideswipe near freeway interchange',
    atFault: 'Disputed comparative fault between two drivers',
    injuries: ['Moderate whiplash', 'Upper thoracic sprain', 'Knee contusion'],
    severity: 'moderate' as const,
    flag: 'Pure Comparative Negligence Dispute',
  },
  {
    type: 'Public transit bus (Muni / AC Transit / VTA) collision or sudden impact',
    atFault: 'Public transit agency + private vehicle',
    injuries: ['Fractured clavicle', 'Hip contusion', 'Cervical strain'],
    severity: 'serious' as const,
    flag: 'Cal. Gov. Code § 911.2 — 6-Month Government Claim Deadline',
  },
];

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)];
}

function pickWeighted<T extends { weight: number }>(items: T[], rand: () => number): T {
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  let r = rand() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function generateCalibratedCohort(
  request: GenerateCohortRequest,
  seed?: number
): PersonaProfile[] {
  const count = Math.max(1, Math.min(30, request.count || 6));
  const rand = createSeededRandom(seed ?? Date.now() + Math.floor(Math.random() * 100000));
  const cities: BayCity[] = ['Oakland', 'San Jose', 'San Francisco'];
  const segments: { val: HiringSegment; weight: number }[] = [
    { val: 'ready_to_hire', weight: 0.35 },
    { val: 'fence_sitter', weight: 0.40 },
    { val: 'skeptical', weight: 0.25 },
  ];
  const stages: AccidentStage[] = [
    'acute_er_48h',
    'adjuster_lowball_2w',
    'medical_lien_squeeze_6w',
    'complex_liability_3m',
  ];

  const generated: PersonaProfile[] = [];

  for (let i = 0; i < count; i++) {
    const city: BayCity =
      request.city && request.city !== 'all' ? request.city : cities[i % cities.length];
    const prior = BAY_AREA_PRIORS[city];

    const language: LanguageCode =
      request.language && request.language !== 'all'
        ? request.language
        : pickWeighted(prior.topLanguages, rand).code;

    const hiringSegment: HiringSegment =
      request.hiringSegment && request.hiringSegment !== 'all'
        ? request.hiringSegment
        : pickWeighted(segments, rand).val;

    const accidentStage: AccidentStage =
      request.accidentStage && request.accidentStage !== 'all'
        ? request.accidentStage
        : pick(stages, rand);

    const namePool = NAME_POOLS[language];
    const name = `${pick(namePool.first, rand)} ${pick(namePool.last, rand)}`;
    const neighborhoodObj = pick(prior.neighborhoods, rand);
    const corridor = pick(prior.highRiskCorridors, rand);
    const hospital = pick(prior.hospitals, rand).name;

    const incomeBandRoll = rand();
    const bandIdx =
      city === 'Oakland'
        ? incomeBandRoll < 0.38
          ? 0
          : incomeBandRoll < 0.72
            ? 1
            : 2
        : incomeBandRoll < 0.24
          ? 0
          : incomeBandRoll < 0.56
            ? 1
            : 2;
    const role = pick(OCCUPATIONS_BY_INCOME[bandIdx].roles, rand);
    const annualIncome = Math.round((role.min + rand() * (role.max - role.min)) / 1000) * 1000;

    const focusLower = (request.focusTopic ?? '').toLowerCase();
    let scenario = pick(CRASH_SCENARIOS, rand);
    if (focusLower.includes('uber') || focusLower.includes('lyft') || focusLower.includes('rideshare')) {
      scenario = CRASH_SCENARIOS[2];
    } else if (focusLower.includes('bus') || focusLower.includes('muni') || focusLower.includes('transit')) {
      scenario = CRASH_SCENARIOS[4];
    } else if (focusLower.includes('truck') || focusLower.includes('commercial')) {
      scenario = CRASH_SCENARIOS[1];
    }

    const healthInsurance: HealthInsuranceType =
      bandIdx === 2
        ? rand() < 0.45
          ? 'Kaiser HMO'
          : 'Employer PPO'
        : bandIdx === 1
          ? rand() < 0.55
            ? 'Kaiser HMO'
            : 'Employer PPO'
          : rand() < 0.45
            ? 'Medi-Cal'
            : rand() < 0.75
              ? 'Uninsured'
              : 'Kaiser HMO';

    const autoInsurance: AutoInsuranceStatus =
      scenario.type.includes('passenger') || scenario.type.includes('bus')
        ? 'Passenger / No Car'
        : bandIdx === 0 && rand() < 0.28
          ? 'Uninsured (Prop 213 Risk)'
          : bandIdx === 2
            ? 'Full + High UM/UIM'
            : 'CA Minimum 30/60/15';

    const daysMap: Record<AccidentStage, number> = {
      acute_er_48h: clamp(1 + rand() * 2, 1, 3),
      adjuster_lowball_2w: clamp(6 + rand() * 10, 5, 16),
      medical_lien_squeeze_6w: clamp(30 + rand() * 25, 28, 58),
      complex_liability_3m: clamp(60 + rand() * 45, 55, 110),
    };
    const daysSinceCrash = daysMap[accidentStage];

    const estimatedMedicalBills =
      Math.round(
        ((accidentStage === 'acute_er_48h' ? 9500 : accidentStage === 'adjuster_lowball_2w' ? 16500 : 34000) *
          (0.75 + rand() * 0.7)) /
          100
      ) * 100;

    const lostWagesToDate =
      Math.round(((annualIncome / 260) * Math.min(daysSinceCrash * 0.45, 35)) / 50) * 50;

    const adjusterOfferAmount =
      accidentStage === 'acute_er_48h'
        ? null
        : Math.round((estimatedMedicalBills * (0.2 + rand() * 0.22)) / 100) * 100;

    const legalFlags = [scenario.flag];
    if (healthInsurance === 'Kaiser HMO') legalFlags.push('Kaiser Permanente HMO Subrogation Lien');
    if (healthInsurance === 'Medi-Cal') legalFlags.push('Medi-Cal Lien Reduction Required');
    if (healthInsurance === 'Uninsured') legalFlags.push('Medical Lien / Letter of Protection (LOP) Care');
    if (autoInsurance === 'Uninsured (Prop 213 Risk)') {
      legalFlags.push('Proposition 213 (Cal. Civ. Code § 3333.4) Non-Economic Bar');
    }
    if (language !== 'en' && bandIdx === 0) {
      legalFlags.push('CA Evidence Code § 351.2 Privacy Sensitivity');
    }

    const baseIntent =
      hiringSegment === 'ready_to_hire'
        ? 78 + rand() * 16
        : hiringSegment === 'fence_sitter'
          ? 52 + rand() * 18
          : 28 + rand() * 22;

    const billboardSkepticism = clamp(
      (hiringSegment === 'skeptical' ? 86 : bandIdx === 2 ? 82 : 58) + (rand() * 16 - 8),
      35,
      98
    );

    const englishProficiency =
      language === 'en'
        ? 'native'
        : bandIdx === 2
          ? 'fluent'
          : rand() < 0.55
            ? 'conversational'
            : 'limited';

    const culturalMap: Record<LanguageCode, string> = {
      en: pick(['Bay Area Multi-Gen Resident', 'Black / African American', 'White', 'Asian-American (2nd Gen)'], rand),
      es: 'Hispanic / Latino (Bay Area community)',
      yue: 'Chinese-American (Cantonese-speaking household)',
      zh: 'Chinese-American (Mandarin-speaking household)',
      vi: 'Vietnamese-American (Bay Area household)',
      tl: 'Filipino-American (Bay Area household)',
    };

    const channelsByLang: Record<LanguageCode, string[]> = {
      en: ['Google Search & Reviews', 'Reddit (r/bayarea)', 'Nextdoor', 'Friend Referrals'],
      es: ['Spanish Google Search', 'Family WhatsApp Groups', 'Local Spanish Radio', 'Google Maps Reviews'],
      yue: ['WeChat Community Groups', 'Cantonese Community Referrals', 'Adult Children Vetting Yelp/Google'],
      zh: ['1Point3Acres / Blind', 'WeChat Bay Area Groups', 'Google Reviews', 'Colleague Referrals'],
      vi: ['Zalo & Vietnamese Facebook', 'Little Saigon / Community Referrals', 'Google Reviews'],
      tl: ['Filipino Church & Nurse Networks', 'Facebook Messenger Groups', 'Google Reviews', 'Yelp'],
    };

    const persona: PersonaProfile = {
      id: `gen-${city.toLowerCase().replace(/\s+/g, '-')}-${crypto.randomUUID().slice(0, 8)}`,
      name,
      isFlagship: false,
      age: clamp(24 + rand() * 42, 23, 68),
      gender: rand() < 0.52 ? 'Female' : 'Male',
      city,
      neighborhood: neighborhoodObj.name,
      zipCode: neighborhoodObj.zip,
      occupation: role.title,
      annualIncome,
      householdType: rand() < 0.55 ? 'Family household (children or parents supported)' : 'Single / partnered Bay Area renter',
      culturalBackground: culturalMap[language],
      primaryLanguage: language,
      languageLabel: LANGUAGE_LABELS[language],
      englishProficiency,
      crashContext: {
        corridor,
        crashType: scenario.type,
        atFaultParty: scenario.atFault,
        accidentStage,
        daysSinceCrash,
        injuries: scenario.injuries,
        injurySeverity: scenario.severity,
        hospitalVisited: hospital,
        healthInsurance,
        autoInsurance,
        estimatedMedicalBills,
        lostWagesToDate,
        adjusterOfferAmount,
        legalFlags: Array.from(new Set(legalFlags)),
      },
      psychometrics: {
        hiringSegment,
        attorneyHiringIntent: clamp(baseIntent, 20, 96),
        billboardSkepticism,
        contingencyFeeConcern: clamp((bandIdx === 2 ? 84 : 72) + (rand() * 14 - 7), 45, 96),
        courtroomFear: clamp((language !== 'en' ? 76 : 54) + (rand() * 18 - 9), 25, 94),
        medicalLienAnxiety: clamp((healthInsurance === 'Uninsured' || healthInsurance === 'Kaiser HMO' ? 84 : 66) + (rand() * 14 - 7), 38, 96),
        privacyOrImmigrationConcern: clamp(language !== 'en' && bandIdx === 0 ? 74 + rand() * 18 : 18 + rand() * 22, 10, 94),
      },
      researchChannels: channelsByLang[language],
      trustTriggers: [
        `Local ${city} office & verified ${prior.county} track record`,
        healthInsurance === 'Kaiser HMO'
          ? 'Clear Kaiser HMO subrogation lien reduction plan'
          : 'Plain-English explanation of medical bills & $0 upfront care',
        language !== 'en'
          ? `Fluent ${LANGUAGE_LABELS[language]} staff without pushy call-center scripts`
          : 'Transparent 33.3% contingency fee & net-to-client settlement math',
      ],
      dealBreakers: [
        'Aggressive "MILLIONS WON! CALL NOW!" highway billboard hype',
        'Rushing to sign an e-retainer before answering basic medical & fee questions',
        'Generic out-of-area call center unfamiliar with Bay Area roads or 2026 CA law',
      ],
      backstory: `${name} is a ${role.title.toLowerCase()} living in ${neighborhoodObj.name}, ${city} who was injured ${daysSinceCrash} days ago in a ${scenario.type.toLowerCase()} along ${corridor}. After being seen at ${hospital} with bills around $${estimatedMedicalBills.toLocaleString()}, ${name} is weighing whether hiring a personal injury lawyer is truly worth the 33.3% fee${adjusterOfferAmount ? ` after receiving an early $${adjusterOfferAmount.toLocaleString()} adjuster offer` : ''}.`,
      voiceStyle:
        hiringSegment === 'skeptical'
          ? 'Analytical, skeptical of marketing claims, demands transparent math and Bay Area competence.'
          : hiringSegment === 'ready_to_hire'
            ? 'Urgent, practical, actively comparing 2–3 local firms on speed, expertise, and trust.'
            : 'Cautious, overwhelmed by bills and pain, seeking reassurance without feeling pressured into court.',
      sampleQuote: `After getting hit near ${corridor.split('(')[0].trim()} and going to ${hospital.split('(')[0].trim()}, my bills are already $${estimatedMedicalBills.toLocaleString()}. I need straight answers—not billboard hype—about fees and how my ${healthInsurance} bills get handled.`,
      createdAt: new Date().toISOString(),
    };

    generated.push(persona);
  }

  return generated;
}
