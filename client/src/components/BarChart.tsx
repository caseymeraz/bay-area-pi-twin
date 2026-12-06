interface BarDatum {
  label: string;
  sublabel?: string;
  valueA: number;
  valueB?: number;
  maxValue?: number;
}

interface BarChartProps {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  labelA?: string;
  labelB?: string;
  unit?: string;
}

export function BarChart({
  title,
  subtitle,
  data,
  labelA = 'Variant A',
  labelB = 'Variant B',
  unit = '',
}: BarChartProps) {
  const hasB = data.some((d) => typeof d.valueB === 'number');

  return (
    <div className="surface-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h3>{title}</h3>
          {subtitle && (
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>{subtitle}</p>
          )}
        </div>
        {hasB && (
          <div style={{ display: 'flex', gap: '12px', fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'hsl(207, 24%, 44%)' }} />
              {labelA}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'var(--accent-terracotta)' }} />
              {labelB}
            </span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
        {data.map((row) => {
          const max = row.maxValue ?? 100;
          const pctA = Math.min(100, Math.max(0, (row.valueA / max) * 100));
          const pctB =
            typeof row.valueB === 'number'
              ? Math.min(100, Math.max(0, (row.valueB / max) * 100))
              : null;
          const delta = typeof row.valueB === 'number' ? Math.round(row.valueB - row.valueA) : null;

          return (
            <div key={row.label} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', fontSize: '0.82rem' }}>
                <div>
                  <strong style={{ fontWeight: 600 }}>{row.label}</strong>
                  {row.sublabel && (
                    <span style={{ color: 'var(--ink-muted)', marginLeft: '6px', fontSize: '0.76rem' }}>
                      {row.sublabel}
                    </span>
                  )}
                </div>
                <div className="mono" style={{ fontSize: '0.78rem', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span>
                    {row.valueA}
                    {unit}
                  </span>
                  {pctB !== null && (
                    <>
                      <span style={{ color: 'var(--ink-muted)' }}>→</span>
                      <strong style={{ color: 'var(--accent-terracotta)' }}>
                        {row.valueB}
                        {unit}
                      </strong>
                      {delta !== null && (
                        <span
                          style={{
                            color:
                              delta > 0
                                ? 'var(--status-success)'
                                : delta < 0
                                  ? 'var(--status-danger)'
                                  : 'var(--ink-muted)',
                            fontWeight: 600,
                          }}
                        >
                          ({delta > 0 ? `+${delta}` : delta})
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div className="meter-track" style={{ height: hasB ? '6px' : '9px' }}>
                  <div
                    className="meter-fill"
                    style={{
                      width: `${pctA}%`,
                      background: hasB ? 'hsl(207, 24%, 44%)' : 'var(--accent-teal)',
                    }}
                  />
                </div>
                {pctB !== null && (
                  <div className="meter-track" style={{ height: '7px' }}>
                    <div
                      className="meter-fill terracotta"
                      style={{ width: `${pctB}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
