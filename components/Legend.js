/* ─── KEDIS Legend — Interactive Health Legend ────────────────────────────
 *  Extracted from SpatialView.js. Displays at bottom-left of the map.
 *  Allows toggling health level visibility (Good / Fair / Critical)
 *  with live count indicators. Collapsible.
 * ───────────────────────────────────────────────────────────────────────*/

function Legend({ filterHealth, onToggleHealth, schools, legendOpen, onToggleOpen }) {
  return (
    <div className="absolute bottom-3 left-3 z-[1000]">
      <div className="glass-panel px-3 py-2.5 min-w-[150px]">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[9px] text-text-tertiary uppercase tracking-wider font-semibold">School Health</span>
          <button
            onClick={onToggleOpen}
            className="text-text-muted hover:text-text-primary transition-colors"
            aria-label={legendOpen ? 'Collapse legend' : 'Expand legend'}
          >
            <i className={`text-xs transition-transform duration-200 ${legendOpen ? '' : 'rotate-180'}`}>
              {legendOpen ? 'icon-chevron-down' : 'icon-chevron-up'}
            </i>
          </button>
        </div>
        {legendOpen && (
          <div className="space-y-1">
            {[
              { key: 'good', color: '#10B981', glow: '#10B98188', label: 'Good (≥75)' },
              { key: 'warning', color: '#F59E0B', glow: '#F59E0B88', label: 'Fair (50-74)' },
              { key: 'critical', color: '#DC2626', glow: '#DC262688', label: 'Critical (<50)' },
            ].map(({ key, color, glow, label }) => {
              const count = schools?.filter(s => s.health === key).length || 0;
              return (
                <button
                  key={key}
                  onClick={() => onToggleHealth(key)}
                  className={`flex items-center gap-2 w-full transition-all duration-150 text-left rounded px-1 py-0.5 ${
                    filterHealth[key] !== false
                      ? 'opacity-100 hover:bg-white/[0.03]'
                      : 'opacity-40 hover:opacity-60'
                  }`}
                  aria-pressed={filterHealth[key] !== false}
                >
                  <div
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: color, boxShadow: `0 0 6px ${glow}` }}
                  ></div>
                  <span className="text-[10px] text-text-secondary font-medium flex-1">{label}</span>
                  <span className="text-[9px] font-medium tabular-nums text-text-muted">
                    {count}
                  </span>
                  {/* Quick mini-bar */}
                  <div className="w-10 h-1 rounded-full bg-surface-hover overflow-hidden hidden sm:block">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (count / Math.max(schools?.length || 1, 1)) * 100)}%`,
                        background: color,
                        opacity: filterHealth[key] !== false ? 0.6 : 0.2,
                      }}
                    ></div>
                  </div>
                </button>
              );
            })}
            {/* Divider with choropleth hint */}
            <div className="pt-1.5 mt-1.5 border-t border-surface-border-divider">
              <span className="text-[8px] text-text-muted block leading-tight">
                <span className="opacity-60">Constituency choropleth:</span>
              </span>
              <div className="flex items-center gap-1 mt-1">
                {[
                  { label: '≥75', color: '#10B981' },
                  { label: '50-74', color: '#F59E0B' },
                  { label: '25-49', color: '#F97316' },
                  { label: '<25', color: '#DC2626' },
                ].map(s => (
                  <div key={s.label} className="flex items-center gap-1">
                    <div className="w-2 h-2 rounded-sm" style={{ background: s.color, opacity: 0.4 }}></div>
                    <span className="text-[7px] text-text-muted">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
