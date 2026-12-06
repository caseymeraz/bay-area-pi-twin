import type { SurveyRun } from '../types.js';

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
    ...run.questions.flatMap((_q, i) => [`Q${i + 1}_answer`, `Q${i + 1}_rationale`]),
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
