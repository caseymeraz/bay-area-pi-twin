import { useEffect, useRef, useState } from 'react';
import { Award, Eye, EyeOff, MessageSquarePlus, Send } from 'lucide-react';
import type {
  PersonaProfile,
  RoleplayLanguageMode,
  RoleplayMode,
  RoleplaySession,
} from '../../../shared/types';
import {
  createRoleplaySession,
  fetchRoleplaySession,
  fetchRoleplaySessions,
  postRoleplayMessage,
  requestRoleplayScorecard,
} from '../api/client';

interface RoleplayStudioPageProps {
  personas: PersonaProfile[];
  initialPersonaId?: string | null;
  onClearInitialPersona?: () => void;
}

const SAMPLE_PROMPTS = [
  {
    label: 'Empathetic + Fee & Lien Clarity',
    text: 'I am really sorry about what happened in your crash—take your time, there is zero pressure to sign anything today. To be completely transparent, our pre-litigation contingency fee is 33.3% with $0 upfront, we take 0% on your car property damage, and we negotiate Kaiser/Medi-Cal/hospital liens so you understand your real net recovery.',
  },
  {
    label: '2026 CA Legal Depth (SB 371 / Prop 213 / 911.2 / 351.2)',
    text: 'Before you give the adjuster any recorded statement or accept a lowball check, let’s protect your timeline and coverage—whether that means checking 2026 SB 371 rideshare policy stacking, honoring CA Evidence Code 351.2 family privacy, addressing Prop 213 honestly, or filing a 6-month Gov. Code 911.2 transit claim and preserving camera footage.',
  },
  {
    label: 'Test Pushy Billboard Pitch (Watch Trust Drop)',
    text: 'Don’t worry about fees or liens right now—we win guaranteed millions! I am sending a DocuSign retainer link right now so you can sign immediately before it’s too late.',
  },
];

export function RoleplayStudioPage({
  personas,
  initialPersonaId,
  onClearInitialPersona,
}: RoleplayStudioPageProps) {
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(
    initialPersonaId || personas[0]?.id || ''
  );
  const [mode, setMode] = useState<RoleplayMode>('intake_screening');
  const [languageMode, setLanguageMode] = useState<RoleplayLanguageMode>('english');
  const [showHiddenCoaching, setShowHiddenCoaching] = useState(true);

  const [session, setSession] = useState<RoleplaySession | null>(null);
  const [sessionsList, setSessionsList] = useState<Omit<RoleplaySession, 'messages'>[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activePersona = personas.find((p) => p.id === (session?.personaId ?? selectedPersonaId));

  useEffect(() => {
    fetchRoleplaySessions()
      .then((res) => setSessionsList(res.sessions))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialPersonaId) {
      setSelectedPersonaId(initialPersonaId);
      const p = personas.find((x) => x.id === initialPersonaId);
      const langMode: RoleplayLanguageMode =
        p && p.primaryLanguage !== 'en' ? 'native_with_translation' : 'english';
      setLanguageMode(langMode);
      handleStartNew(initialPersonaId, 'intake_screening', langMode);
      onClearInitialPersona?.();
    }
  }, [initialPersonaId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages.length]);

  const handleStartNew = async (
    pid = selectedPersonaId,
    m = mode,
    lm = languageMode
  ) => {
    if (!pid) return;
    setError(null);
    setLoading(true);
    try {
      const res = await createRoleplaySession({ personaId: pid, mode: m, languageMode: lm });
      setSession(res.session);
      setSessionsList((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start session');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSession = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetchRoleplaySession(id);
      setSession(res.session);
      setSelectedPersonaId(res.session.personaId);
      setMode(res.session.mode);
      setLanguageMode(res.session.languageMode);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (textToSend?: string) => {
    const content = (textToSend ?? draft).trim();
    if (!content || !session) return;
    setError(null);
    setLoading(true);
    if (!textToSend) setDraft('');
    try {
      const res = await postRoleplayMessage(session.id, content);
      setSession(res.session);
      setSessionsList((prev) =>
        prev.map((s) => (s.id === res.session.id ? { ...s, currentTrustScore: res.session.currentTrustScore } : s))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message send failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateScorecard = async () => {
    if (!session) return;
    setScoring(true);
    setError(null);
    try {
      const res = await requestRoleplayScorecard(session.id);
      setSession(res.session);
      setSessionsList((prev) =>
        prev.map((s) =>
          s.id === res.session.id ? { ...s, status: 'completed', scorecard: res.session.scorecard } : s
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not score session');
    } finally {
      setScoring(false);
    }
  };

  const selectedConfigPersona = personas.find((p) => p.id === selectedPersonaId);

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-copy">
          <div className="page-kicker">1-on-1 Live Simulation &amp; Intake Coaching</div>
          <h1>Intake Roleplay &amp; Discovery Interviews</h1>
          <p className="page-subtitle">
            Practice live Bay Area personal injury intake screening or qualitative research interviews. Track real-time
            trust shifts, bilingual comfort, hidden objections, and automated coaching scorecards.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            id="toggle-hidden-coaching"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowHiddenCoaching((v) => !v)}
          >
            {showHiddenCoaching ? <EyeOff size={15} /> : <Eye size={15} />}
            {showHiddenCoaching ? 'Hide Coaching Overlay' : 'Show Hidden Concerns'}
          </button>
        </div>
      </header>

      {/* Session Launcher Bar */}
      <section className="filter-bar" aria-label="Configure roleplay session">
        <select
          id="roleplay-persona-select"
          className="select"
          style={{ flex: '1 1 250px' }}
          value={selectedPersonaId}
          onChange={(e) => setSelectedPersonaId(e.target.value)}
          aria-label="Choose Bay Area digital twin"
        >
          {personas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — {p.city} ({p.languageLabel.split(' ')[0]} · {p.psychometrics.hiringSegment.replace(/_/g, ' ')})
            </option>
          ))}
        </select>

        <select
          id="roleplay-mode-select"
          className="select"
          value={mode}
          onChange={(e) => setMode(e.target.value as RoleplayMode)}
          aria-label="Roleplay scenario mode"
        >
          <option value="intake_screening">Intake Screening Roleplay</option>
          <option value="discovery_interview">Qualitative Discovery Interview</option>
        </select>

        <select
          id="roleplay-lang-select"
          className="select"
          value={languageMode}
          onChange={(e) => setLanguageMode(e.target.value as RoleplayLanguageMode)}
          aria-label="Conversation language mode"
        >
          <option value="english">English Conversation</option>
          <option value="native_with_translation">
            Native Language + English Translation
            {selectedConfigPersona?.primaryLanguage === 'en' ? ' (Twin is English)' : ''}
          </option>
        </select>

        <button
          id="start-roleplay-btn"
          type="button"
          className="btn btn-primary"
          onClick={() => handleStartNew()}
          disabled={loading || !selectedPersonaId}
        >
          <MessageSquarePlus size={15} />
          Start New Session
        </button>
      </section>

      {error && <div className="notice-banner error">{error}</div>}

      <div className="split-roleplay">
        {/* Left: Live Chat Transcript */}
        <section className="chat-shell" aria-label="Live conversation transcript">
          {!session ? (
            <div style={{ margin: 'auto', textAlign: 'center', padding: '32px', maxWidth: '460px' }}>
              <h2>Choose a Bay Area Twin to Begin</h2>
              <p style={{ color: 'var(--ink-secondary)', marginTop: '8px', marginBottom: '18px' }}>
                Select an Oakland, San Jose, or San Francisco accident victim above and click{' '}
                <strong>Start New Session</strong> to practice legal intake or qualitative discovery.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleStartNew()}
                disabled={loading || !selectedPersonaId}
              >
                <MessageSquarePlus size={15} />
                Start With {selectedConfigPersona?.name ?? 'First Twin'}
              </button>
            </div>
          ) : (
            <>
              <div className="chat-header">
                <div>
                  <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.04rem' }}>
                    {session.personaName}
                  </strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    {session.personaCity} · {session.personaLanguage} ·{' '}
                    {session.mode === 'intake_screening' ? 'Intake Screening' : 'Discovery Interview'}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ minWidth: '188px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', fontSize: '0.74rem', marginBottom: '4px' }}>
                      <span>Trust &amp; Hire Readiness</span>
                      <strong className="mono">{session.currentTrustScore}/100</strong>
                    </div>
                    <div className="meter-track">
                      <div
                        className={`meter-fill ${
                          session.currentTrustScore >= 72
                            ? 'success'
                            : session.currentTrustScore >= 48
                              ? 'ochre'
                              : 'terracotta'
                        }`}
                        style={{ width: `${session.currentTrustScore}%` }}
                      />
                    </div>
                  </div>
                  <button
                    id="generate-scorecard-btn"
                    type="button"
                    className="btn btn-teal btn-sm"
                    onClick={handleGenerateScorecard}
                    disabled={scoring || session.messages.length < 2}
                  >
                    <Award size={14} />
                    {scoring ? 'Grading...' : 'End & Score Call'}
                  </button>
                </div>
              </div>

              <div className="chat-transcript">
                {session.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div key={msg.id} className={`chat-bubble-wrap ${isUser ? 'is-user' : 'is-twin'}`}>
                      <div className={`chat-bubble ${isUser ? 'is-user' : 'is-twin'}`}>
                        <div>{msg.content}</div>
                        {msg.englishTranslation && (
                          <div className="chat-translation">
                            <strong>English translation:</strong> {msg.englishTranslation}
                          </div>
                        )}
                      </div>

                      {!isUser && showHiddenCoaching && msg.internalThought && (
                        <div className="chat-thought">
                          <strong>Internal thought:</strong> {msg.internalThought}
                          {typeof msg.trustDelta === 'number' && msg.trustDelta !== 0 && (
                            <span
                              className="mono"
                              style={{
                                marginLeft: '8px',
                                fontWeight: 700,
                                color: msg.trustDelta > 0 ? 'var(--status-success)' : 'var(--status-danger)',
                              }}
                            >
                              ({msg.trustDelta > 0 ? `+${msg.trustDelta}` : msg.trustDelta} trust)
                            </span>
                          )}
                        </div>
                      )}

                      {!isUser &&
                        showHiddenCoaching &&
                        ((msg.addressedConcerns?.length ?? 0) > 0 || (msg.missedOpportunities?.length ?? 0) > 0) && (
                          <div className="tag-row">
                            {msg.addressedConcerns?.map((c) => (
                              <span key={c} className="tag tag-ready">
                                ✓ {c}
                              </span>
                            ))}
                            {msg.missedOpportunities?.map((m) => (
                              <span key={m} className="tag tag-fence">
                                ! {m}
                              </span>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {/* Quick practice response helpers */}
              <div style={{ padding: '8px 14px', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Quick Test Turns:</span>
                {SAMPLE_PROMPTS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: '0.74rem', padding: '4px 8px' }}
                    onClick={() => setDraft(sp.text)}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>

              <form
                className="chat-composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
              >
                <textarea
                  id="roleplay-input"
                  className="textarea"
                  placeholder={`Reply to ${session.personaName} as an intake specialist or researcher...`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                />
                <button
                  id="roleplay-send-btn"
                  type="submit"
                  className="btn btn-primary"
                  disabled={loading || !draft.trim()}
                >
                  <Send size={15} />
                  {loading ? 'Thinking...' : 'Send'}
                </button>
              </form>
            </>
          )}
        </section>

        {/* Right: Coaching Dossier, Scorecard & Session History */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {session?.scorecard && (
            <section className="surface-card" aria-label="Intake coaching scorecard" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>Coaching Scorecard</h2>
                <span className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent-terracotta)' }}>
                  {session.scorecard.overallScore}/100
                </span>
              </div>
              <div className={`tag ${session.scorecard.overallScore >= 70 ? 'tag-ready' : 'tag-fence'}`} style={{ alignSelf: 'flex-start' }}>
                Predicted Outcome: {session.scorecard.outcome}
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                {session.scorecard.summary}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[
                  ['Empathy & De-escalation', session.scorecard.rubrics.empathyAndDeescalation],
                  ['Fee & Process Transparency', session.scorecard.rubrics.feeAndProcessTransparency],
                  ['2026 CA Legal Accuracy', session.scorecard.rubrics.caLegalAccuracy],
                  ['Objection Resolution', session.scorecard.rubrics.objectionResolution],
                  ['Conversion Readiness', session.scorecard.rubrics.conversionReadiness],
                ].map(([label, score]) => (
                  <div key={String(label)} className="meter-row">
                    <div className="meter-header">
                      <span>{label}</span>
                      <span className="mono">{score}/100</span>
                    </div>
                    <div className="meter-track">
                      <div className="meter-fill" style={{ width: `${score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="surface-subtle" style={{ fontSize: '0.8rem' }}>
                <strong style={{ color: 'var(--status-success)' }}>What Worked:</strong>
                <ul style={{ margin: '4px 0 8px', paddingLeft: '16px' }}>
                  {session.scorecard.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
                <strong style={{ color: 'var(--accent-terracotta)' }}>Coach Improvements:</strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: '16px' }}>
                  {session.scorecard.improvements.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {activePersona && showHiddenCoaching && (
            <section className="surface-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3>Twin Cheat-Sheet (Hidden Concerns)</h3>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                <strong>{activePersona.name}</strong> · {activePersona.neighborhood}, {activePersona.city}
                <br />
                Bills: <span className="mono">${activePersona.crashContext.estimatedMedicalBills.toLocaleString()}</span> ·{' '}
                {activePersona.crashContext.healthInsurance} / {activePersona.crashContext.autoInsurance}
                {activePersona.crashContext.adjusterOfferAmount
                  ? ` · Offer $${activePersona.crashContext.adjusterOfferAmount.toLocaleString()}`
                  : ''}
              </div>
              <div className="tag-row">
                {activePersona.crashContext.legalFlags.map((flag) => (
                  <span key={flag} className="tag tag-legal">
                    {flag}
                  </span>
                ))}
              </div>
              <div style={{ fontSize: '0.79rem' }}>
                <strong style={{ color: 'var(--status-success)' }}>Trust Triggers:</strong>
                <ul style={{ margin: '4px 0 8px', paddingLeft: '16px', color: 'var(--ink-secondary)' }}>
                  {activePersona.trustTriggers.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <strong style={{ color: 'var(--status-danger)' }}>Avoid Saying:</strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: '16px', color: 'var(--ink-secondary)' }}>
                  {activePersona.dealBreakers.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {sessionsList.length > 0 && (
            <section className="surface-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h3>Recent Roleplay Sessions</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
                {sessionsList.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`city-prior-card ${session?.id === s.id ? 'is-selected' : ''}`}
                    style={{ padding: '9px 11px' }}
                    onClick={() => handleLoadSession(s.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 600 }}>
                      <span>{s.personaName}</span>
                      <span className="mono">{s.currentTrustScore}/100</span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      {s.personaCity} · {s.mode === 'intake_screening' ? 'Intake' : 'Interview'} ·{' '}
                      {s.scorecard ? s.scorecard.outcome : 'In Progress'}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
