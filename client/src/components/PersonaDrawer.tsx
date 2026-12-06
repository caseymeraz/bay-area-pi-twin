import { Download, MessageSquareText, Trash2, X } from 'lucide-react';
import type { PersonaProfile } from '../../../shared/types';

interface PersonaDrawerProps {
  persona: PersonaProfile | null;
  onClose: () => void;
  onStartRoleplay: (persona: PersonaProfile) => void;
  onExportPersona: (persona: PersonaProfile) => void;
  onDeletePersona?: (id: string) => void;
}

const STAGE_LABELS: Record<PersonaProfile['crashContext']['accidentStage'], string> = {
  acute_er_48h: '0–48h Acute / ER Shock',
  adjuster_lowball_2w: 'Week 1–2 Adjuster Lowball Window',
  medical_lien_squeeze_6w: 'Week 3–8 Escalating Pain & Lien Squeeze',
  complex_liability_3m: 'Month 2–4 Complex Liability / Multi-Policy',
};

export function PersonaDrawer({
  persona,
  onClose,
  onStartRoleplay,
  onExportPersona,
  onDeletePersona,
}: PersonaDrawerProps) {
  if (!persona) return null;

  const c = persona.crashContext;
  const p = persona.psychometrics;

  const meters: { label: string; value: number; tone?: string }[] = [
    { label: 'Attorney Hiring Intent', value: p.attorneyHiringIntent, tone: 'success' },
    { label: 'Billboard & Ad Hype Skepticism', value: p.billboardSkepticism, tone: 'terracotta' },
    { label: 'Contingency Fee & Cost Concern', value: p.contingencyFeeConcern, tone: 'ochre' },
    { label: 'Medical / Kaiser Lien Anxiety', value: p.medicalLienAnxiety, tone: 'ochre' },
    { label: 'Courtroom / Litigation Fear', value: p.courtroomFear },
    { label: 'Family Privacy / Immigration Sensitivity', value: p.privacyOrImmigrationConcern },
  ];

  return (
    <div className="overlay-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${persona.name} dossier`}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div>
            <div className="page-kicker" style={{ marginBottom: '4px' }}>
              {persona.city} · {persona.neighborhood} ({persona.zipCode})
            </div>
            <h2>{persona.name}</h2>
            <p style={{ color: 'var(--ink-secondary)', fontSize: '0.84rem', marginTop: '4px' }}>
              {persona.age}yo {persona.gender} · {persona.occupation} (${persona.annualIncome.toLocaleString()}/yr)
            </p>
          </div>
          <button
            id="close-persona-drawer"
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close dossier"
          >
            <X size={18} />
          </button>
        </div>

        <div className="panel-body">
          <blockquote
            style={{
              margin: 0,
              padding: '12px 15px',
              background: 'var(--bg-surface-muted)',
              borderLeft: '3px solid var(--accent-terracotta)',
              borderRadius: '0 6px 6px 0',
              fontFamily: 'var(--font-display)',
              fontStyle: 'italic',
              fontSize: '0.95rem',
            }}
          >
            “{persona.sampleQuote}”
          </blockquote>

          <div>
            <h3 style={{ marginBottom: '6px' }}>Background &amp; Cultural Context</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{persona.backstory}</p>
            <div className="tag-row" style={{ marginTop: '10px' }}>
              <span className="tag">{persona.culturalBackground}</span>
              <span className="tag">
                {persona.languageLabel} (English: {persona.englishProficiency})
              </span>
              <span className="tag">{persona.householdType}</span>
            </div>
          </div>

          <div className="surface-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h3>Crash, Medical &amp; 2026 CA Legal Dossier</h3>
            <div style={{ fontSize: '0.84rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 14px' }}>
              <div>
                <span className="mini-stat-label">Corridor</span>
                <div>{c.corridor}</div>
              </div>
              <div>
                <span className="mini-stat-label">Stage</span>
                <div>{STAGE_LABELS[c.accidentStage]}</div>
              </div>
              <div>
                <span className="mini-stat-label">Hospital / ER</span>
                <div>{c.hospitalVisited}</div>
              </div>
              <div>
                <span className="mini-stat-label">Injuries ({c.injurySeverity})</span>
                <div>{c.injuries.join(', ')}</div>
              </div>
              <div>
                <span className="mini-stat-label">Health / Auto Coverage</span>
                <div>
                  {c.healthInsurance} · {c.autoInsurance}
                </div>
              </div>
              <div>
                <span className="mini-stat-label">Financial Exposure</span>
                <div className="mono" style={{ fontSize: '0.8rem' }}>
                  Bills ${c.estimatedMedicalBills.toLocaleString()} · Lost ${c.lostWagesToDate.toLocaleString()}
                  {c.adjusterOfferAmount ? ` · Offer $${c.adjusterOfferAmount.toLocaleString()}` : ''}
                </div>
              </div>
            </div>
            <div className="tag-row" style={{ marginTop: '4px' }}>
              {c.legalFlags.map((flag) => (
                <span key={flag} className="tag tag-legal">
                  {flag}
                </span>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3>Psychometric Hiring Profile</h3>
            {meters.map((m) => (
              <div key={m.label} className="meter-row">
                <div className="meter-header">
                  <span>{m.label}</span>
                  <span className="mono">{m.value}/100</span>
                </div>
                <div className="meter-track">
                  <div className={`meter-fill ${m.tone ?? ''}`} style={{ width: `${m.value}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="grid-2">
            <div className="surface-subtle">
              <h3 style={{ fontSize: '0.92rem', color: 'var(--status-success)', marginBottom: '8px' }}>
                What Earns Trust
              </h3>
              <ul style={{ margin: 0, paddingLeft: '17px', fontSize: '0.82rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {persona.trustTriggers.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>

            <div className="surface-subtle">
              <h3 style={{ fontSize: '0.92rem', color: 'var(--status-danger)', marginBottom: '8px' }}>
                Instant Deal-Breakers
              </h3>
              <ul style={{ margin: 0, paddingLeft: '17px', fontSize: '0.82rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {persona.dealBreakers.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <h3 style={{ fontSize: '0.92rem', marginBottom: '6px' }}>Where They Vet Attorneys</h3>
            <div className="tag-row">
              {persona.researchChannels.map((ch) => (
                <span key={ch} className="tag">
                  {ch}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="panel-footer" style={{ justifyContent: 'space-between' }}>
          <div>
            {!persona.isFlagship && onDeletePersona && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--status-danger)' }}
                onClick={() => onDeletePersona(persona.id)}
              >
                <Trash2 size={15} />
                Remove Twin
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              id="drawer-export-persona"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onExportPersona(persona)}
            >
              <Download size={15} />
              Export Prompt
            </button>
            <button
              id="drawer-start-roleplay"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onStartRoleplay(persona)}
            >
              <MessageSquareText size={15} />
              Start Intake Roleplay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
