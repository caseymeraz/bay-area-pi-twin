import type { PersonaProfile } from '../../../shared/types';

interface PersonaCardProps {
  persona: PersonaProfile;
  onInspect: (persona: PersonaProfile) => void;
}

function cityTagClass(city: PersonaProfile['city']): string {
  if (city === 'Oakland') return 'tag-oakland';
  if (city === 'San Jose') return 'tag-sanjose';
  return 'tag-sf';
}

function segmentBadge(seg: PersonaProfile['psychometrics']['hiringSegment']): {
  label: string;
  cls: string;
} {
  if (seg === 'ready_to_hire') return { label: 'Ready to Hire', cls: 'tag-ready' };
  if (seg === 'fence_sitter') return { label: 'Fence-Sitter', cls: 'tag-fence' };
  return { label: 'Skeptical', cls: 'tag-skeptical' };
}

function initials(name: string): string {
  const parts = name.replace(/^Dr\.\s+/i, '').split(/\s+/);
  return (parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '');
}

export function PersonaCard({ persona, onInspect }: PersonaCardProps) {
  const seg = segmentBadge(persona.psychometrics.hiringSegment);
  const c = persona.crashContext;
  const p = persona.psychometrics;

  return (
    <article
      className="persona-card"
      onClick={() => onInspect(persona)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onInspect(persona);
        }
      }}
    >
      <div className="persona-card-top">
        <div className="persona-avatar" aria-hidden="true">
          {initials(persona.name)}
        </div>
        <div className="persona-identity">
          <div className="persona-name">{persona.name}</div>
          <div className="persona-sub">
            {persona.age} · {persona.occupation}
          </div>
        </div>
        <span className={`tag ${seg.cls}`}>{seg.label}</span>
      </div>

      <div className="tag-row">
        <span className={`tag ${cityTagClass(persona.city)}`}>
          {persona.city} · {persona.neighborhood}
        </span>
        <span className="tag">{persona.languageLabel.split(' ')[0]}</span>
        <span className="tag">{c.healthInsurance}</span>
      </div>

      <p className="persona-quote">“{persona.sampleQuote}”</p>

      <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
        <strong>Crash:</strong> {c.corridor.split('(')[0].trim()} · {c.daysSinceCrash}d ago
      </div>

      <div className="tag-row">
        {c.legalFlags.slice(0, 2).map((flag) => (
          <span key={flag} className="tag tag-legal">
            {flag.length > 34 ? `${flag.slice(0, 34)}…` : flag}
          </span>
        ))}
      </div>

      <div className="persona-stats-row">
        <div>
          <div className="mini-stat-label">Hire Intent</div>
          <div className="mini-stat-val">{p.attorneyHiringIntent}/100</div>
        </div>
        <div>
          <div className="mini-stat-label">Ad Skepticism</div>
          <div className="mini-stat-val">{p.billboardSkepticism}/100</div>
        </div>
        <div>
          <div className="mini-stat-label">Est. Bills</div>
          <div className="mini-stat-val">${Math.round(c.estimatedMedicalBills / 1000)}k</div>
        </div>
      </div>
    </article>
  );
}
