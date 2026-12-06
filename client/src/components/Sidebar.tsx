import {
  BarChart3,
  Download,
  FlaskConical,
  MessageSquareText,
  Settings2,
  Users,
  X,
} from 'lucide-react';
import type { ProviderConfig } from '../../../shared/types';

export type WorkspaceTab = 'personas' | 'focus-group' | 'roleplay' | 'surveys' | 'export';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  personaCount: number;
  providerConfig: ProviderConfig;
  onOpenSettings: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof Users }[] = [
  { id: 'personas', label: 'Cohort Explorer', icon: Users },
  { id: 'focus-group', label: 'Focus Group Lab', icon: FlaskConical },
  { id: 'roleplay', label: 'Intake Roleplay', icon: MessageSquareText },
  { id: 'surveys', label: 'Synthetic Surveys', icon: BarChart3 },
  { id: 'export', label: 'Prompt & Agent Export', icon: Download },
];

const PROVIDER_LABELS: Record<ProviderConfig['provider'], string> = {
  offline: 'Offline Psychometric Sim',
  openai: 'OpenAI (BYOK)',
  anthropic: 'Anthropic Claude (BYOK)',
  gemini: 'Google Gemini (BYOK)',
};

export function Sidebar({
  activeTab,
  onSelectTab,
  personaCount,
  providerConfig,
  onOpenSettings,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  return (
    <aside className={`nav-rail ${isMobileOpen ? 'is-open' : ''}`} aria-label="Primary navigation">
      <div className="rail-brand">
        <div className="rail-brand-mark">
          <div className="brand-monogram" aria-hidden="true">
            BT
          </div>
          <div style={{ flex: 1 }}>
            <div className="rail-brand-title">BayTwin PI</div>
            <div className="rail-brand-sub">Oakland · San Jose · SF</div>
          </div>
          {isMobileOpen && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--ink-on-dark)' }}
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      <nav className="rail-nav">
        <div className="rail-section-label">Research Studio</div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`nav-${item.id}`}
              type="button"
              className={`rail-item ${active ? 'is-active' : ''}`}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
            >
              <Icon size={17} strokeWidth={1.9} />
              <span>{item.label}</span>
              {item.id === 'personas' && <span className="rail-item-meta">{personaCount}</span>}
            </button>
          );
        })}
      </nav>

      <div className="rail-footer">
        <button
          id="open-provider-settings"
          type="button"
          className="provider-pill-btn"
          onClick={onOpenSettings}
        >
          <span className="provider-pill-top">
            <span>Simulation Engine</span>
            <Settings2 size={14} />
          </span>
          <span className="provider-pill-name">{PROVIDER_LABELS[providerConfig.provider]}</span>
          <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-on-dark-muted)' }}>
            {providerConfig.model || 'baytwin-psychometric-v1'}
          </span>
        </button>

        <p className="rail-disclaimer">
          Synthetic personas calibrated to Bay Area ACS demographics &amp; 2026 CA PI law for messaging,
          research, and intake training—not legal advice.
        </p>
      </div>
    </aside>
  );
}
