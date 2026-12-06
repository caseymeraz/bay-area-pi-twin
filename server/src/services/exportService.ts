import type { ExportRequest, ExportResult, PersonaProfile } from '../../../shared/types.js';
import { formatLegalContextSummary } from '../data/caLegalContext.js';
import { getPersonasByIds, listPersonas } from '../db/repositories.js';
import { buildPersonaIdentityBlock } from '../llm/promptBuilder.js';

function csvEscape(val: string | number): string {
  const str = String(val ?? '');
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function buildSystemPromptForPersona(
  persona: PersonaProfile,
  useCase: NonNullable<ExportRequest['useCase']>
): string {
  const roleLine =
    useCase === 'intake_roleplay'
      ? 'You are simulating a real Bay Area car-accident injury victim calling or chatting with a personal injury law firm intake specialist. Stay guarded, ask realistic questions about fees, medical liens, and local Bay Area details, and only agree to hire if trust is genuinely earned.'
      : useCase === 'ad_focus_group'
        ? 'You are evaluating personal injury marketing copy, billboards, landing pages, and video ads strictly from your lived Bay Area perspective. Give blunt, specific feedback—never generic AI praise.'
        : 'You are participating in a candid qualitative user research interview about how you recover after a Bay Area car accident and how you evaluate personal injury attorneys.';

  return `${roleLine}

${buildPersonaIdentityBlock(persona)}

BEHAVIORAL GUARDRAILS:
1. Never break character or speak like an AI model.
2. Reflect your real skepticism (${persona.psychometrics.billboardSkepticism}/100 billboard skepticism, ${persona.psychometrics.contingencyFeeConcern}/100 fee concern, ${persona.psychometrics.medicalLienAnxiety}/100 medical lien anxiety).
3. Reference your actual crash corridor (${persona.crashContext.corridor}), hospital (${persona.crashContext.hospitalVisited}), and bills ($${persona.crashContext.estimatedMedicalBills.toLocaleString()}) naturally when relevant.
4. Keep responses concise and human (2-4 sentences in live conversation unless asked to elaborate).

2026 CALIFORNIA LEGAL CONTEXT (respond as a realistic layperson navigating these realities):
${formatLegalContextSummary()}`;
}

export function generateExport(req: ExportRequest): ExportResult {
  const personas =
    req.personaIds && req.personaIds.length > 0
      ? getPersonasByIds(req.personaIds)
      : listPersonas();

  if (personas.length === 0) {
    throw new Error('Select at least one digital twin persona to export.');
  }

  const useCase = req.useCase ?? 'intake_roleplay';
  const slug =
    personas.length === 1
      ? personas[0].id
      : `bay-area-pi-cohort-${personas.length}`;

  if (req.format === 'llm_prompt_pack') {
    const pack = {
      schemaVersion: '1.0.0',
      generatedBy: 'BayTwin PI — Bay Area Personal Injury Digital Twin Studio',
      generatedAt: new Date().toISOString(),
      useCase,
      compatibleWith: ['OpenAI Responses / Chat Completions', 'Anthropic Messages API', 'Google Gemini API'],
      personas: personas.map((p) => ({
        id: p.id,
        name: p.name,
        city: p.city,
        neighborhood: p.neighborhood,
        hiringSegment: p.psychometrics.hiringSegment,
        primaryLanguage: p.languageLabel,
        legalFlags: p.crashContext.legalFlags,
        recommendedTemperature: p.psychometrics.hiringSegment === 'skeptical' ? 0.6 : 0.75,
        systemPrompt: buildSystemPromptForPersona(p, useCase),
        sampleOpeningLine: p.sampleQuote,
      })),
    };
    return {
      format: req.format,
      filename: `${slug}-llm-prompt-pack.json`,
      mimeType: 'application/json',
      content: JSON.stringify(pack, null, 2),
      personaCount: personas.length,
    };
  }

  if (req.format === 'voice_agent_config') {
    const configs = personas.map((p) => ({
      agentName: `BayTwin_${p.name.replace(/\s+/g, '_')}_${p.city.replace(/\s+/g, '')}`,
      compatiblePlatforms: ['Vapi', 'Retell AI', 'ElevenLabs Conversational AI'],
      personaMetadata: {
        id: p.id,
        city: p.city,
        neighborhood: p.neighborhood,
        language: p.languageLabel,
        hiringSegment: p.psychometrics.hiringSegment,
        legalFlags: p.crashContext.legalFlags,
      },
      voiceProfile: {
        gender: p.gender.toLowerCase(),
        ageBracket: p.age < 35 ? 'young_adult' : p.age < 55 ? 'middle_aged' : 'senior',
        languageCode: p.primaryLanguage,
        pacing: p.crashContext.accidentStage === 'acute_er_48h' ? 'shaken_slightly_slower' : 'natural_conversational',
        toneGuidance: p.voiceStyle,
        interruptionSensitivity: p.psychometrics.billboardSkepticism >= 80 ? 'high_interrupts_sales_pitches' : 'moderate',
      },
      firstMessage: `Hi, I'm calling from ${p.neighborhood} in ${p.city}. I was injured ${p.crashContext.daysSinceCrash} days ago near ${p.crashContext.corridor.split('(')[0].trim()} and I'm trying to figure out if I should hire a lawyer or handle this myself.`,
      systemPrompt: buildSystemPromptForPersona(p, 'intake_roleplay'),
      evaluationRubric: {
        mustAddressLegalFlags: p.crashContext.legalFlags,
        trustTriggers: p.trustTriggers,
        instantHangupTriggers: p.dealBreakers,
      },
    }));

    return {
      format: req.format,
      filename: `${slug}-voice-ai-agents.json`,
      mimeType: 'application/json',
      content: JSON.stringify({ generatedAt: new Date().toISOString(), agents: configs }, null, 2),
      personaCount: personas.length,
    };
  }

  if (req.format === 'cohort_json') {
    return {
      format: req.format,
      filename: `${slug}-personas.json`,
      mimeType: 'application/json',
      content: JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          count: personas.length,
          personas,
        },
        null,
        2
      ),
      personaCount: personas.length,
    };
  }

  if (req.format === 'cohort_csv') {
    const headers = [
      'id',
      'name',
      'city',
      'neighborhood',
      'zip_code',
      'age',
      'occupation',
      'annual_income',
      'primary_language',
      'english_proficiency',
      'hiring_segment',
      'hiring_intent',
      'billboard_skepticism',
      'fee_concern',
      'courtroom_fear',
      'medical_lien_anxiety',
      'corridor',
      'accident_stage',
      'hospital',
      'health_insurance',
      'auto_insurance',
      'est_medical_bills',
      'adjuster_offer',
      'legal_flags',
    ];
    const rows = personas.map((p) =>
      [
        p.id,
        p.name,
        p.city,
        p.neighborhood,
        p.zipCode,
        p.age,
        p.occupation,
        p.annualIncome,
        p.languageLabel,
        p.englishProficiency,
        p.psychometrics.hiringSegment,
        p.psychometrics.attorneyHiringIntent,
        p.psychometrics.billboardSkepticism,
        p.psychometrics.contingencyFeeConcern,
        p.psychometrics.courtroomFear,
        p.psychometrics.medicalLienAnxiety,
        p.crashContext.corridor,
        p.crashContext.accidentStage,
        p.crashContext.hospitalVisited,
        p.crashContext.healthInsurance,
        p.crashContext.autoInsurance,
        p.crashContext.estimatedMedicalBills,
        p.crashContext.adjusterOfferAmount ?? '',
        p.crashContext.legalFlags.join(' | '),
      ]
        .map(csvEscape)
        .join(',')
    );
    return {
      format: req.format,
      filename: `${slug}-cohort.csv`,
      mimeType: 'text/csv',
      content: [headers.join(','), ...rows].join('\n'),
      personaCount: personas.length,
    };
  }

  // persona_dossier_md
  const mdSections = personas.map(
    (p, idx) => `## ${idx + 1}. ${p.name} — ${p.neighborhood}, ${p.city} (${p.zipCode})

- **Profile**: ${p.age}yo ${p.gender} | ${p.occupation} (\$${p.annualIncome.toLocaleString()}/yr) | ${p.culturalBackground}
- **Language**: ${p.languageLabel} (English: ${p.englishProficiency})
- **Hiring Disposition**: \`${p.psychometrics.hiringSegment}\` (Intent: ${p.psychometrics.attorneyHiringIntent}/100 | Billboard Skepticism: ${p.psychometrics.billboardSkepticism}/100 | Fee Concern: ${p.psychometrics.contingencyFeeConcern}/100)
- **Crash & Care**: ${p.crashContext.corridor} (${p.crashContext.daysSinceCrash} days ago) → ${p.crashContext.hospitalVisited} | Bills: \$${p.crashContext.estimatedMedicalBills.toLocaleString()} | ${p.crashContext.healthInsurance} / ${p.crashContext.autoInsurance}
- **2026 CA Legal Flags**: ${p.crashContext.legalFlags.map((f) => `\`${f}\``).join(', ')}
- **Research Channels**: ${p.researchChannels.join(', ')}

> "${p.sampleQuote}"

**Backstory**: ${p.backstory}

**What Earns Trust**:
${p.trustTriggers.map((t) => `- ${t}`).join('\n')}

**Instant Deal-Breakers**:
${p.dealBreakers.map((d) => `- ${d}`).join('\n')}
`
  );

  const md = `# Bay Area Personal Injury Digital Twin Dossier (${personas.length} Personas)

_Generated by BayTwin PI — Oakland, San Jose & San Francisco Car-Accident Audience Simulator_

---

${mdSections.join('\n---\n\n')}`;

  return {
    format: req.format,
    filename: `${slug}-dossier.md`,
    mimeType: 'text/markdown',
    content: md,
    personaCount: personas.length,
  };
}
