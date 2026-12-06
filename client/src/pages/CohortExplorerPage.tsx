import { useMemo, useState } from 'react';
import { Scale, Sparkles } from 'lucide-react';
import type {
  CityPrior,
  GenerateCohortRequest,
  LegalContextRule,
  PersonaProfile,
} from '../../../shared/types';
import { BayAreaAtlas } from '../components/BayAreaAtlas';
import { GenerateCohortModal } from '../components/GenerateCohortModal';
import { PersonaCard } from '../components/PersonaCard';
import { PersonaDrawer } from '../components/PersonaDrawer';

interface CohortExplorerPageProps {
  personas: PersonaProfile[];
  priors: CityPrior[];
  legalRules: LegalContextRule[];
  onGenerateCohort: (req: GenerateCohortRequest) => Promise<void>;
  onDeletePersona: (id: string) => Promise<void>;
  onStartRoleplay: (persona: PersonaProfile) => void;
  onExportPersona: (persona: PersonaProfile) => void;
}

export function CohortExplorerPage({
  personas,
  priors,
  legalRules,
  onGenerateCohort,
  onDeletePersona,
  onStartRoleplay,
  onExportPersona,
}: CohortExplorerPageProps) {
  const [city, setCity] = useState('all');
  const [segment, setSegment] = useState('all');
  const [language, setLanguage] = useState('all');
  const [stage, setStage] = useState('all');
  const [healthIns, setHealthIns] = useState('all');
  const [search, setSearch] = useState('');
  const [activePersona, setActivePersona] = useState<PersonaProfile | null>(null);
  const [showGenerate, setShowGenerate] = useState(false);
  const [showLegalBrief, setShowLegalBrief] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return personas.filter((p) => {
      if (city !== 'all' && p.city !== city) return false;
      if (segment !== 'all' && p.psychometrics.hiringSegment !== segment) return false;
      if (language !== 'all' && p.primaryLanguage !== language) return false;
      if (stage !== 'all' && p.crashContext.accidentStage !== stage) return false;
      if (healthIns !== 'all' && p.crashContext.healthInsurance !== healthIns) return false;
      if (q) {
        const hay = `${p.name} ${p.neighborhood} ${p.occupation} ${p.crashContext.corridor} ${p.crashContext.hospitalVisited} ${p.crashContext.legalFlags.join(' ')} ${p.backstory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [personas, city, segment, language, stage, healthIns, search]);

  const metrics = useMemo(() => {
    const total = filtered.length || 1;
    const avgIntent = Math.round(
      filtered.reduce((s, p) => s + p.psychometrics.attorneyHiringIntent, 0) / total
    );
    const avgSkepticism = Math.round(
      filtered.reduce((s, p) => s + p.psychometrics.billboardSkepticism, 0) / total
    );
    const nonEnglishCount = filtered.filter((p) => p.primaryLanguage !== 'en').length;
    const avgBills = Math.round(
      filtered.reduce((s, p) => s + p.crashContext.estimatedMedicalBills, 0) / total
    );
    return { avgIntent, avgSkepticism, nonEnglishCount, avgBills };
  }, [filtered]);

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-copy">
          <div className="page-kicker">Oakland · San Jose · San Francisco</div>
          <h1>Bay Area Personal Injury Cohort Atlas</h1>
          <p className="page-subtitle">
            Calibrated synthetic population of Bay Area car-accident injury victims navigating emergency trauma bills,
            2026 California auto coverage rules, and personal injury attorney selection.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            id="toggle-legal-brief"
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowLegalBrief((v) => !v)}
          >
            <Scale size={16} />
            {showLegalBrief ? 'Hide 2026 CA Legal Rules' : '2026 CA Legal Grounding'}
          </button>
          <button
            id="open-generate-cohort"
            type="button"
            className="btn btn-primary"
            onClick={() => setShowGenerate(true)}
          >
            <Sparkles size={16} />
            Generate Calibrated Twins
          </button>
        </div>
      </header>

      {showLegalBrief && (
        <section className="surface-card" aria-label="2026 California Personal Injury Legal Rules">
          <div style={{ marginBottom: '12px' }}>
            <h2>2026 California Auto &amp; Personal Injury Legal Priors</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '3px' }}>
              Injected dynamically into live LLM prompts and the offline psychometric engine so every digital twin responds accurately to real Bay Area stakes.
            </p>
          </div>
          <div className="grid-3">
            {legalRules.map((rule) => (
              <div key={rule.id} className="surface-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span className="tag tag-legal" style={{ alignSelf: 'flex-start' }}>
                  {rule.code}
                </span>
                <strong style={{ fontSize: '0.88rem' }}>{rule.title}</strong>
                <p style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)' }}>{rule.summary}</p>
                <p style={{ fontSize: '0.77rem', color: 'var(--accent-teal)' }}>
                  <strong>Victim pressure:</strong> {rule.victimImpact}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <BayAreaAtlas
        priors={priors}
        personas={personas}
        selectedCity={city}
        onSelectCity={setCity}
      />

      <section className="metric-strip" aria-label="Filtered cohort summary">
        <div className="metric-tile">
          <span className="metric-label">Visible Digital Twins</span>
          <span className="metric-value">{filtered.length}</span>
          <span className="metric-sub">of {personas.length} total in SQLite studio</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Mean Hiring Intent</span>
          <span className="metric-value">{filtered.length ? `${metrics.avgIntent}/100` : '—'}</span>
          <span className="metric-sub">Blends ready, fence-sitter &amp; skeptical</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Billboard Skepticism</span>
          <span className="metric-value">{filtered.length ? `${metrics.avgSkepticism}/100` : '—'}</span>
          <span className="metric-sub">Bay Area resistance to hype ads</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Multilingual Share</span>
          <span className="metric-value">
            {filtered.length ? `${Math.round((metrics.nonEnglishCount / filtered.length) * 100)}%` : '—'}
          </span>
          <span className="metric-sub">{metrics.nonEnglishCount} Spanish / Asian / Tagalog twins</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Avg. Medical Exposure</span>
          <span className="metric-value">
            {filtered.length ? `$${Math.round(metrics.avgBills / 1000)}k` : '—'}
          </span>
          <span className="metric-sub">ER, trauma &amp; follow-up bills to date</span>
        </div>
      </section>

      <section className="filter-bar" aria-label="Filter digital twins">
        <input
          id="filter-search"
          type="search"
          className="input"
          placeholder="Search name, neighborhood, I-880, Kaiser, SB 371, Prop 213, Waymo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          id="filter-city"
          className="select"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="Filter by city"
        >
          <option value="all">All Cities</option>
          <option value="Oakland">Oakland</option>
          <option value="San Jose">San Jose</option>
          <option value="San Francisco">San Francisco</option>
        </select>
        <select
          id="filter-segment"
          className="select"
          value={segment}
          onChange={(e) => setSegment(e.target.value)}
          aria-label="Filter by hiring segment"
        >
          <option value="all">All Dispositions</option>
          <option value="ready_to_hire">Ready to Hire</option>
          <option value="fence_sitter">Anxious Fence-Sitter</option>
          <option value="skeptical">Skeptical / Resistant</option>
        </select>
        <select
          id="filter-language"
          className="select"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Filter by home language"
        >
          <option value="all">All Languages</option>
          <option value="en">English</option>
          <option value="es">Spanish (Español)</option>
          <option value="yue">Cantonese (廣東話)</option>
          <option value="zh">Mandarin (普通话)</option>
          <option value="vi">Vietnamese (Tiếng Việt)</option>
          <option value="tl">Tagalog</option>
        </select>
        <select
          id="filter-stage"
          className="select"
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          aria-label="Filter by post-accident stage"
        >
          <option value="all">All Crash Stages</option>
          <option value="acute_er_48h">0–48h ER Shock</option>
          <option value="adjuster_lowball_2w">1–2w Adjuster Lowball</option>
          <option value="medical_lien_squeeze_6w">3–8w Lien Squeeze</option>
          <option value="complex_liability_3m">2–4m Complex / SB 371</option>
        </select>
        <select
          id="filter-health"
          className="select"
          value={healthIns}
          onChange={(e) => setHealthIns(e.target.value)}
          aria-label="Filter by health insurance"
        >
          <option value="all">All Health Plans</option>
          <option value="Kaiser HMO">Kaiser HMO</option>
          <option value="Employer PPO">Employer PPO</option>
          <option value="Medi-Cal">Medi-Cal</option>
          <option value="Uninsured">Uninsured (LOP)</option>
        </select>
      </section>

      {filtered.length === 0 ? (
        <div className="surface-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <h3>No digital twins match those exact filters</h3>
          <p style={{ color: 'var(--ink-secondary)', marginTop: '6px', marginBottom: '14px' }}>
            Clear a filter or synthesize a targeted cohort for this segment.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setCity('all');
              setSegment('all');
              setLanguage('all');
              setStage('all');
              setHealthIns('all');
              setSearch('');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="grid-3" aria-label="Digital twin cohort grid">
          {filtered.map((p) => (
            <PersonaCard key={p.id} persona={p} onInspect={setActivePersona} />
          ))}
        </section>
      )}

      <PersonaDrawer
        persona={activePersona}
        onClose={() => setActivePersona(null)}
        onStartRoleplay={(p) => {
          setActivePersona(null);
          onStartRoleplay(p);
        }}
        onExportPersona={(p) => {
          setActivePersona(null);
          onExportPersona(p);
        }}
        onDeletePersona={async (id) => {
          await onDeletePersona(id);
          setActivePersona(null);
        }}
      />

      <GenerateCohortModal
        isOpen={showGenerate}
        onClose={() => setShowGenerate(false)}
        onGenerate={onGenerateCohort}
      />
    </div>
  );
}
