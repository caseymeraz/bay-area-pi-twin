import { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { ExportFormat, ExportResult, PersonaProfile } from '../../../shared/types';
import { generateExportArtifact } from '../api/client';

interface ExportCenterPageProps {
  personas: PersonaProfile[];
  initialPersonaId?: string | null;
  onClearInitialPersona?: () => void;
}

const FORMAT_TABS: { id: ExportFormat; label: string; desc: string }[] = [
  {
    id: 'llm_prompt_pack',
    label: 'LLM System Prompt Pack',
    desc: 'Ready-to-paste system prompts + structured persona context for OpenAI, Anthropic, or Gemini.',
  },
  {
    id: 'voice_agent_config',
    label: 'Voice AI Agent JSON',
    desc: 'Vapi / Retell / ElevenLabs conversational config with voice pacing, first line, and intake rubric.',
  },
  {
    id: 'persona_dossier_md',
    label: 'Markdown Dossier Book',
    desc: 'Readable team handbook summarizing crash context, 2026 CA legal flags, trust triggers, and deal-breakers.',
  },
  {
    id: 'cohort_json',
    label: 'Structured Cohort JSON',
    desc: 'Complete typed persona dataset for custom analytics or automated evaluation pipelines.',
  },
  {
    id: 'cohort_csv',
    label: 'Analytics Table CSV',
    desc: 'Flat spreadsheet matrix of demographics, psychometrics, medical bills, and CA legal flags.',
  },
];

export function ExportCenterPage({
  personas,
  initialPersonaId,
  onClearInitialPersona,
}: ExportCenterPageProps) {
  const [format, setFormat] = useState<ExportFormat>('llm_prompt_pack');
  const [useCase, setUseCase] = useState<'intake_roleplay' | 'ad_focus_group' | 'qualitative_interview'>(
    'intake_roleplay'
  );
  const [scope, setScope] = useState<string>(initialPersonaId ? `single:${initialPersonaId}` : 'all');
  const [artifact, setArtifact] = useState<ExportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialPersonaId) {
      setScope(`single:${initialPersonaId}`);
      onClearInitialPersona?.();
    }
  }, [initialPersonaId]);

  const resolvePersonaIds = (): string[] => {
    if (scope.startsWith('single:')) return [scope.slice(7)];
    if (scope === 'Oakland' || scope === 'San Jose' || scope === 'San Francisco') {
      return personas.filter((p) => p.city === scope).map((p) => p.id);
    }
    if (scope === 'multilingual') return personas.filter((p) => p.primaryLanguage !== 'en').map((p) => p.id);
    if (scope === 'skeptical') return personas.filter((p) => p.psychometrics.hiringSegment === 'skeptical').map((p) => p.id);
    return personas.map((p) => p.id);
  };

  useEffect(() => {
    if (personas.length === 0) return;
    const ids = resolvePersonaIds();
    if (ids.length === 0) return;

    setLoading(true);
    generateExportArtifact({ format, personaIds: ids, useCase })
      .then((res) => setArtifact(res.export))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [format, scope, useCase, personas.length]);

  const handleCopy = async () => {
    if (!artifact) return;
    await navigator.clipboard.writeText(artifact.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!artifact) return;
    const blob = new Blob([artifact.content], { type: artifact.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = artifact.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeMeta = FORMAT_TABS.find((f) => f.id === format);

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-copy">
          <div className="page-kicker">External AI, Voice &amp; Analytics Portability</div>
          <h1>Persona &amp; System Prompt Export Center</h1>
          <p className="page-subtitle">
            Export any individual Bay Area digital twin or calibrated cohort slice as production-ready LLM system
            prompts, Voice AI intake-training agents, CSV spreadsheets, or Markdown research dossiers.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            id="copy-export-btn"
            type="button"
            className="btn btn-secondary"
            onClick={handleCopy}
            disabled={!artifact}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied to Clipboard' : 'Copy Output'}
          </button>
          <button
            id="download-export-btn"
            type="button"
            className="btn btn-primary"
            onClick={handleDownload}
            disabled={!artifact}
          >
            <Download size={15} />
            Download {artifact?.filename ?? 'File'}
          </button>
        </div>
      </header>

      <section className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="grid-2">
          <div className="field-group">
            <label htmlFor="export-scope" className="field-label">
              Target Persona or Cohort Slice
            </label>
            <select
              id="export-scope"
              className="select"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <optgroup label="Cohort Slices">
                <option value="all">Entire Bay Area Cohort ({personas.length} twins)</option>
                <option value="Oakland">Oakland Cohort Only</option>
                <option value="San Jose">San Jose Cohort Only</option>
                <option value="San Francisco">San Francisco Cohort Only</option>
                <option value="multilingual">Multilingual Non-English Cohort</option>
                <option value="skeptical">Skeptical / Attorney-Resistant Cohort</option>
              </optgroup>
              <optgroup label="Single Digital Twin">
                {personas.map((p) => (
                  <option key={p.id} value={`single:${p.id}`}>
                    {p.name} ({p.city} · {p.languageLabel.split(' ')[0]})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="export-usecase" className="field-label">
              Prompt Behavioral Objective
            </label>
            <select
              id="export-usecase"
              className="select"
              value={useCase}
              onChange={(e) =>
                setUseCase(e.target.value as 'intake_roleplay' | 'ad_focus_group' | 'qualitative_interview')
              }
            >
              <option value="intake_roleplay">Legal Intake Phone / Chat Roleplay</option>
              <option value="ad_focus_group">Ad, Billboard &amp; Landing Page Critique</option>
              <option value="qualitative_interview">Qualitative Discovery Interview</option>
            </select>
          </div>
        </div>

        <div className="tab-strip" style={{ flexWrap: 'wrap' }} role="tablist">
          {FORMAT_TABS.map((t) => (
            <button
              key={t.id}
              id={`export-tab-${t.id}`}
              type="button"
              className={`tab-btn ${format === t.id ? 'is-active' : ''}`}
              onClick={() => setFormat(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeMeta && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{activeMeta.desc}</p>
            {artifact && (
              <span className="mono tag">
                {artifact.personaCount} twins · {(artifact.content.length / 1024).toFixed(1)} KB
              </span>
            )}
          </div>
        )}

        <div className="code-viewer" aria-label="Export preview">
          {loading ? 'Generating grounded Bay Area export...' : artifact?.content ?? ''}
        </div>
      </section>
    </div>
  );
}
