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
      {content.schoolName && <div className="text-[11px] font-semibold text-text-primary truncate">{content.schoolName}</div>}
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
  if (kind === 'pois') return <WidgetPois content={content} />;
  if (kind === 'distance') return <WidgetDistance content={content} />;
  if (kind === 'location') return <WidgetLocation content={content} />;
  return <WidgetText content={content} />;
}

window.WidgetContent = WidgetContent;
