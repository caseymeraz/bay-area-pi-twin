import { useEffect, useMemo, useState } from 'react';
import { Download, Play, Plus, Trash2 } from 'lucide-react';
import type {
  PersonaProfile,
  SurveyQuestion,
  SurveyQuestionType,
  SurveyRun,
  SurveyTemplate,
  TwinSurveyResponse,
} from '../../../shared/types';
import { downloadSurveyCsv, fetchSurveyRuns, streamSurveyRun } from '../api/client';

interface SurveyStudioPageProps {
  personas: PersonaProfile[];
  templates: SurveyTemplate[];
}

type SliceBy = 'overall' | 'city' | 'hiringSegment' | 'language' | 'healthInsurance';

export function SurveyStudioPage({ personas, templates }: SurveyStudioPageProps) {
  const [title, setTitle] = useState(templates[0]?.title ?? 'Bay Area PI Research Survey');
  const [description, setDescription] = useState(templates[0]?.description ?? '');
  const [questions, setQuestions] = useState<SurveyQuestion[]>(templates[0]?.questions ?? []);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => personas.map((p) => p.id));

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [activeRun, setActiveRun] = useState<SurveyRun | null>(null);
  const [history, setHistory] = useState<SurveyRun[]>([]);
  const [sliceBy, setSliceBy] = useState<SliceBy>('city');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (templates.length > 0 && questions.length === 0) {
      applyTemplate(templates[0]);
    }
  }, [templates]);

  useEffect(() => {
    if (selectedIds.length === 0 && personas.length > 0) {
      setSelectedIds(personas.map((p) => p.id));
    }
  }, [personas, selectedIds.length]);

  useEffect(() => {
    fetchSurveyRuns()
      .then((res) => {
        setHistory(res.runs);
        if (res.runs.length > 0 && !activeRun) {
          setActiveRun(res.runs[0]);
        }
      })
      .catch(() => {});
  }, []);

  const applyTemplate = (tpl: SurveyTemplate) => {
    setTitle(tpl.title);
    setDescription(tpl.description);
    setQuestions(tpl.questions.map((q) => ({ ...q, options: q.options ? [...q.options] : undefined })));
  };

  const addQuestion = () => {
    const id = `q${questions.length + 1}-${Date.now().toString().slice(-3)}`;
    setQuestions((prev) => [
      ...prev,
      {
        id,
        prompt: 'How strongly would seeing a local Bay Area office address increase your comfort calling?',
        type: 'likert_5',
        scaleLabels: ['1 — Not at all', '5 — Strongly increases comfort'],
      },
    ]);
  };

  const updateQuestion = (idx: number, patch: Partial<SurveyQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRunSurvey = async () => {
    if (selectedIds.length === 0 || questions.length === 0) {
      setError('Select at least one persona and one survey question.');
      return;
    }
    setError(null);
    setRunning(true);
    setProgress({ done: 0, total: selectedIds.length });
    try {
      const completed = await streamSurveyRun(
        {
          title,
          description,
          questions,
          personaIds: selectedIds,
        },
        (ev) => setProgress({ done: ev.index, total: ev.total })
      );
      setActiveRun(completed);
      setHistory((prev) => [completed, ...prev.filter((r) => r.id !== completed.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Survey run failed');
    } finally {
      setRunning(false);
    }
  };

  const slices = useMemo(() => {
    if (!activeRun) return [];
    const groups = new Map<string, TwinSurveyResponse[]>();
    if (sliceBy === 'overall') {
      groups.set('All Respondents', activeRun.responses);
    } else {
      for (const r of activeRun.responses) {
        const key =
          sliceBy === 'city'
            ? r.city
            : sliceBy === 'hiringSegment'
              ? r.hiringSegment === 'ready_to_hire'
                ? 'Ready to Hire'
                : r.hiringSegment === 'fence_sitter'
                  ? 'Fence-Sitter'
                  : 'Skeptical'
              : sliceBy === 'language'
                ? r.languageLabel.split(' ')[0]
                : r.healthInsurance;
        const arr = groups.get(key) ?? [];
        arr.push(r);
        groups.set(key, arr);
      }
    }
    return Array.from(groups.entries()).map(([label, respondents]) => ({ label, respondents }));
  }, [activeRun, sliceBy]);

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-copy">
          <div className="page-kicker">Calibrated Quantitative &amp; Qualitative Research</div>
          <h1>Synthetic Survey &amp; Cross-Tab Studio</h1>
          <p className="page-subtitle">
            Run multi-question surveys and A/B proposition tests across Oakland, San Jose, and San Francisco twins with
            instant demographic cross-tabs and Excel/SPSS-ready CSV export.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            id="run-survey-btn"
            type="button"
            className="btn btn-primary"
            onClick={handleRunSurvey}
            disabled={running}
          >
            <Play size={15} />
            {running
              ? `Surveying ${progress.done}/${progress.total}...`
              : `Run Survey (${selectedIds.length} Twins)`}
          </button>
        </div>
      </header>

      {/* Template Loader */}
      <section className="surface-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <strong style={{ fontSize: '0.84rem' }}>Ready-to-Run Bay Area PI Research Templates:</strong>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              id={`survey-tpl-${tpl.id}`}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => applyTemplate(tpl)}
            >
              {tpl.title}
            </button>
          ))}
        </div>
      </section>

      {/* Survey Builder */}
      <section className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="grid-2">
          <div className="field-group">
            <label htmlFor="sv-title" className="field-label">
              Survey Title
            </label>
            <input
              id="sv-title"
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label className="field-label">
              Cohort Size ({selectedIds.length} of {personas.length} twins selected)
            </label>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIds(personas.map((p) => p.id))}
              >
                All Twins ({personas.length})
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIds(personas.filter((p) => p.city === 'Oakland').map((p) => p.id))}
              >
                Oakland
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIds(personas.filter((p) => p.city === 'San Jose').map((p) => p.id))}
              >
                San Jose
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIds(personas.filter((p) => p.city === 'San Francisco').map((p) => p.id))}
              >
                San Francisco
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIds(personas.filter((p) => p.primaryLanguage !== 'en').map((p) => p.id))}
              >
                Multilingual Only
              </button>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3>Questionnaire ({questions.length} items)</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={addQuestion}>
              <Plus size={14} />
              Add Question
            </button>
          </div>

          {questions.map((q, idx) => (
            <div key={q.id} className="surface-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="mono tag">Q{idx + 1}</span>
                <input
                  type="text"
                  className="input"
                  style={{ flex: 1 }}
                  value={q.prompt}
                  onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                  aria-label={`Question ${idx + 1} prompt`}
                />
                <select
                  className="select"
                  style={{ width: 'auto' }}
                  value={q.type}
                  onChange={(e) => {
                    const nextType = e.target.value as SurveyQuestionType;
                    updateQuestion(idx, {
                      type: nextType,
                      options:
                        nextType === 'single_choice'
                          ? q.options?.length
                            ? q.options
                            : ['Option 1', 'Option 2', 'Option 3']
                          : nextType === 'ab_choice'
                            ? ['Option A: ...', 'Option B: ...']
                            : undefined,
                    });
                  }}
                >
                  <option value="single_choice">Single Choice</option>
                  <option value="likert_5">1–5 Likert Scale</option>
                  <option value="ab_choice">A/B Proposition Choice</option>
                  <option value="open_ended">Open-Ended Verbatim</option>
                </select>
                {questions.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => removeQuestion(idx)}
                    aria-label="Delete question"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              {(q.type === 'single_choice' || q.type === 'ab_choice') && (
                <textarea
                  className="textarea"
                  style={{ minHeight: '62px', fontSize: '0.82rem' }}
                  value={(q.options ?? []).join('\n')}
                  onChange={(e) =>
                    updateQuestion(idx, {
                      options: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="One choice option per line"
                />
              )}
            </div>
          ))}
        </div>

        {running && (
          <div className="progress-bar-wrap">
            <div
              className="progress-bar-fill"
              style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
            />
          </div>
        )}
        {error && <div className="notice-banner error">{error}</div>}
      </section>

      {/* Cross-Tab Results */}
      {activeRun && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '18px' }} aria-label="Survey cross-tab results">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2>Results: {activeRun.title}</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                n = {activeRun.responses.length} respondents · Engine: <span className="mono">{activeRun.provider}</span>
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <label htmlFor="survey-slicer" style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
                Cross-Tab Slice:
              </label>
              <select
                id="survey-slicer"
                className="select"
                style={{ width: 'auto' }}
                value={sliceBy}
                onChange={(e) => setSliceBy(e.target.value as SliceBy)}
              >
                <option value="overall">Overall Cohort</option>
                <option value="city">By City (Oakland / San Jose / SF)</option>
                <option value="hiringSegment">By Hiring Disposition</option>
                <option value="language">By Home Language</option>
                <option value="healthInsurance">By Health Insurance</option>
              </select>

              {history.length > 1 && (
                <select
                  className="select"
                  style={{ width: 'auto', maxWidth: '210px' }}
                  value={activeRun.id}
                  onChange={(e) => {
                    const found = history.find((r) => r.id === e.target.value);
                    if (found) setActiveRun(found);
                  }}
                >
                  {history.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title.slice(0, 34)} (n={r.responses.length})
                    </option>
                  ))}
                </select>
              )}

              <button
                id="survey-export-csv-link"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => downloadSurveyCsv(activeRun)}
              >
                <Download size={14} />
                Export CSV
              </button>
            </div>
          </div>

          {activeRun.questions.map((q, qIdx) => (
            <article key={q.id} className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <span className="mono tag" style={{ marginBottom: '6px' }}>
                  Q{qIdx + 1} · {q.type.replace(/_/g, ' ')}
                </span>
                <h3>{q.prompt}</h3>
              </div>

              {q.type === 'likert_5' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {slices.map((sl) => {
                    const vals = sl.respondents
                      .map((r) => r.answers.find((a) => a.questionId === q.id)?.likertValue)
                      .filter((v): v is number => typeof v === 'number');
                    const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
                    return (
                      <div key={sl.label} className="meter-row">
                        <div className="meter-header">
                          <span>
                            <strong>{sl.label}</strong>{' '}
                            <span style={{ color: 'var(--ink-muted)' }}>(n={vals.length})</span>
                          </span>
                          <span className="mono" style={{ fontWeight: 600 }}>
                            {mean.toFixed(2)} / 5.00
                          </span>
                        </div>
                        <div className="meter-track" style={{ height: '10px' }}>
                          <div
                            className="meter-fill terracotta"
                            style={{ width: `${(mean / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {q.scaleLabels && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                      <span>{q.scaleLabels[0]}</span>
                      <span>{q.scaleLabels[1]}</span>
                    </div>
                  )}
                </div>
              )}

              {(q.type === 'single_choice' || q.type === 'ab_choice') && (
                <div style={{ overflowX: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Response Option</th>
                        {slices.map((sl) => (
                          <th key={sl.label} className="mono">
                            {sl.label} (n={sl.respondents.length})
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(q.options ?? []).map((opt) => (
                        <tr key={opt}>
                          <td style={{ fontWeight: 500 }}>{opt}</td>
                          {slices.map((sl) => {
                            const count = sl.respondents.filter(
                              (r) => r.answers.find((a) => a.questionId === q.id)?.choiceValue === opt
                            ).length;
                            const pct = sl.respondents.length
                              ? Math.round((count / sl.respondents.length) * 100)
                              : 0;
                            return (
                              <td key={sl.label} className="mono">
                                <strong>{pct}%</strong>{' '}
                                <span style={{ color: 'var(--ink-muted)', fontSize: '0.76rem' }}>
                                  ({count})
                                </span>
                                <div className="meter-track" style={{ marginTop: '4px', height: '5px' }}>
                                  <div className="meter-fill" style={{ width: `${pct}%` }} />
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {q.type === 'open_ended' && (
                <div className="grid-2">
                  {activeRun.responses.map((r) => {
                    const ans = r.answers.find((a) => a.questionId === q.id);
                    return (
                      <div key={r.personaId} className="surface-subtle" style={{ padding: '11px 13px' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>
                          {r.personaName}{' '}
                          <span style={{ color: 'var(--ink-muted)', fontWeight: 400 }}>
                            · {r.city} · {r.languageLabel.split(' ')[0]} · {r.hiringSegment.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                          “{ans?.rationale}”
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
