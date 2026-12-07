import { useEffect, useState } from 'react';
import { Download, Globe, Loader2, Play, RotateCcw } from 'lucide-react';
import type {
  CrawledPageSignals,
  CreativeAssetType,
  CreativeVariantInput,
  FocusGroupPreset,
  FocusGroupRun,
  PersonaProfile,
  TwinFocusGroupResponse,
} from '../../../shared/types';
import { crawlPageUrl, fetchFocusGroupRuns, streamFocusGroupRun } from '../api/client';
import { BarChart } from '../components/BarChart';

interface FocusGroupLabPageProps {
  personas: PersonaProfile[];
  presets: FocusGroupPreset[];
}

const ASSET_LABELS: Record<CreativeAssetType, string> = {
  google_search_ad: 'Google Search Ad',
  meta_tiktok_ad: 'Meta / TikTok Social Ad',
  highway_billboard: 'Highway Billboard (I-880 / US-101)',
  landing_page: 'Landing Page Hero & Copy',
  intake_sms_script: 'Intake SMS / WhatsApp Follow-Up',
  video_tv_script: 'Video / Local TV Script',
};

function CrawledSignalStrip({
  sourceUrl,
  signals,
}: {
  sourceUrl?: string;
  signals?: CrawledPageSignals;
}) {
  if (!signals) return null;
  const checks: { label: string; ok: boolean }[] = [
    {
      label:
        signals.detectedCities.length > 0
          ? `Local: ${signals.detectedCities.slice(0, 3).join(', ')}`
          : 'Bay Area Local Proof',
      ok: signals.hasLocalBayAreaAddressOrAreaCode,
    },
    {
      label:
        signals.detectedLanguages.length > 0
          ? `Languages: ${signals.detectedLanguages.join(', ')}`
          : 'Multilingual Support',
      ok: signals.hasMultilingualSupport,
    },
    { label: 'Fee Transparency', ok: signals.hasFeeTransparency },
    { label: 'Reviews / Social Proof', ok: signals.hasReviewsOrSocialProof },
    { label: 'Kaiser / Medical Liens', ok: signals.hasMedicalLienInfo },
    { label: '2026 CA / Rideshare Law', ok: signals.hasRideshareOr2026LawInfo },
    {
      label: signals.detectedPhones[0] ? `Phone: ${signals.detectedPhones[0]}` : 'Click-to-Call',
      ok: signals.hasClickToCall,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {sourceUrl && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <a href={sourceUrl} target="_blank" rel="noreferrer" className="url-source-link">
            Crawled: {sourceUrl}
          </a>
          <span className="mono" style={{ fontSize: '0.71rem', color: 'var(--ink-muted)' }}>
            {signals.wordCount.toLocaleString()} page words
          </span>
        </div>
      )}
      <div className="tag-row">
        {checks.map((ch) => (
          <span key={ch.label} className={`tag ${ch.ok ? 'tag-ready' : ''}`} style={{ fontSize: '0.71rem', opacity: ch.ok ? 1 : 0.72 }}>
            {ch.ok ? '✓' : '—'} {ch.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function FocusGroupLabPage({ personas, presets }: FocusGroupLabPageProps) {
  const defaultPreset = presets[0];

  const [title, setTitle] = useState(defaultPreset?.name ?? 'Bay Area PI Creative Test');
  const [assetType, setAssetType] = useState<CreativeAssetType>(defaultPreset?.assetType ?? 'landing_page');
  const [mode, setMode] = useState<'single' | 'ab_test'>(defaultPreset?.mode ?? 'ab_test');
  const [variantA, setVariantA] = useState<CreativeVariantInput>(
    defaultPreset?.variantA ?? {
      label: 'Variant A',
      headline: '',
      body: '',
      cta: 'Call Now',
    }
  );
  const [variantB, setVariantB] = useState<CreativeVariantInput>(
    defaultPreset?.variantB ?? {
      label: 'Variant B',
      headline: '',
      body: '',
      cta: 'Book Free Case Review',
    }
  );

  const [urlInputA, setUrlInputA] = useState('');
  const [urlInputB, setUrlInputB] = useState('');
  const [crawlingA, setCrawlingA] = useState(false);
  const [crawlingB, setCrawlingB] = useState(false);
  const [crawlErrorA, setCrawlErrorA] = useState<string | null>(null);
  const [crawlErrorB, setCrawlErrorB] = useState<string | null>(null);

  const [includeNative, setIncludeNative] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    personas.slice(0, 18).map((p) => p.id)
  );

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [streamedResponses, setStreamedResponses] = useState<TwinFocusGroupResponse[]>([]);
  const [activeRun, setActiveRun] = useState<FocusGroupRun | null>(null);
  const [history, setHistory] = useState<FocusGroupRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [verbatimCityFilter, setVerbatimCityFilter] = useState<string>('all');

  useEffect(() => {
    if (selectedIds.length === 0 && personas.length > 0) {
      setSelectedIds(personas.slice(0, 18).map((p) => p.id));
    }
  }, [personas, selectedIds.length]);

  useEffect(() => {
    if (presets.length > 0 && !variantA.headline) {
      applyPreset(presets[0]);
    }
  }, [presets]);

  useEffect(() => {
    fetchFocusGroupRuns()
      .then((res) => {
        setHistory(res.runs);
        if (res.runs.length > 0 && !activeRun) {
          setActiveRun(res.runs[0]);
        }
      })
      .catch(() => {});
  }, []);

  const applyPreset = (preset: FocusGroupPreset) => {
    setTitle(preset.name);
    setAssetType(preset.assetType);
    setMode(preset.mode);
    setVariantA({ ...preset.variantA, sourceUrl: undefined, crawledSignals: undefined });
    if (preset.variantB) {
      setVariantB({ ...preset.variantB, sourceUrl: undefined, crawledSignals: undefined });
    }
    setUrlInputA('');
    setUrlInputB('');
    setCrawlErrorA(null);
    setCrawlErrorB(null);
  };

  const handleCrawlVariant = async (target: 'A' | 'B') => {
    const rawUrl = target === 'A' ? urlInputA.trim() : urlInputB.trim();
    if (!rawUrl) {
      if (target === 'A') setCrawlErrorA('Paste a webpage URL first (e.g. https://examplelaw.com/oakland-car-accident).');
      else setCrawlErrorB('Paste a competitor or challenger URL first.');
      return;
    }

    if (target === 'A') {
      setCrawlingA(true);
      setCrawlErrorA(null);
    } else {
      setCrawlingB(true);
      setCrawlErrorB(null);
    }

    try {
      const { page } = await crawlPageUrl(rawUrl);
      const host = new URL(page.finalUrl).hostname.replace(/^www\./i, '');
      setAssetType('landing_page');

      if (target === 'A') {
        setUrlInputA(page.finalUrl);
        setVariantA({
          label: `Variant A — ${host}`,
          headline: page.extractedHeadline,
          body: page.extractedBody,
          cta: page.extractedCta,
          sourceUrl: page.finalUrl,
          crawledSignals: page.signals,
        });
        setTitle((prev) =>
          mode === 'single'
            ? `Live URL Audit: ${host}`
            : variantB.sourceUrl
              ? `Live URL A/B Showdown: ${host} vs ${new URL(variantB.sourceUrl).hostname.replace(/^www\./i, '')}`
              : prev.startsWith('A/B Benchmark:')
                ? `Live URL Audit: ${host}`
                : prev
        );
      } else {
        setUrlInputB(page.finalUrl);
        setVariantB({
          label: `Variant B — ${host}`,
          headline: page.extractedHeadline,
          body: page.extractedBody,
          cta: page.extractedCta,
          sourceUrl: page.finalUrl,
          crawledSignals: page.signals,
        });
        if (variantA.sourceUrl) {
          const hostA = new URL(variantA.sourceUrl).hostname.replace(/^www\./i, '');
          setTitle(`Live URL A/B Showdown: ${hostA} vs ${host}`);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to crawl URL.';
      if (target === 'A') setCrawlErrorA(msg);
      else setCrawlErrorB(msg);
    } finally {
      if (target === 'A') setCrawlingA(false);
      else setCrawlingB(false);
    }
  };

  const applyCohortSlice = (slice: string) => {
    if (slice === 'all') setSelectedIds(personas.map((p) => p.id));
    else if (slice === 'flagship') setSelectedIds(personas.filter((p) => p.isFlagship).map((p) => p.id));
    else if (slice === 'Oakland' || slice === 'San Jose' || slice === 'San Francisco') {
      setSelectedIds(personas.filter((p) => p.city === slice).map((p) => p.id));
    } else if (slice === 'multilingual') {
      setSelectedIds(personas.filter((p) => p.primaryLanguage !== 'en').map((p) => p.id));
    } else if (slice === 'skeptical') {
      setSelectedIds(
        personas
          .filter((p) => p.psychometrics.hiringSegment !== 'ready_to_hire')
          .map((p) => p.id)
      );
    } else if (slice === 'rideshare') {
      setSelectedIds(
        personas
          .filter((p) =>
            /uber|lyft|waymo|rideshare|muni|ac transit/i.test(
              `${p.crashContext.crashType} ${p.crashContext.legalFlags.join(' ')}`
            )
          )
          .map((p) => p.id)
      );
    }
  };

  const togglePersona = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleRun = async () => {
    if (selectedIds.length === 0) {
      setError('Select at least one digital twin persona to run the focus group.');
      return;
    }
    if (!variantA.headline.trim() || !variantA.body.trim()) {
      setError('Enter or crawl Variant A headline and body messaging before running.');
      return;
    }
    setError(null);
    setRunning(true);
    setStreamedResponses([]);
    setProgress({ done: 0, total: selectedIds.length });

    try {
      const completed = await streamFocusGroupRun(
        {
          title,
          assetType,
          mode,
          variantA,
          variantB: mode === 'ab_test' ? variantB : undefined,
          personaIds: selectedIds,
          includeNativeLanguage: includeNative,
        },
        (ev) => {
          setProgress({ done: ev.index, total: ev.total });
          setStreamedResponses((prev) => [...prev, ev.response]);
        }
      );
      setActiveRun(completed);
      setHistory((prev) => [completed, ...prev.filter((r) => r.id !== completed.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Focus group failed');
    } finally {
      setRunning(false);
    }
  };

  const downloadRunJson = (run: FocusGroupRun) => {
    const blob = new Blob([JSON.stringify(run, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${run.id}-focus-group.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleVerbatims = (activeRun?.responses ?? []).filter(
    (r) => verbatimCityFilter === 'all' || r.city === verbatimCityFilter
  );

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="page-header-copy">
          <div className="page-kicker">Synthetic Focus Group · Live URL Crawler &amp; A/B Lab</div>
          <h1>Crawl Live Pages or Test Ads &amp; Messaging</h1>
          <p className="page-subtitle">
            Paste any live Bay Area law firm URL (or two competing URLs for an A/B showdown) to crawl its messaging
            and on-page trust signals, then have Oakland, San Jose, and San Francisco twins judge conversion and objections.
          </p>
        </div>
        <div className="page-header-actions">
          <div className="tab-strip" role="tablist" aria-label="Experiment mode">
            <button
              id="fg-mode-ab"
              type="button"
              className={`tab-btn ${mode === 'ab_test' ? 'is-active' : ''}`}
              onClick={() => setMode('ab_test')}
            >
              Head-to-Head A/B Test
            </button>
            <button
              id="fg-mode-single"
              type="button"
              className={`tab-btn ${mode === 'single' ? 'is-active' : ''}`}
              onClick={() => setMode('single')}
            >
              Single URL / Concept Audit
            </button>
          </div>
        </div>
      </header>

      {/* Preset Benchmarks */}
      <section className="surface-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <strong style={{ fontSize: '0.84rem' }}>Load Bay Area PI Benchmark Presets (or crawl live URLs below):</strong>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {presets.map((preset) => (
              <button
                key={preset.id}
                id={`preset-${preset.id}`}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => applyPreset(preset)}
              >
                <RotateCcw size={13} />
                {preset.name.split(':')[0]}: {preset.name.split(':')[1]?.trim().slice(0, 38)}…
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Composer + Live URL Crawler + Cohort Selector */}
      <section className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="grid-2">
          <div className="field-group">
            <label htmlFor="fg-title" className="field-label">
              Experiment Title
            </label>
            <input
              id="fg-title"
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="fg-asset-type" className="field-label">
              Marketing Asset Format
            </label>
            <select
              id="fg-asset-type"
              className="select"
              value={assetType}
              onChange={(e) => setAssetType(e.target.value as CreativeAssetType)}
            >
              {Object.entries(ASSET_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={mode === 'ab_test' ? 'grid-2' : ''}>
          {/* VARIANT A */}
          <div className="surface-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3>{mode === 'ab_test' ? 'Variant A (Control / Your Page)' : 'Live Webpage or Creative Concept'}</h3>

            <div className="url-crawl-box">
              <label htmlFor="fg-a-url" className="field-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Globe size={14} />
                Crawl a Live Webpage URL
              </label>
              <div className="url-crawl-row">
                <input
                  id="fg-a-url"
                  type="url"
                  className="input mono"
                  placeholder="https://examplelaw.com/oakland-car-accident-lawyer"
                  value={urlInputA}
                  onChange={(e) => setUrlInputA(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCrawlVariant('A');
                    }
                  }}
                />
                <button
                  id="fg-a-crawl-btn"
                  type="button"
                  className="btn btn-teal btn-sm"
                  onClick={() => handleCrawlVariant('A')}
                  disabled={crawlingA}
                >
                  {crawlingA ? <Loader2 size={14} /> : <Globe size={14} />}
                  {crawlingA ? 'Crawling…' : 'Crawl URL'}
                </button>
              </div>
              {crawlErrorA && (
                <div className="notice-banner error" style={{ padding: '8px 10px', fontSize: '0.78rem' }}>
                  {crawlErrorA}
                </div>
              )}
              <CrawledSignalStrip sourceUrl={variantA.sourceUrl} signals={variantA.crawledSignals} />
            </div>

            <div className="field-group">
              <label htmlFor="fg-a-headline" className="field-label">
                Headline
              </label>
              <input
                id="fg-a-headline"
                type="text"
                className="input"
                value={variantA.headline}
                onChange={(e) => setVariantA({ ...variantA, headline: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label htmlFor="fg-a-body" className="field-label">
                Body Copy / Extracted Page Messaging
              </label>
              <textarea
                id="fg-a-body"
                className="textarea"
                value={variantA.body}
                onChange={(e) => setVariantA({ ...variantA, body: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label htmlFor="fg-a-cta" className="field-label">
                Call to Action
              </label>
              <input
                id="fg-a-cta"
                type="text"
                className="input"
                value={variantA.cta}
                onChange={(e) => setVariantA({ ...variantA, cta: e.target.value })}
              />
            </div>
          </div>

          {/* VARIANT B */}
          {mode === 'ab_test' && (
            <div className="surface-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3>Variant B (Challenger / Competitor Page)</h3>

              <div className="url-crawl-box">
                <label htmlFor="fg-b-url" className="field-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Globe size={14} />
                  Crawl Competitor or Challenger URL
                </label>
                <div className="url-crawl-row">
                  <input
                    id="fg-b-url"
                    type="url"
                    className="input mono"
                    placeholder="https://competitorlaw.com/san-jose-auto-accident"
                    value={urlInputB}
                    onChange={(e) => setUrlInputB(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCrawlVariant('B');
                      }
                    }}
                  />
                  <button
                    id="fg-b-crawl-btn"
                    type="button"
                    className="btn btn-teal btn-sm"
                    onClick={() => handleCrawlVariant('B')}
                    disabled={crawlingB}
                  >
                    {crawlingB ? <Loader2 size={14} /> : <Globe size={14} />}
                    {crawlingB ? 'Crawling…' : 'Crawl URL'}
                  </button>
                </div>
                {crawlErrorB && (
                  <div className="notice-banner error" style={{ padding: '8px 10px', fontSize: '0.78rem' }}>
                    {crawlErrorB}
                  </div>
                )}
                <CrawledSignalStrip sourceUrl={variantB.sourceUrl} signals={variantB.crawledSignals} />
              </div>

              <div className="field-group">
                <label htmlFor="fg-b-headline" className="field-label">
                  Headline
                </label>
                <input
                  id="fg-b-headline"
                  type="text"
                  className="input"
                  value={variantB.headline}
                  onChange={(e) => setVariantB({ ...variantB, headline: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label htmlFor="fg-b-body" className="field-label">
                  Body Copy / Extracted Page Messaging
                </label>
                <textarea
                  id="fg-b-body"
                  className="textarea"
                  value={variantB.body}
                  onChange={(e) => setVariantB({ ...variantB, body: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label htmlFor="fg-b-cta" className="field-label">
                  Call to Action
                </label>
                <input
                  id="fg-b-cta"
                  type="text"
                  className="input"
                  value={variantB.cta}
                  onChange={(e) => setVariantB({ ...variantB, cta: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>

        {/* Cohort Slice Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span className="field-label">
              Target Focus Group Panel ({selectedIds.length} Bay Area twins selected)
            </span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {[
                ['flagship', 'All 18 Flagship'],
                ['Oakland', 'Oakland'],
                ['San Jose', 'San Jose'],
                ['San Francisco', 'San Francisco'],
                ['multilingual', 'Multilingual'],
                ['skeptical', 'Skeptical & Fence'],
                ['rideshare', 'Rideshare / Transit'],
              ].map(([key, lbl]) => (
                <button
                  key={key}
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => applyCohortSlice(key)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="cohort-chip-grid">
            {personas.map((p) => {
              const selected = selectedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`cohort-chip ${selected ? 'is-selected' : ''}`}
                  onClick={() => togglePersona(p.id)}
                >
                  <span>{p.name}</span>
                  <span style={{ opacity: 0.72, fontSize: '0.7rem' }}>
                    {p.city === 'San Francisco' ? 'SF' : p.city === 'San Jose' ? 'SJ' : 'OAK'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '6px', borderTop: '1px solid var(--border-subtle)' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--ink-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includeNative}
              onChange={(e) => setIncludeNative(e.target.checked)}
            />
            Include native-language reactions (Spanish, Cantonese, Mandarin, Vietnamese, Tagalog)
          </label>
          <button
            id="run-focus-group-btn"
            type="button"
            className="btn btn-primary"
            onClick={handleRun}
            disabled={running}
          >
            <Play size={15} />
            {running
              ? `Judging ${progress.done}/${progress.total} twins...`
              : `Judge Messaging (${selectedIds.length} Twins)`}
          </button>
        </div>

        {running && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div className="progress-bar-wrap">
              <div
                className="progress-bar-fill"
                style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
              />
            </div>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
              Streaming panel reactions: {progress.done} of {progress.total} completed
              {streamedResponses.length > 0
                ? ` · Latest: ${streamedResponses[streamedResponses.length - 1].personaName} (${streamedResponses[streamedResponses.length - 1].city})`
                : ''}
            </span>
          </div>
        )}

        {error && <div className="notice-banner error">{error}</div>}
      </section>

      {/* Results Dashboard */}
      {activeRun && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} aria-label="Focus group results">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2>{activeRun.title}</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                {activeRun.aggregate.totalRespondents} Bay Area respondents · Engine:{' '}
                <span className="mono">{activeRun.provider} ({activeRun.model})</span>
                {activeRun.variantA.sourceUrl ? (
                  <>
                    {' '}· Variant A:{' '}
                    <a href={activeRun.variantA.sourceUrl} target="_blank" rel="noreferrer" className="url-source-link">
                      {activeRun.variantA.sourceUrl}
                    </a>
                  </>
                ) : null}
                {activeRun.variantB?.sourceUrl ? (
                  <>
                    {' '}· Variant B:{' '}
                    <a href={activeRun.variantB.sourceUrl} target="_blank" rel="noreferrer" className="url-source-link">
                      {activeRun.variantB.sourceUrl}
                    </a>
                  </>
                ) : null}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              {history.length > 1 && (
                <select
                  className="select"
                  style={{ width: 'auto', minWidth: '210px' }}
                  value={activeRun.id}
                  onChange={(e) => {
                    const found = history.find((r) => r.id === e.target.value);
                    if (found) setActiveRun(found);
                  }}
                  aria-label="Switch saved focus group run"
                >
                  {history.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title.slice(0, 42)} ({r.aggregate.totalRespondents} twins)
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => downloadRunJson(activeRun)}
              >
                <Download size={14} />
                Export Report JSON
              </button>
            </div>
          </div>

          {activeRun.mode === 'ab_test' && activeRun.aggregate.winCounts && (
            <div className="notice-banner success" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <strong>
                  A/B Panel Verdict: Variant {activeRun.aggregate.winner?.toUpperCase()} Wins
                </strong>{' '}
                — Preferred by{' '}
                <span className="mono">
                  {activeRun.aggregate.winCounts.B} vs {activeRun.aggregate.winCounts.A}
                </span>{' '}
                Bay Area twins ({activeRun.aggregate.winCounts.tie} ties).
              </div>
              <div className="mono" style={{ fontWeight: 600 }}>
                Conversion Lift:{' '}
                {(activeRun.aggregate.avgConversionB ?? 0) - activeRun.aggregate.avgConversionA >= 0 ? '+' : ''}
                {(activeRun.aggregate.avgConversionB ?? 0) - activeRun.aggregate.avgConversionA} pts · Trust Lift:{' '}
                {(activeRun.aggregate.avgTrustB ?? 0) - activeRun.aggregate.avgTrustA >= 0 ? '+' : ''}
                {(activeRun.aggregate.avgTrustB ?? 0) - activeRun.aggregate.avgTrustA} pts
              </div>
            </div>
          )}

          <div className="metric-strip">
            <div className="metric-tile">
              <span className="metric-label">Call / Submit Intent</span>
              <span className="metric-value">
                {activeRun.mode === 'ab_test'
                  ? `${activeRun.aggregate.avgConversionA} → ${activeRun.aggregate.avgConversionB}`
                  : `${activeRun.aggregate.avgConversionA}/100`}
              </span>
              <span className="metric-sub">
                {activeRun.mode === 'ab_test' ? 'Variant A vs Variant B' : 'Composite conversion score'}
              </span>
            </div>
            <div className="metric-tile">
              <span className="metric-label">Trust &amp; Credibility</span>
              <span className="metric-value">
                {activeRun.mode === 'ab_test'
                  ? `${activeRun.aggregate.avgTrustA} → ${activeRun.aggregate.avgTrustB}`
                  : `${activeRun.aggregate.avgTrustA}/100`}
              </span>
              <span className="metric-sub">Resistance to billboard skepticism</span>
            </div>
            <div className="metric-tile">
              <span className="metric-label">Emotional Resonance</span>
              <span className="metric-value">
                {activeRun.mode === 'ab_test'
                  ? `${activeRun.aggregate.avgResonanceA} → ${activeRun.aggregate.avgResonanceB}`
                  : `${activeRun.aggregate.avgResonanceA}/100`}
              </span>
              <span className="metric-sub">Alignment with lived crash stress</span>
            </div>
            <div className="metric-tile">
              <span className="metric-label">Message Clarity</span>
              <span className="metric-value">
                {activeRun.mode === 'ab_test'
                  ? `${activeRun.aggregate.avgClarityA} → ${activeRun.aggregate.avgClarityB}`
                  : `${activeRun.aggregate.avgClarityA}/100`}
              </span>
              <span className="metric-sub">Fee &amp; next-step transparency</span>
            </div>
            <div className="metric-tile">
              <span className="metric-label">Est. Ignore / Bounce</span>
              <span className="metric-value">
                {activeRun.mode === 'ab_test'
                  ? `${activeRun.aggregate.bounceRateA}% → ${activeRun.aggregate.bounceRateB}%`
                  : `${activeRun.aggregate.bounceRateA}%`}
              </span>
              <span className="metric-sub">Twins who scroll past or close tab</span>
            </div>
          </div>

          {/* Segment Charts */}
          <div className="grid-2">
            <BarChart
              title="Conversion Likelihood by Bay Area City"
              subtitle="Oakland vs. San Jose vs. San Francisco cohort split"
              labelA={activeRun.variantA.label}
              labelB={activeRun.variantB?.label ?? 'Variant B'}
              data={activeRun.aggregate.byCity.map((c) => ({
                label: c.label,
                sublabel: `n=${c.count}`,
                valueA: c.avgConversionA,
                valueB: c.avgConversionB,
              }))}
            />
            <BarChart
              title="Trust Score by Hiring Disposition"
              subtitle="How Ready-to-Hire, Fence-Sitter, and Skeptical prospects react"
              labelA={activeRun.variantA.label}
              labelB={activeRun.variantB?.label ?? 'Variant B'}
              data={activeRun.aggregate.byHiringSegment.map((s) => ({
                label: s.label,
                sublabel: `n=${s.count}`,
                valueA: s.avgTrustA,
                valueB: s.avgTrustB,
              }))}
            />
          </div>

          <div className="grid-2">
            <BarChart
              title="Conversion Likelihood by Home Language"
              subtitle="Multilingual sensitivity across Bay Area communities"
              labelA={activeRun.variantA.label}
              labelB={activeRun.variantB?.label ?? 'Variant B'}
              data={activeRun.aggregate.byLanguage.map((l) => ({
                label: l.label,
                sublabel: `n=${l.count}`,
                valueA: l.avgConversionA,
                valueB: l.avgConversionB,
              }))}
            />

            <div className="surface-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <h3>Clustered Top Objections &amp; Rewrite Priorities</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                  Highest-frequency blockers surfaced by the panel
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {activeRun.aggregate.topObjections.map((obj) => (
                  <div key={obj.theme} className="surface-subtle" style={{ padding: '10px 12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', fontWeight: 600 }}>
                      <span>{obj.theme}</span>
                      <span className="mono" style={{ color: 'var(--accent-terracotta)' }}>
                        {obj.count} twins
                      </span>
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: '3px' }}>
                      “{obj.sampleQuote}”
                    </p>
                  </div>
                ))}
              </div>
              <div>
                <h3 style={{ fontSize: '0.92rem', marginBottom: '6px' }}>Recommended Copy Revisions</h3>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.83rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {activeRun.aggregate.rewriteSuggestions.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Individual Verbatims */}
          <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3>Individual Digital Twin Verbatims</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                  First-person Bay Area reactions, specific hooks, deal-breakers, and unanswered questions
                </p>
              </div>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={verbatimCityFilter}
                onChange={(e) => setVerbatimCityFilter(e.target.value)}
                aria-label="Filter verbatims by city"
              >
                <option value="all">All Cities ({activeRun.responses.length})</option>
                <option value="Oakland">Oakland</option>
                <option value="San Jose">San Jose</option>
                <option value="San Francisco">San Francisco</option>
              </select>
            </div>

            <div className="grid-2">
              {visibleVerbatims.map((resp) => {
                const featured =
                  activeRun.mode === 'ab_test' && resp.evalB && resp.preferredVariant === 'B'
                    ? resp.evalB
                    : resp.evalA;
                return (
                  <article key={resp.personaId} className="surface-subtle" style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <strong style={{ fontFamily: 'var(--font-display)', fontSize: '0.98rem' }}>
                          {resp.personaName}
                        </strong>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                          {resp.city} ({resp.neighborhood}) · {resp.languageLabel.split(' ')[0]} ·{' '}
                          {resp.hiringSegment.replace(/_/g, ' ')}
                        </div>
                      </div>
                      {activeRun.mode === 'ab_test' && resp.preferredVariant ? (
                        <span className={`tag ${resp.preferredVariant === 'B' ? 'tag-ready' : 'tag-fence'}`}>
                          Prefers {resp.preferredVariant.toUpperCase()}
                        </span>
                      ) : (
                        <span className="mono tag">
                          Conv {resp.evalA.conversionLikelihood} · Trust {resp.evalA.trustScore}
                        </span>
                      )}
                    </div>

                    {activeRun.mode === 'ab_test' && resp.evalB && (
                      <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                        A: Conv {resp.evalA.conversionLikelihood} / Trust {resp.evalA.trustScore} →{' '}
                        <strong style={{ color: 'var(--accent-terracotta)' }}>
                          B: Conv {resp.evalB.conversionLikelihood} / Trust {resp.evalB.trustScore}
                        </strong>
                      </div>
                    )}

                    <p style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: '0.88rem', color: 'var(--ink-primary)' }}>
                      “{featured.verbatimQuote}”
                    </p>

                    {featured.nativeLanguageQuote && (
                      <p style={{ fontSize: '0.81rem', color: 'var(--accent-teal)', background: 'var(--accent-teal-soft)', padding: '7px 10px', borderRadius: '6px' }}>
                        <strong>{resp.languageLabel.split(' ')[0]}:</strong> {featured.nativeLanguageQuote}
                      </p>
                    )}

                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <span>
                        <strong style={{ color: 'var(--status-success)' }}>Hooked by:</strong> {featured.hookedBy}
                      </span>
                      <span>
                        <strong style={{ color: 'var(--status-danger)' }}>Repelled by:</strong> {featured.repelledBy}
                      </span>
                      <span>
                        <strong>Unanswered Q:</strong> {featured.unansweredQuestion}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
