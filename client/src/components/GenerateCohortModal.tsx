import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type {
  AccidentStage,
  BayCity,
  GenerateCohortRequest,
  HiringSegment,
  LanguageCode,
} from '../../../shared/types';

interface GenerateCohortModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (req: GenerateCohortRequest) => Promise<void>;
}

export function GenerateCohortModal({ isOpen, onClose, onGenerate }: GenerateCohortModalProps) {
  const [count, setCount] = useState(6);
  const [city, setCity] = useState<BayCity | 'all'>('all');
  const [hiringSegment, setHiringSegment] = useState<HiringSegment | 'all'>('all');
  const [accidentStage, setAccidentStage] = useState<AccidentStage | 'all'>('all');
  const [language, setLanguage] = useState<LanguageCode | 'all'>('all');
  const [focusTopic, setFocusTopic] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onGenerate({ count, city, hiringSegment, accidentStage, language, focusTopic });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overlay-center" onClick={onClose} role="dialog" aria-modal="true" aria-label="Generate calibrated Bay Area twins">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div>
            <h2>Synthesize Calibrated Bay Area Twins</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '4px' }}>
              Sample additional synthetic accident victims from Oakland, San Jose, and SF ACS demographic &amp; crash-corridor distributions.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="panel-body">
            <div className="grid-2">
              <div className="field-group">
                <label htmlFor="gen-count" className="field-label">
                  Number of Twins (1–30)
                </label>
                <input
                  id="gen-count"
                  type="number"
                  min={1}
                  max={30}
                  className="input"
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                />
              </div>

              <div className="field-group">
                <label htmlFor="gen-city" className="field-label">
                  Bay Area Market
                </label>
                <select
                  id="gen-city"
                  className="select"
                  value={city}
                  onChange={(e) => setCity(e.target.value as BayCity | 'all')}
                >
                  <option value="all">Balanced (Oakland + San Jose + SF)</option>
                  <option value="Oakland">Oakland (Alameda County)</option>
                  <option value="San Jose">San Jose (Santa Clara County)</option>
                  <option value="San Francisco">San Francisco (SF County)</option>
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="field-group">
                <label htmlFor="gen-segment" className="field-label">
                  Attorney-Hiring Disposition
                </label>
                <select
                  id="gen-segment"
                  className="select"
                  value={hiringSegment}
                  onChange={(e) => setHiringSegment(e.target.value as HiringSegment | 'all')}
                >
                  <option value="all">Realistic Mix (35% Ready / 40% Fence / 25% Skeptical)</option>
                  <option value="ready_to_hire">High-Intent Ready to Hire</option>
                  <option value="fence_sitter">Anxious Fence-Sitter</option>
                  <option value="skeptical">Skeptical / Attorney-Resistant</option>
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="gen-language" className="field-label">
                  Primary Home Language
                </label>
                <select
                  id="gen-language"
                  className="select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode | 'all')}
                >
                  <option value="all">City ACS Weighted Distribution</option>
                  <option value="en">English</option>
                  <option value="es">Spanish (Español)</option>
                  <option value="yue">Cantonese (廣東話)</option>
                  <option value="zh">Mandarin (普通话)</option>
                  <option value="vi">Vietnamese (Tiếng Việt)</option>
                  <option value="tl">Tagalog</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="gen-stage" className="field-label">
                Post-Accident Stage
              </label>
              <select
                id="gen-stage"
                className="select"
                value={accidentStage}
                onChange={(e) => setAccidentStage(e.target.value as AccidentStage | 'all')}
              >
                <option value="all">All Post-Crash Journey Stages</option>
                <option value="acute_er_48h">0–48 Hours (Acute / ER Shock)</option>
                <option value="adjuster_lowball_2w">Week 1–2 (Adjuster Lowball Offer)</option>
                <option value="medical_lien_squeeze_6w">Week 3–8 (Escalating Pain &amp; Kaiser/Medical Liens)</option>
                <option value="complex_liability_3m">Month 2–4 (Complex Multi-Party / SB 371)</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="gen-focus" className="field-label">
                Optional Crash Focus (e.g. "Uber rideshare", "commercial truck", "Muni transit")
              </label>
              <input
                id="gen-focus"
                type="text"
                className="input"
                placeholder="Leave blank for natural Bay Area crash mix"
                value={focusTopic}
                onChange={(e) => setFocusTopic(e.target.value)}
              />
            </div>
          </div>

          <div className="panel-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button id="submit-generate-cohort" type="submit" className="btn btn-primary" disabled={busy}>
              <Sparkles size={15} />
              {busy ? 'Synthesizing...' : `Generate ${count} Calibrated Twins`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
