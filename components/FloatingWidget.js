/* KEDIS FloatingWidget — reusable draggable/dockable/minimizable/hideable HUD panel.
 * Every widget can be: dragged, docked (magnetic snap), minimized, expanded, hidden.
 * State persists in localStorage per widget id.
 */
const { useState, useEffect, useRef, useCallback } = React;

const SNAP_THRESHOLD = 18;
const DOCK_ZONES = [
  { name: 'left', test: (x, w, vw) => x < SNAP_THRESHOLD, anchor: { left: 16 } },
  { name: 'right', test: (x, w, vw) => vw - (x + w) < SNAP_THRESHOLD, anchor: { right: 16 } },
  { name: 'top', test: (x, y) => y < SNAP_THRESHOLD, anchor: { top: 16 } },
  { name: 'bottom', test: (x, y, vw, vh) => vh - (y + 120) < SNAP_THRESHOLD, anchor: { bottom: 16 } },
  { name: 'top-left', test: (x, y) => x < SNAP_THRESHOLD && y < SNAP_THRESHOLD, anchor: { left: 16, top: 16 } },
  { name: 'top-right', test: (x, y, vw) => vw - (x + 1) < SNAP_THRESHOLD && y < SNAP_THRESHOLD, anchor: { right: 16, top: 16 } },
  { name: 'bottom-left', test: (x, y, vw, vh) => x < SNAP_THRESHOLD && vh - (y + 120) < SNAP_THRESHOLD, anchor: { left: 16, bottom: 16 } },
  { name: 'bottom-right', test: (x, y, vw, vh) => vw - (x + 1) < SNAP_THRESHOLD && vh - (y + 120) < SNAP_THRESHOLD, anchor: { right: 16, bottom: 16 } },
];

function useWidgetState(id, defaults = {}) {
  const LS_KEY = `kedis.hud.v2.${id}`;
  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      if (saved) return { ...defaults, ...saved };
    } catch {}
    return defaults;
  });

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch {}
  }, [state, LS_KEY]);

  return [state, setState];
}

function useDrag(ref, { onSnap, disabled = false, handleSelector = '[data-drag-handle]' } = {}) {
  const dragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0, offX: 0, offY: 0 });

  useEffect(() => {
    if (disabled) return;
    const el = ref.current;
    if (!el) return;

    const onMouseDown = (e) => {
      if (e.target.closest('button,input,select,textarea,[data-nodrag]')) return;
      if (!e.target.closest(handleSelector)) return;
      dragging.current = true;
      const rect = el.getBoundingClientRect();
      dragStart.current = {
        x: rect.left,
        y: rect.top,
        offX: e.clientX - rect.left,
        offY: e.clientY - rect.top,
      };
      el.style.transition = 'none';
      el.classList.add('dragging');
    };

    const onMouseMove = (e) => {
      if (!dragging.current) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const elW = el.offsetWidth;
      const elH = el.offsetHeight;
      let x = e.clientX - dragStart.current.offX;
      let y = e.clientY - dragStart.current.offY;

      x = Math.max(0, Math.min(x, vw - Math.min(elW, 100)));
      y = Math.max(0, Math.min(y, vh - 48));

      let snapped = false;
      for (const zone of DOCK_ZONES) {
        if (zone.test(x, elW, vw, vh)) {
          if (zone.anchor.left !== undefined) x = zone.anchor.left;
          if (zone.anchor.right !== undefined) x = vw - elW - zone.anchor.right;
          if (zone.anchor.top !== undefined) y = zone.anchor.top;
          if (zone.anchor.bottom !== undefined) y = vh - elH - zone.anchor.bottom;
          snapped = true;
          break;
        }
      }

      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';

      if (snapped && onSnap) onSnap(x, y, elW, elH);
    };

    const onMouseUp = () => {
      if (!dragging.current) return;
      dragging.current = false;
      const el = ref.current;
      if (el) {
        el.style.transition = 'left 300ms cubic-bezier(0.4,0,0.2,1), top 300ms cubic-bezier(0.4,0,0.2,1)';
        el.classList.remove('dragging');
      }
    };

    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    el.addEventListener('touchstart', onMouseDown, { passive: true });
    window.addEventListener('touchmove', onMouseMove, { passive: true });
    window.addEventListener('touchend', onMouseUp);

    return () => {
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      el.removeEventListener('touchstart', onMouseDown);
      window.removeEventListener('touchmove', onMouseMove);
      window.removeEventListener('touchend', onMouseUp);
    };
  }, [disabled, handleSelector, onSnap, ref]);
}

function FloatingWidget({ id, title, icon = 'icon-activity', accent = 'text-cyan-400', children, zone = 'right', defaultSize = { w: 320, h: 420 }, minimized: initialMin = false, onHide }) {
  const ref = useRef(null);
  const [min, setMin] = useState(initialMin);
  const [hidden, setHidden] = useState(false);
  const [size, setSize] = useState(defaultSize);
  const [docked, setDocked] = useState(null);
  const [zIndex, setZIndex] = useState(50);

  const [savedState, setSavedState] = useWidgetState(id, { pos: null, size: defaultSize, min: !!initialMin, hidden: false, docked: null });
  useEffect(() => {
    if (savedState.pos) {
      ref.current.style.left = `${savedState.pos.x}px`;
      ref.current.style.top = `${savedState.pos.y}px`;
    }
    if (savedState.size) setSize(savedState.size);
    if (savedState.min !== undefined) setMin(savedState.min);
    if (savedState.hidden) setHidden(savedState.hidden);
    if (savedState.docked) setDocked(savedState.docked);
  }, []);

  const persist = useCallback((patch) => {
    setSavedState(s => ({ ...s, ...patch }));
  }, [setSavedState]);

  useDrag(ref, {
    handleSelector: '[data-drag-handle]',
    onSnap: (x, y, w, h) => {
      const vw = window.innerWidth, vh = window.innerHeight;
      let newDock = null;
      if (x <= SNAP_THRESHOLD) newDock = 'left';
      else if (vw - (x + w) <= SNAP_THRESHOLD) newDock = 'right';
      if (y <= SNAP_THRESHOLD) newDock = newDock ? `${newDock}-top` : 'top';
      else if (vh - (y + h) <= SNAP_THRESHOLD) newDock = newDock ? `${newDock}-bottom` : 'bottom';
      setDocked(newDock);
      persist({ pos: { x, y }, docked: newDock });
      try { if (newDock) window.dispatchEvent(new CustomEvent('kedis-widget-dock')); } catch (_) {}
    },
  });

  const bringToFront = useCallback(() => setZIndex(z => z + 1), []);

  const handleWiden = useCallback(() => {
    setSize(s => ({ ...s, w: Math.min(420, s.w + 40) }));
    persist({ size: { ...size, w: Math.min(420, size.w + 40) } });
  }, [persist, size]);

  const handleNarrow = useCallback(() => {
    setSize(s => ({ ...s, w: Math.max(240, s.w - 40) }));
    persist({ size: { ...size, w: Math.max(240, size.w - 40) } });
  }, [persist, size]);

  const handleMinToggle = useCallback(() => {
    setMin(m => { const next = !m; persist({ min: next }); try { window.dispatchEvent(new CustomEvent('kedis-widget-toggle', { detail: { id, opened: !next } })); } catch (_) {} return next; });
  }, [persist, id]);

  const handleHide = useCallback(() => {
    setHidden(true);
    onHide?.();
    persist({ hidden: true });
    try { window.dispatchEvent(new CustomEvent('kedis-widget-toggle', { detail: { id, opened: false } })); } catch (_) {}
  }, [onHide, persist, id]);

  if (hidden) return null;

  const style = {
    zIndex,
    width: min ? 'auto' : size.w,
    maxWidth: 'min(96vw, 420px)',
    minWidth: min ? 'auto' : 200,
    left: savedState.pos?.x,
    top: savedState.pos?.y,
    right: docked?.includes('right') ? 16 : (docked ? 'auto' : undefined),
    bottom: docked?.includes('bottom') ? 16 : (docked ? 'auto' : undefined),
    transform: min && savedState.pos ? 'scale(1)' : undefined,
    boxShadow: '0 24px 70px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.02) inset',
  };

  const headerStyle = {
    background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%)',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
  };

  return (
    <div
      ref={ref}
      className={`fixed pointer-events-auto transition-[left,top,width,height,opacity,transform] duration-300 ease-out ${min ? 'minimized' : ''} ${docked ? `docked-${docked}` : ''}`}
      style={style}
      onMouseDown={bringToFront}
      onTouchStart={bringToFront}
    >
      <div className="clay-panel overflow-hidden" data-drag-handle style={headerStyle}>
        <div className={`flex items-center gap-2 px-3 ${min ? 'py-2 rounded-xl' : 'py-2.5'} select-none cursor-grab active:cursor-grabbing`}>
          <i className={`${icon} ${accent} text-xs`}></i>
          <span className="text-[9px] font-bold tracking-[0.18em] text-text-secondary uppercase flex-1 truncate">{title}</span>
          {!min && (
            <>
              <button onClick={handleWiden}
                className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all" aria-label="Widen" title="Widen"><i className="icon-maximize text-[10px]"></i></button>
              <button onClick={handleNarrow}
                className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all" aria-label="Narrow" title="Narrow"><i className="icon-minimize-2 text-[10px]"></i></button>
            </>
          )}
          <button onClick={handleMinToggle}
            className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all" aria-label={min ? 'Expand' : 'Minimize'}><i className={`icon-chevron-down text-[10px] transition-transform duration-200 ${min ? '' : 'rotate-180'}`}></i></button>
          <button onClick={handleHide}
            className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-red-400 hover:bg-red-500/10 transition-all" aria-label="Hide window"><i className="icon-x text-[10px]"></i></button>
        </div>

        {!min && (
          <div className="kedis-scroll max-h-[calc(100vh-200px)] overflow-y-auto" style={{ minHeight: '2px' }}>
            <div style={{ minHeight: '2px' }}>{children}</div>
            <div data-nodrag className="h-3 cursor-nsew-resize flex items-center justify-center text-text-tertiary hover:text-cyan-400" onMouseDown={e => {
              e.stopPropagation();
              const startW = ref.current?.offsetWidth || size.w;
              const startH = ref.current?.offsetHeight || size.h;
              const startX = e.clientX;
              const startY = e.clientY;
              const onMove = e => {
                setSize({ w: Math.max(240, Math.min(420, startW + e.clientX - startX)), h: Math.max(200, Math.min(vh - 100, startH + e.clientY - startY)) });
              };
              const onUp = () => { persist({ size }); window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
              window.addEventListener('mousemove', onMove);
              window.addEventListener('mouseup', onUp);
            }}>
              <i className="icon-grip text-[10px]"></i>
            </div>
          </div>
        )}
      </div>

      <style jsx>{`
        .clay-panel {
          background: var(--clay-bg);
          border: 1px solid var(--clay-border);
          border-radius: var(--radius-xl);
          box-shadow: var(--clay-shadow);
          position: relative;
        }
        .clay-panel::before {
          content: '';
          position: absolute;
          top: 1px;
          left: 10%;
          right: 10%;
          height: 1px;
          border-radius: 999px;
          background: var(--clay-highlight);
          opacity: 0.35;
          pointer-events: none;
        }
        .dragging { box-shadow: 0 0 0 2px rgba(34,211,238,0.4), 0 32px 80px rgba(0,0,0,0.6) !important; }
        .minimized .clay-panel { border-radius: var(--radius-xl); }
        .kedis-scroll { overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
        .kedis-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
        .kedis-scroll::-webkit-scrollbar-track { background: transparent; }
        .kedis-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.06); border-radius: 4px; }
        @media (prefers-reduced-motion: reduce) {
          .fixed { transition-duration: 0.01ms !important; }
        }
      `}</style>
    </div>
  );
}

window.FloatingWidget = FloatingWidget;