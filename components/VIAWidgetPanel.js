/* KEDIS — Whiteboard widget panel.
 * VIA-controlled replacement for the left/right dashboard panels. Rendered by
 * app.js when VIA has set panel content (kedis-widget-update / set_panel tool).
 */

function VIAWidgetPanel({ side = 'left', content = {}, onReset, minimized = false }) {
  const [expanded, setExpanded] = React.useState(!minimized);

  /* VIA manage_widgets minimize/maximize drive this panel's collapsed state */
  React.useEffect(() => setExpanded(!minimized), [minimized]);
  const position = side === 'right'
    ? 'hidden sm:block fixed right-3 sm:right-4 top-16 sm:top-20 z-[50] w-[260px] sm:w-[280px] pointer-events-auto'
    : 'hidden sm:block fixed left-3 sm:left-4 top-16 sm:top-20 z-[50] w-[240px] pointer-events-auto';
  const titles = {
    school: 'School Twin',
    images: 'Web Evidence',
    pois: 'Points of Interest',
    distance: 'Distance',
    location: 'My Location',
    text: 'VIA Note',
  };
  return (
    <div className={position}>
      <div className="clay-panel overflow-hidden transition-all duration-300">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-surface-border-divider">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse"></span>
            <span className="text-[9px] font-bold tracking-[0.18em] text-text-secondary uppercase">{titles[content.kind] || 'VIA Widget'}</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={onReset} className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all" title="Restore default panel" aria-label="Restore default panel">
              <i className="icon-rotate-ccw text-[10px]"></i>
            </button>
            <button onClick={() => setExpanded(e => !e)} className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all" aria-label="Collapse">
              <i className={`icon-chevron-down text-[10px] transition-transform duration-200 ${expanded ? '' : 'rotate-180'}`}></i>
            </button>
          </div>
        </div>
        {expanded && <div className="max-h-[420px] overflow-y-auto scrollbar-thin"><WidgetContent content={content} /></div>}
      </div>
    </div>
  );
}

window.VIAWidgetPanel = VIAWidgetPanel;
