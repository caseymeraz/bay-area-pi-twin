import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, X } from 'lucide-react';
import type { ProviderCatalogEntry, ProviderConfig, ProviderId } from '../../../shared/types';
import { fetchProviderCatalog, IS_STATIC_ONLINE_MODE, testProviderConfig } from '../api/client';

interface SettingsModalProps {
  isOpen: boolean;
  config: ProviderConfig;
  onSave: (config: ProviderConfig) => void;
  onClose: () => void;
}

export function SettingsModal({ isOpen, config, onSave, onClose }: SettingsModalProps) {
  const [catalog, setCatalog] = useState<ProviderCatalogEntry[]>([]);
  const [provider, setProvider] = useState<ProviderId>(config.provider);
  const [model, setModel] = useState<string>(config.model ?? '');
  const [apiKey, setApiKey] = useState<string>(config.apiKey ?? '');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setProvider(config.provider);
    setModel(config.model ?? '');
    setApiKey(config.apiKey ?? '');
    setTestResult(null);
    fetchProviderCatalog()
      .then((res) => setCatalog(res.providers))
      .catch(() => {});
  }, [isOpen, config]);

  if (!isOpen) return null;

  const activeEntry = catalog.find((c) => c.id === provider);

  const handleSelectProvider = (next: ProviderId) => {
    setProvider(next);
    const entry = catalog.find((c) => c.id === next);
    setModel(entry?.defaultModel ?? '');
    setTestResult(null);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testProviderConfig({
        provider,
        model: model || activeEntry?.defaultModel,
        apiKey: apiKey.trim() || undefined,
      });
      setTestResult(res);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Test request failed',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    onSave({
      provider,
      model: model || activeEntry?.defaultModel,
      apiKey: provider === 'offline' ? undefined : apiKey.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="overlay-center" onClick={onClose} role="dialog" aria-modal="true" aria-label="AI Provider Settings">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div>
            <h2>Simulation Engine &amp; BYOK Settings</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
              Switch seamlessly between the zero-key Calibrated Offline Simulator and live OpenAI, Anthropic, or Gemini models.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <div className="panel-body">
          <div className="field-group">
            <label className="field-label">Active Engine</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {catalog.map((entry) => {
                const selected = provider === entry.id;
                return (
                  <button
                    key={entry.id}
                    id={`provider-option-${entry.id}`}
                    type="button"
                    className={`city-prior-card ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectProvider(entry.id)}
                  >
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: '3px' }}>
                      {entry.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', lineHeight: 1.38 }}>
                      {entry.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeEntry && (
            <div className="field-group">
              <label htmlFor="settings-model" className="field-label">
                Model
              </label>
              <select
                id="settings-model"
                className="select"
                value={model || activeEntry.defaultModel}
                onChange={(e) => setModel(e.target.value)}
              >
                {activeEntry.models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          {provider !== 'offline' && (
            <div className="field-group">
              <label htmlFor="settings-api-key" className="field-label">
                API Key {activeEntry?.serverKeyConfigured ? '(Optional — server .env key detected)' : '(Required for live runs)'}
              </label>
              <input
                id="settings-api-key"
                type="password"
                className="input mono"
                placeholder={`Enter your ${provider.toUpperCase()} API key`}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                autoComplete="off"
              />
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                {IS_STATIC_ONLINE_MODE
                  ? 'Stored only in this browser tab’s sessionStorage and sent directly from your browser over HTTPS to your selected AI provider (OpenAI, Anthropic, or Gemini). Never sent to any third-party server.'
                  : 'Stored only in this browser tab’s sessionStorage and forwarded directly to the local API proxy. Never persisted to SQLite.'}
              </span>
            </div>
          )}

          {testResult && (
            <div className={`notice-banner ${testResult.ok ? 'success' : 'error'}`} style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              {testResult.ok ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
              <div>
                <strong>{testResult.ok ? 'Connection Verified' : 'Connection Failed'}:</strong>{' '}
                {testResult.message}
                {typeof testResult.latencyMs === 'number' && testResult.ok ? ` (${testResult.latencyMs}ms)` : ''}
              </div>
            </div>
          )}
        </div>

        <div className="panel-footer" style={{ justifyContent: 'space-between' }}>
          <button
            id="test-provider-btn"
            type="button"
            className="btn btn-secondary"
            onClick={handleTest}
            disabled={testing}
          >
            {testing ? 'Testing...' : 'Test Connection'}
          </button>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button id="save-provider-btn" type="button" className="btn btn-primary" onClick={handleSave}>
              Save Engine Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
