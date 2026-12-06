import type { BayCity, CityPrior, PersonaProfile } from '../../../shared/types';

interface BayAreaAtlasProps {
  priors: CityPrior[];
  personas: PersonaProfile[];
  selectedCity: string;
  onSelectCity: (city: string) => void;
}

export function BayAreaAtlas({
  priors,
  personas,
  selectedCity,
  onSelectCity,
}: BayAreaAtlasProps) {
  const countByCity = (city: BayCity) => personas.filter((p) => p.city === city).length;

  return (
    <section className="surface-card" aria-label="Bay Area demographic and corridor calibration">
      <div className="atlas-grid">
        {/* Stylized Cartographic Bay Corridor Map */}
        <div>
          <svg
            viewBox="0 0 350 230"
            style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px', background: 'hsl(195, 30%, 91%)' }}
            role="img"
            aria-label="Stylized map of San Francisco, Oakland, and San Jose crash corridors"
          >
            {/* Landmass silhouettes */}
            <path
              d="M 0 0 L 120 0 L 114 72 L 138 142 L 194 202 L 184 230 L 0 230 Z"
              fill="hsl(40, 26%, 94%)"
              stroke="hsl(36, 18%, 82%)"
              strokeWidth="1"
            />
            <path
              d="M 154 0 L 350 0 L 350 230 L 210 230 L 222 184 L 182 124 L 158 78 Z"
              fill="hsl(40, 26%, 94%)"
              stroke="hsl(36, 18%, 82%)"
              strokeWidth="1"
            />

            {/* Bay Water Label */}
            <text x="155" y="138" textAnchor="middle" fill="hsl(195, 25%, 52%)" fontSize="8.5" fontStyle="italic" fontFamily="Fraunces, serif">
              San Francisco Bay
            </text>

            {/* Key Freeways: Bay Bridge I-80, I-880 Nimitz, US-101, I-280 */}
            {/* I-80 Bay Bridge */}
            <path d="M 98 62 Q 138 56 178 60" fill="none" stroke="hsl(11, 56%, 54%)" strokeWidth="2.4" strokeDasharray="4 2" />
            {/* I-880 Nimitz */}
            <path d="M 180 62 Q 200 118 214 188" fill="none" stroke="hsl(36, 74%, 44%)" strokeWidth="2.4" />
            {/* US-101 Peninsula -> San Jose */}
            <path d="M 96 66 Q 134 132 210 190" fill="none" stroke="hsl(188, 56%, 34%)" strokeWidth="2.4" />
            {/* I-280 Spine */}
            <path d="M 78 88 Q 110 152 204 198" fill="none" stroke="hsl(207, 22%, 62%)" strokeWidth="1.6" strokeDasharray="3 3" />

            {/* Corridor labels */}
            <text x="138" y="48" textAnchor="middle" fill="hsl(207, 25%, 36%)" fontSize="8" fontFamily="JetBrains Mono, monospace">
              I-80 Bridge
            </text>
            <text x="214" y="122" fill="hsl(32, 70%, 34%)" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              I-880 Nimitz
            </text>
            <text x="98" y="168" fill="hsl(188, 56%, 28%)" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              US-101
            </text>

            {/* San Francisco Node */}
            <g
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectCity(selectedCity === 'San Francisco' ? 'all' : 'San Francisco')}
            >
              <circle
                cx="94"
                cy="64"
                r={selectedCity === 'San Francisco' ? 12 : 9}
                fill="hsl(11, 64%, 46%)"
                fillOpacity={selectedCity === 'all' || selectedCity === 'San Francisco' ? 0.92 : 0.38}
                stroke="#fff"
                strokeWidth="2"
              />
              <text x="94" y="67.5" textAnchor="middle" fill="#fff" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {countByCity('San Francisco')}
              </text>
              <text x="16" y="42" fill="hsl(207, 36%, 14%)" fontSize="10.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                San Francisco
              </text>
              <text x="16" y="53" fill="hsl(206, 16%, 40%)" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                ZSFG · Waymo/Muni
              </text>
            </g>

            {/* Oakland Node */}
            <g
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectCity(selectedCity === 'Oakland' ? 'all' : 'Oakland')}
            >
              <circle
                cx="180"
                cy="62"
                r={selectedCity === 'Oakland' ? 12 : 9}
                fill="hsl(36, 74%, 42%)"
                fillOpacity={selectedCity === 'all' || selectedCity === 'Oakland' ? 0.92 : 0.38}
                stroke="#fff"
                strokeWidth="2"
              />
              <text x="180" y="65.5" textAnchor="middle" fill="#fff" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {countByCity('Oakland')}
              </text>
              <text x="198" y="53" fill="hsl(207, 36%, 14%)" fontSize="10.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                Oakland
              </text>
              <text x="198" y="64" fill="hsl(206, 16%, 40%)" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                Highland · Port/I-880
              </text>
            </g>

            {/* San Jose Node */}
            <g
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectCity(selectedCity === 'San Jose' ? 'all' : 'San Jose')}
            >
              <circle
                cx="214"
                cy="192"
                r={selectedCity === 'San Jose' ? 12 : 9}
                fill="hsl(188, 56%, 31%)"
                fillOpacity={selectedCity === 'all' || selectedCity === 'San Jose' ? 0.92 : 0.38}
                stroke="#fff"
                strokeWidth="2"
              />
              <text x="214" y="195.5" textAnchor="middle" fill="#fff" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {countByCity('San Jose')}
              </text>
              <text x="232" y="187" fill="hsl(207, 36%, 14%)" fontSize="10.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                San Jose
              </text>
              <text x="232" y="199" fill="hsl(206, 16%, 40%)" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                Valley Med · 101/280
              </text>
            </g>
          </svg>
        </div>

        {/* City Census Priors & Click-to-Filter Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2>Regional Calibration Priors</h2>
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.84rem', marginTop: '3px' }}>
                Click any Bay Area market to isolate its cohort. Grounded in ACS demographics, Level I trauma routing, and 2026 CA auto law.
              </p>
            </div>
            {selectedCity !== 'all' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onSelectCity('all')}
              >
                Show all 3 cities
              </button>
            )}
          </div>

          <div className="city-prior-cards">
            {priors.map((city) => {
              const isSelected = selectedCity === city.city;
              const twinCount = countByCity(city.city);
              return (
                <button
                  key={city.city}
                  id={`atlas-city-${city.city.toLowerCase().replace(/\s+/g, '-')}`}
                  type="button"
                  className={`city-prior-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectCity(isSelected ? 'all' : city.city)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1rem' }}>{city.city}</strong>
                    <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-terracotta)' }}>
                      {twinCount} twins
                    </span>
                  </div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span>
                      Median HH Income: <strong className="mono">${city.medianHouseholdIncome.toLocaleString()}</strong>
                    </span>
                    <span>
                      Non-English Home: <strong className="mono">{city.nonEnglishHomePct}%</strong>
                    </span>
                    <span>
                      Trauma: {city.hospitals[0]?.name.split('(')[0].trim()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
