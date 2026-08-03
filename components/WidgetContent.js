/* KEDIS — Whiteboard widget content renderer.
 * Renders VIA-driven panel content (from set_panel / kedis-widget-update) by kind:
 * school (mini digital twin), images (public web evidence), pois, distance, location, text.
 */

function viaWidgetMap() { return window.kedisMapController || window.godseyeMapController; }

function viaWidgetHealth(health) {
  const map = {
    good: ['text-emerald-300', 'bg-emerald-500/15', 'border-emerald-500/30'],
    warning: ['text-amber-300', 'bg-amber-500/15', 'border-amber-500/30'],
    critical: ['text-red-300', 'bg-red-500/15', 'border-red-500/30'],
  };
  return map[health] || ['text-slate-300', 'bg-slate-500/15', 'border-slate-500/30'];
}

function WidgetSchool({ content }) {
  const cls = viaWidgetHealth(content.health);
  const score = Number(content.score);
  const hasScore = Number.isFinite(score);
  const hasCoords = Number.isFinite(Number(content.lat)) && Number.isFinite(Number(content.lng));
  return (
    <div className="p-3 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[9px] text-text-tertiary uppercase tracking-wider">Digital Twin</div>
          <div className="text-[13px] font-bold text-text-primary leading-tight truncate">{content.name || 'School'}</div>
          {content.constituency && <div className="text-[9px] text-text-tertiary">{content.constituency} Constituency</div>}
        </div>
        <span className={`px-1.5 py-0.5 rounded-md text-[8px] font-bold uppercase tracking-wider border shrink-0 ${cls.join(' ')}`}>{content.health || '—'}</span>
      </div>
      {hasScore && (
        <div>
          <div className="flex justify-between text-[9px] text-text-tertiary mb-1"><span>Health Score</span><span className="font-mono text-text-primary">{score}/100</span></div>
          <div className="h-1.5 rounded-full bg-surface-elevated overflow-hidden">
            <div className={`h-full ${content.health === 'critical' ? 'bg-red-400' : content.health === 'warning' ? 'bg-amber-400' : 'bg-emerald-400'}`}
                 style={{ width: `${Math.max(0, Math.min(100, score))}%` }}></div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        {[['Students', content.students], ['Teachers', content.teachers], ['Ratio', content.ratio != null ? content.ratio : '—']].map(([l, v]) => (
          <div key={l} className="px-2 py-1.5 rounded-lg clay-btn text-center">
            <div className="text-[8px] text-text-tertiary uppercase tracking-wider">{l}</div>
            <div className="text-[11px] font-bold font-mono text-text-primary">{v}</div>
          </div>
        ))}
      </div>
      {hasCoords && (
        <div className="text-[9px] text-text-tertiary font-mono">Lat {Number(content.lat).toFixed(5)} · Lng {Number(content.lng).toFixed(5)}</div>
      )}
      {content.description && <div className="text-[9px] text-text-secondary leading-relaxed line-clamp-3">{content.description}</div>}
      <div className="flex gap-1.5">
        <button
          onClick={() => { const m = viaWidgetMap(); if (m) m.flyTo ? m.flyTo({ lat: content.lat, lng: content.lng, zoom: 15 }) : m.selectSchool && m.selectSchool(content.schoolId); }}
          className="clay-btn flex-1 px-2 py-1.5 rounded-lg text-[9px] font-semibold text-blue-300">Center on map</button>
        <a href={`/school.html?id=${encodeURIComponent(content.schoolId || '')}`}
           className="clay-btn flex-1 px-2 py-1.5 rounded-lg text-[9px] font-semibold text-center text-text-secondary">Full twin →</a>
      </div>
    </div>
  );
}

function WidgetImages({ content }) {
  const images = content.images || [];
  return (
    <div className="p-3 space-y-2.5">
      <div className="text-[9px] text-text-tertiary uppercase tracking-wider">Public Web Evidence</div>
      {(content.place || content.schoolName) && <div className="text-[11px] font-semibold text-text-primary truncate">{content.place || content.schoolName}</div>}
      {content.placeType && <div className="text-[8px] text-text-tertiary uppercase tracking-wider">{content.placeType}</div>}
      {images.length ? (
        <div className="grid grid-cols-3 gap-1.5">
          {images.slice(0, 9).map((img, i) => (
            <a key={i} href={img.url} target="_blank" rel="noreferrer"
               className="block aspect-square rounded-lg overflow-hidden border border-surface-border-medium hover:border-blue-400/40 transition-colors"
               title={img.title || img.url}>
              <img src={img.url} alt={img.title || 'public image'} loading="lazy" className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      ) : (
        <div className="text-[10px] text-text-muted">No public images found.</div>
      )}
      {(content.sources || []).length > 0 && (
        <div className="space-y-1">
          <div className="text-[8px] text-text-tertiary uppercase tracking-wider">Sources</div>
          {content.sources.slice(0, 4).map((s, i) => (
            <a key={i} href={s.url} target="_blank" rel="noreferrer" className="block text-[9px] text-blue-300 truncate">↗ {s.title || s.url}</a>
          ))}
        </div>
      )}
      {content.error && <div className="text-[9px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2">{content.error}</div>}
    </div>
  );
}

function WidgetPois({ content }) {
  const pois = content.pois || [];
  const schoolsNearby = content.schoolsNearby || [];
  return (
    <div className="p-3 space-y-2">
      <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{content.title || 'Points of Interest'}</div>
      {pois.length ? pois.map((p, i) => (
        <button key={i} onClick={() => viaWidgetMap()?.flyTo?.({ lat: p.lat, lng: p.lng, zoom: 15 })}
                className="clay-btn w-full text-left px-2.5 py-2 rounded-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-medium text-text-primary truncate">{p.name}</span>
            {p.distanceKm != null && <span className="text-[8px] text-text-tertiary font-mono shrink-0">{p.distanceKm} km</span>}
          </div>
          <div className="text-[8px] text-text-tertiary uppercase tracking-wider mt-0.5">{p.type || p.category || 'point'}</div>
        </button>
      )) : (
        <div className="text-[10px] text-text-muted">No POIs found nearby.</div>
      )}
      {schoolsNearby.length > 0 && (
        <>
          <div className="text-[8px] text-text-tertiary uppercase tracking-wider pt-1">Schools nearby</div>
          {schoolsNearby.map((s, i) => (
            <div key={i} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface-elevated">
              <span className="text-[10px] text-text-primary truncate">{s.name}</span>
              <span className={`text-[8px] font-mono shrink-0 ${s.health === 'critical' ? 'text-red-300' : s.health === 'warning' ? 'text-amber-300' : 'text-emerald-300'}`}>{s.distanceKm} km</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function WidgetMapillary({ content }) {
  const images = content.images || [];
  const fmtDate = ts => {
    if (!ts) return '';
    try { return new Date(ts).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }); } catch { return ''; }
  };
  return (
    <div className="p-3 space-y-2.5">
      <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{content.title || 'Street-Level Imagery'}</div>
      {(content.place || content.schoolName) && <div className="text-[11px] font-semibold text-text-primary truncate">{content.place || content.schoolName}</div>}
      {content.note && <div className="text-[9px] text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2">{content.note}</div>}
      {images.length ? (
        <div className="grid grid-cols-2 gap-1.5">
          {images.map((img, i) => (
            <a key={i} href={img.viewerUrl || img.embedUrl || '#'} target="_blank" rel="noreferrer"
               className="block rounded-lg overflow-hidden border border-surface-border-medium hover:border-violet-400/50 transition-colors relative group"
               title={`Mapillary image ${img.id}`}>
              {img.thumb ? <img src={img.thumb} alt={`Mapillary street imagery ${img.id}`} loading="lazy" className="w-full aspect-[4/3] object-cover" /> : (
                <div className="w-full aspect-[4/3] grid place-items-center text-[18px] bg-surface-elevated">📷</div>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-1.5 py-1 bg-black/55 backdrop-blur-sm">
                {img.isPano ? <span className="text-[8px] text-violet-300 font-semibold">360°</span> : <span />}
                <span className="text-[8px] text-text-muted font-mono">{fmtDate(img.capturedAt)}</span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="text-[10px] text-text-muted">No Mapillary imagery found near this point.</div>
      )}
      <div className="text-[8px] text-text-tertiary">📷 Imagery captured by Mapillary contributors — external evidence, not official KEDIS data.</div>
      {content.lat != null && (
        <button onClick={() => viaWidgetMap()?.flyTo?.({ lat: content.lat, lng: content.lng, zoom: 16 })}
                className="clay-btn w-full px-2 py-1.5 rounded-lg text-[9px] font-semibold text-violet-300">Center on map</button>
      )}
    </div>
  );
}

function WidgetSpatial({ content }) {
  const items = content.items || [];
  const op = content.op || '';
  const healthColor = h => h === 'critical' ? 'text-red-300' : h === 'warning' ? 'text-amber-300' : 'text-emerald-300';
  return (
    <div className="p-3 space-y-2">
      <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{content.title || 'Spatial Analysis'}</div>
      {(content.op === 'attachment' && content.school) && (
        <div className="text-[11px] font-semibold text-text-primary truncate">{content.school.name}</div>
      )}
      {(op === 'attachment' || op === 'land') && (
        <div className="grid grid-cols-3 gap-1.5">
          {op === 'attachment' && (
            <>
              <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
                <div className="text-[13px] font-bold text-text-primary">{content.schoolsInside ?? 0}</div>
                <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Schools</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
                <div className="text-[13px] font-bold text-text-primary">{content.facilitiesInside ?? 0}</div>
                <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Facilities</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
                <div className="text-[13px] font-bold text-text-primary">{content.areaKm2 ?? 0}</div>
                <div className="text-[7px] text-text-tertiary uppercase tracking-wider">km² area</div>
              </div>
            </>
          )}
          {op === 'land' && (
            <>
              <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
                <div className="text-[13px] font-bold text-text-primary">{content.buildings ?? 0}</div>
                <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Buildings</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
                <div className="text-[13px] font-bold text-text-primary">{content.builtUpHectares ?? 0}</div>
                <div className="text-[7px] text-text-tertiary uppercase tracking-wider">ha built</div>
              </div>
              <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
                <div className="text-[13px] font-bold text-text-primary">{(content.builtUpM2 ?? 0).toLocaleString()}</div>
                <div className="text-[7px] text-text-tertiary uppercase tracking-wider">m² built</div>
              </div>
            </>
          )}
        </div>
      )}
      {(op === 'attachment' && content.population) && (
        <div className="text-[9px] text-text-muted bg-surface-elevated rounded-lg px-2 py-1.5">
          👥 Ward population ≈ {Math.round(content.population.population).toLocaleString()} ({content.population.year}) · density {content.population.densityKm2?.toFixed(0)}/km²
        </div>
      )}
      {content.bySubcounty && Object.keys(content.bySubcounty).length > 0 && (
        <div className="space-y-1">
          <div className="text-[8px] text-text-tertiary uppercase tracking-wider">By subcounty</div>
          {Object.entries(content.bySubcounty).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between px-2 py-1 rounded-lg bg-surface-elevated">
              <span className="text-[10px] text-text-primary truncate">{k}</span>
              <span className="text-[9px] font-mono text-text-muted shrink-0">{v}</span>
            </div>
          ))}
        </div>
      )}
      {content.byType && Object.keys(content.byType).length > 0 && (
        <div className="space-y-1">
          <div className="text-[8px] text-text-tertiary uppercase tracking-wider">By type</div>
          {Object.entries(content.byType).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between px-2 py-1 rounded-lg bg-surface-elevated">
              <span className="text-[10px] text-text-primary truncate">{k}</span>
              <span className="text-[9px] font-mono text-text-muted shrink-0">{v}</span>
            </div>
          ))}
        </div>
      )}
      {content.total != null && (
        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-surface-elevated">
          <span className="text-[10px] text-text-primary">Total</span>
          <span className="text-[10px] font-mono text-cyan-300 font-semibold">{content.total.toLocaleString()}</span>
        </div>
      )}
      {items.length ? (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {items.map((it, i) => (
            <div key={i} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface-elevated">
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-text-primary truncate">{it.name}</div>
                <div className="text-[8px] text-text-tertiary uppercase tracking-wider truncate">
                  {it.type || 'point'}{it.sub ? ` · ${it.sub}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {it.health && <span className={`text-[8px] font-semibold ${healthColor(it.health)}`}>●</span>}
                {it.distanceKm != null && <span className="text-[8px] text-text-tertiary font-mono">{it.distanceKm} km</span>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-[10px] text-text-muted">No results.</div>
      )}
      {content.note && <div className="text-[9px] text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2">{content.note}</div>}
      {['attachment', 'land', 'facilities', 'underserved'].includes(op) && (
        <div className="text-[8px] text-text-tertiary">
          ⚙ {content.engine === 'postgis' ? 'PostGIS engine' : 'pure-SQL engine'}
        </div>
      )}
    </div>
  );
}

function WidgetPopulation({ content }) {
  const fmt = n => n == null ? '—' : Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
  const fmtD = n => n == null ? '—' : Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 });
  if (content.op === 'pending') {
    return (
      <div className="p-3 space-y-2">
        <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{content.title || 'Population'}</div>
        <div className="rounded-lg px-2 py-2 text-center bg-surface-elevated">
          <div className="text-[11px] text-amber-300">⏳ WorldPop is computing this area…</div>
          <div className="text-[9px] text-text-tertiary mt-1">{content.note || 'Check back in a minute or two.'}</div>
          {content.taskid && <div className="text-[8px] font-mono text-text-muted mt-1 truncate">{content.taskid}</div>}
        </div>
      </div>
    );
  }
  if (content.op === 'choropleth') {
    const units = content.units || [];
    const maxD = Math.max(1, ...units.map(u => Number(u.densityKm2) || 0));
    const sorted = [...units].sort((a, b) => (Number(b.densityKm2) || 0) - (Number(a.densityKm2) || 0));
    return (
      <div className="p-3 space-y-2">
        <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{content.title || 'Population density — Kericho'}</div>
        <div className="grid grid-cols-3 gap-1.5">
          <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
            <div className="text-[13px] font-bold text-text-primary">{units.length}</div>
            <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Subcounties</div>
          </div>
          <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
            <div className="text-[13px] font-bold text-text-primary">{units.filter(u => u.population != null).length}</div>
            <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Loaded</div>
          </div>
          <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
            <div className="text-[13px] font-bold text-amber-300">{(content.pending || []).length}</div>
            <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Computing</div>
          </div>
        </div>
        <div className="space-y-1">
          {sorted.map(u => {
            const d = Number(u.densityKm2) || 0;
            return (
              <div key={u.id} className="rounded-lg px-2 py-1 bg-surface-elevated">
                <div className="flex justify-between text-[10px]">
                  <span className="text-text-primary truncate">{u.name}</span>
                  <span className="text-text-muted ml-2 shrink-0">{fmt(u.population)} · {fmtD(d)}/km²</span>
                </div>
                <div className="mt-1 h-1 rounded-full bg-surface-muted overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (d / maxD) * 100)}%`, background: 'linear-gradient(90deg,#fec44f,#ec7014,#cc4c02)' }} />
                </div>
              </div>
            );
          })}
          {(content.pending || []).length > 0 && (
            <div className="text-[9px] text-amber-300 px-1">Computing: {(content.pending || []).map(p => p.name).join(', ')} — ask again in a minute or seed with db/load_worldpop.js.</div>
          )}
        </div>
      </div>
    );
  }
  // unit
  return (
    <div className="p-3 space-y-2">
      <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{content.title || 'Population'}</div>
      <div className="text-[11px] font-semibold text-text-primary">{content.unit?.name || ''} <span className="text-[9px] text-text-muted font-normal">{content.unit?.level || ''}{content.cached ? ' · cached' : ''}</span></div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
          <div className="text-[13px] font-bold text-text-primary">{fmt(content.population)}</div>
          <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Population</div>
        </div>
        <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
          <div className="text-[13px] font-bold text-text-primary">{fmtD(content.densityKm2)}</div>
          <div className="text-[7px] text-text-tertiary uppercase tracking-wider">per km²</div>
        </div>
        <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
          <div className="text-[13px] font-bold text-text-primary">{fmtD(content.areaKm2)}</div>
          <div className="text-[7px] text-text-tertiary uppercase tracking-wider">km² area</div>
        </div>
        <div className="rounded-lg px-2 py-1.5 text-center bg-surface-elevated">
          <div className="text-[13px] font-bold text-text-primary">{content.year ?? '—'}</div>
          <div className="text-[7px] text-text-tertiary uppercase tracking-wider">Est. year</div>
        </div>
      </div>
      {Array.isArray(content.confidence95) && (
        <div className="text-[9px] text-text-tertiary">95% CI: {fmt(content.confidence95[0])} – {fmt(content.confidence95[1])}</div>
      )}
      <div className="text-[8px] text-text-muted">Source: {content.source || 'WorldPop'}</div>
    </div>
  );
}

function WidgetDistance({ content }) {
  const rows = [];
  if (content.distanceKm != null) rows.push(['Straight line', `${content.distanceKm} km`]);
  if (content.routeKm != null && content.routeKm !== content.distanceKm) rows.push(['Road route', `${content.routeKm} km`]);
  if (content.durationMin != null) rows.push(['Est. drive', `${content.durationMin} min`]);
  return (
    <div className="p-3 space-y-2">
      <div className="text-[9px] text-text-tertiary uppercase tracking-wider">{content.title || 'Distance'}</div>
      {content.from && content.to && (
        <div className="text-[9px] text-text-tertiary font-mono leading-relaxed">
          {Number(content.from.lat).toFixed(5)},{Number(content.from.lng).toFixed(5)}
          <span className="mx-1 text-text-muted">→</span>
          {Number(content.to.lat).toFixed(5)},{Number(content.to.lng).toFixed(5)}
        </div>
      )}
      <div className="space-y-1">
        {rows.map(([l, v]) => (
          <div key={l} className="flex items-center justify-between px-2.5 py-2 rounded-lg clay-btn">
            <span className="text-[9px] text-text-secondary">{l}</span>
            <span className="text-[11px] font-bold font-mono text-text-primary">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WidgetLocation({ content }) {
  const loc = content.location || (content.lat != null ? { lat: content.lat, lng: content.lng, accuracy: content.accuracy } : null);
  return (
    <div className="p-3 space-y-2">
      <div className="text-[9px] text-text-tertiary uppercase tracking-wider">Your Location</div>
      {loc ? (
        <>
          <div className="px-2.5 py-2 rounded-lg clay-btn font-mono text-[11px] text-text-primary">
            {Number(loc.lat).toFixed(5)}, {Number(loc.lng).toFixed(5)}
          </div>
          {Number.isFinite(Number(loc.accuracy)) && <div className="text-[9px] text-text-tertiary">Accuracy: ±{Math.round(Number(loc.accuracy))} m</div>}
          <button onClick={() => viaWidgetMap()?.flyTo?.({ lat: loc.lat, lng: loc.lng, zoom: 15 })}
                  className="clay-btn w-full px-2 py-1.5 rounded-lg text-[9px] font-semibold text-blue-300">Center map on me</button>
        </>
      ) : (
        <div className="text-[10px] text-text-muted">Location not enabled. Use the crosshair button in the top bar.</div>
      )}
    </div>
  );
}

function WidgetText({ content }) {
  return (
    <div className="p-3 space-y-2">
      {content.title && <div className="text-[11px] font-bold text-text-primary">{content.title}</div>}
      {content.body && <div className="text-[10px] text-text-secondary leading-relaxed whitespace-pre-wrap">{content.body}</div>}
      {Array.isArray(content.bullets) && content.bullets.length > 0 && (
        <ul className="space-y-1">
          {content.bullets.map((b, i) => (
            <li key={i} className="text-[10px] text-text-secondary flex gap-1.5"><span className="text-blue-400 shrink-0">•</span>{b}</li>
          ))}
        </ul>
      )}
      {!content.title && !content.body && !(Array.isArray(content.bullets) && content.bullets.length) && (
        <div className="text-[10px] text-text-muted">No content.</div>
      )}
    </div>
  );
}

function WidgetContent({ content = {} }) {
  const kind = content.kind || 'text';
  if (kind === 'school') return <WidgetSchool content={content} />;
  if (kind === 'images') return <WidgetImages content={content} />;
  if (kind === 'mapillary') return <WidgetMapillary content={content} />;
  if (kind === 'spatial') return <WidgetSpatial content={content} />;
  if (kind === 'population') return <WidgetPopulation content={content} />;
  if (kind === 'pois') return <WidgetPois content={content} />;
  if (kind === 'distance') return <WidgetDistance content={content} />;
  if (kind === 'location') return <WidgetLocation content={content} />;
  return <WidgetText content={content} />;
}

window.WidgetContent = WidgetContent;
