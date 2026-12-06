import { useEffect, useState } from 'react';
import { Menu, Settings2 } from 'lucide-react';
import type {
  CityPrior,
  FocusGroupPreset,
  GenerateCohortRequest,
  LegalContextRule,
  PersonaProfile,
  ProviderConfig,
  SurveyTemplate,
} from '../../shared/types';
import {
  deletePersonaById,
  fetchPersonas,
  fetchPriors,
  generateCohort,
  loadProviderConfig,
  saveProviderConfig,
} from './api/client';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar, type WorkspaceTab } from './components/Sidebar';
import { CohortExplorerPage } from './pages/CohortExplorerPage';
import { ExportCenterPage } from './pages/ExportCenterPage';
import { FocusGroupLabPage } from './pages/FocusGroupLabPage';
import { RoleplayStudioPage } from './pages/RoleplayStudioPage';
import { SurveyStudioPage } from './pages/SurveyStudioPage';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('personas');
  const [personas, setPersonas] = useState<PersonaProfile[]>([]);
  const [priors, setPriors] = useState<CityPrior[]>([]);
  const [legalRules, setLegalRules] = useState<LegalContextRule[]>([]);
  const [focusPresets, setFocusPresets] = useState<FocusGroupPreset[]>([]);
  const [surveyTemplates, setSurveyTemplates] = useState<SurveyTemplate[]>([]);

  const [providerConfig, setProviderConfig] = useState<ProviderConfig>(() => loadProviderConfig());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [roleplayTargetId, setRoleplayTargetId] = useState<string | null>(null);
  const [exportTargetId, setExportTargetId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchPersonas(), fetchPriors()])
      .then(([pRes, prRes]) => {
        setPersonas(pRes.personas);
        setPriors(prRes.cities);
        setLegalRules(prRes.legalRules);
        setFocusPresets(prRes.focusGroupPresets);
        setSurveyTemplates(prRes.surveyTemplates);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to reach BayTwin PI API');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleGenerateCohort = async (req: GenerateCohortRequest) => {
    const res = await generateCohort(req);
    setPersonas((prev) => [...prev, ...res.generated]);
  };

  const handleDeletePersona = async (id: string) => {
    await deletePersonaById(id);
    setPersonas((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSaveProvider = (next: ProviderConfig) => {
    saveProviderConfig(next);
    setProviderConfig(next);
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        personaCount={personas.length}
        providerConfig={providerConfig}
        onOpenSettings={() => setSettingsOpen(true)}
        isMobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <main className="workspace-main">
        <div className="mobile-topbar">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'var(--ink-on-dark)' }}
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>BayTwin PI</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'var(--ink-on-dark)' }}
            onClick={() => setSettingsOpen(true)}
            aria-label="Open engine settings"
          >
            <Settings2 size={18} />
          </button>
        </div>

        {loading ? (
          <div className="page-container">
            <div className="surface-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <h2>Loading Bay Area Digital Twin Studio…</h2>
              <p style={{ color: 'var(--ink-secondary)', marginTop: '6px' }}>
                Initializing Oakland, San Jose, and San Francisco Census priors and 2026 California PI personas.
              </p>
            </div>
          </div>
        ) : loadError ? (
          <div className="page-container">
            <div className="notice-banner error">
              <strong>API Connection Issue:</strong> {loadError}
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'personas' && (
              <CohortExplorerPage
                personas={personas}
                priors={priors}
                legalRules={legalRules}
                onGenerateCohort={handleGenerateCohort}
                onDeletePersona={handleDeletePersona}
                onStartRoleplay={(p) => {
                  setRoleplayTargetId(p.id);
                  setActiveTab('roleplay');
                }}
                onExportPersona={(p) => {
                  setExportTargetId(p.id);
                  setActiveTab('export');
                }}
              />
            )}

            {activeTab === 'focus-group' && (
              <FocusGroupLabPage personas={personas} presets={focusPresets} />
            )}

            {activeTab === 'roleplay' && (
              <RoleplayStudioPage
                personas={personas}
                initialPersonaId={roleplayTargetId}
                onClearInitialPersona={() => setRoleplayTargetId(null)}
              />
            )}

            {activeTab === 'surveys' && (
              <SurveyStudioPage personas={personas} templates={surveyTemplates} />
            )}

            {activeTab === 'export' && (
              <ExportCenterPage
                personas={personas}
                initialPersonaId={exportTargetId}
                onClearInitialPersona={() => setExportTargetId(null)}
              />
            )}
          </>
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        config={providerConfig}
        onSave={handleSaveProvider}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
