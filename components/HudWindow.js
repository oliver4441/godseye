/* KEDIS HudWindow — draggable / dockable / resizable floating glass window.
 * Wraps any content in a heads-up display panel that can be:
 *   - dragged freely
 *   - magnetically snapped to left/right/bottom screen edges
 *   - collapsed to a floating title chip (minimized)
 *   - hidden
 * State (position, snap, size) persists per id in localStorage.
 * No emojis — lucide icon classes only.
 */
const { useState, useEffect, useRef, useCallback } = React;

function HudWindow({
  id,           // unique persistence key
  title,        // header label
  icon = 'icon-activity', // lucide icon class
  accent = 'text-cyan-400',
  defaultAnchor = 'left', // left | right
  defaultX = null,        // px from left
  defaultY = null,        // px from top
  z = 50,
  draggable = true,
  resizable = false,
  minimized: initialMin = false,
  className = '',
  children,
  right = false,   // start anchored to right edge
  width = 260,
  onHide,
}) {
  const LS_KEY = `kedis.hud.${id}`;
  const [min, setMin] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [pos, setPos] = useState(null);      // {x, y} once free-dragged; null = anchored
  const [size, setSize] = useState({ w: width, h: null });
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const ref = useRef(null);
  const dragState = useRef(null);
  const applyMinState = useRef(null);

  /* Restore / persist state */
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      if (s) {
        if (s.pos) setPos(s.pos);
        if (s.size?.w) setSize(sz => ({ ...sz, w: s.size.w }));
        if (s.min !== undefined) setMin(s.min);
        if (s.hidden) setHidden(s.hidden);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ pos, min, hidden, size })); } catch {}
  }, [pos, min, hidden, size]);

  /* Keep internal minimized in sync with external control (VIA manage_widgets) */
  useEffect(() => {
    if (applyMinState.current !== null) return;
    if (initialMin !== undefined) setMin(initialMin);
  }, [initialMin]);

  /* Drag with edge magnetic snapping */
  const onPickDown = useCallback(e => {
    if (!draggable) return;
    // Ignore if starting on a control button
    if (e.target.closest('button,input,select,textarea,[data-nodrag]')) return;
    setDragging(true);
    const rect = ref.current.getBoundingClientRect();
    dragState.current = {
      offX: e.clientX - rect.left,
      offY: e.clientY - rect.top,
      startX: rect.left,
      startY: rect.top,
    };
  }, [draggable]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = e => {
      const s = dragState.current;
      const w = window.innerWidth, h = window.innerHeight;
      const elW = ref.current?.offsetWidth || 260;
      let x = e.clientX - s.offX;
      let y = e.clientY - s.offY;
      // Magnetic snap to edges / centre bottom
      const SNAP = 14;
      if (Math.abs(x) < SNAP) x = 0;                                   // left edge
      else if (Math.abs(w - (x + elW)) < SNAP) x = w - elW;            // right edge
      if (Math.abs(h - (y + 120)) < SNAP) y = h - 120;                  // bottom
      y = Math.max(0, Math.min(y, h - 48));                             // keep header reachable
      setPos({ x, y });
    };
    const onUp = () => setDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [dragging]);

  if (hidden) return null;

  const anchored = !dragging && !pos && !min;
  const style = {
    zIndex: z,
    width: min ? 'auto' : size.w,
    maxWidth: 'min(96vw, 360px)',
  };
  if (pos) { style.left = pos.x; style.top = pos.y; }
  else if (right) style.right = anchored ? 12 : undefined;
  else style.left = anchored ? 12 : undefined;
  if (!right && !anchored && !pos && !min) style.top = 80;
  if (anchored && !pos && defaultY != null) style.top = defaultY; // honor custom anchor Y (both sides)

  return (
    <div
      ref={ref}
      className={`fixed ${dragging || resizing ? '' : 'transition-[left,top,width,opacity,transform] duration-300 ease-out'} ${className}`}
      style={{
        ...style,
        transform: min && pos ? 'scale(1)' : undefined,
        boxShadow: '0 24px 70px rgba(0,0,0,0.5)',
      }}
    >
      <div
        className={`clay-panel overflow-hidden ${dragging ? 'ring-1 ring-cyan-400/40' : ''}`}
        onMouseDown={onPickDown}
      >
        {/* Header — always visible (even minimized, as a floating chip) */}
        <div className={`flex items-center gap-2 px-3 ${min ? 'py-2 rounded-xl' : 'py-2.5 border-b border-surface-border-divider'} select-none cursor-grab active:cursor-grabbing`}>
          <i className={`${icon} ${accent} text-xs`}></i>
          <span className="text-[9px] font-bold tracking-[0.18em] text-text-secondary uppercase flex-1 truncate">{title}</span>
          <button
            onClick={() => setMin(m => !m)}
            className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all"
            aria-label={min ? 'Expand' : 'Minimize'}
          ><i className={`icon-chevron-down text-[10px] transition-transform duration-200 ${min ? '' : 'rotate-180'}`}></i></button>
          <button
            onClick={() => { setHidden(true); onHide?.(); }}
            className="w-5 h-5 rounded-md flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-all"
            aria-label="Hide window"
          ><i className="icon-x text-[10px]"></i></button>
        </div>

        {/* Body */}
        {!min && (
          <div className="kedis-scroll max-h-[calc(100vh-180px)] overflow-y-auto">
            <div style={{ minHeight: '2px' }}>{children}</div>
            {/* Resize handle */}
            {resizable && (
              <div
                data-nodrag
                onMouseDown={e => {
                  e.stopPropagation();
                  setResizing(true);
                  const rect = ref.current.getBoundingClientRect();
                  dragState.current = { startW: rect.width, startX: e.clientX };
                }}
                className="h-3 cursor-nwse-resize flex items-center justify-center text-text-tertiary hover:text-cyan-400"
              >
                <i className="icon-grip-horizontal text-[10px]"></i>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Resize listener */}
      {resizing && <ResizeTracker ref={ref} onResize={dw => setSize(s => ({ ...s, w: Math.max(200, s.w + dw) }))} onDone={() => setResizing(false)} />}
    </div>
  );
}

function ResizeTracker({ onResize, onDone }) {
  useEffect(() => {
    const onMove = e => onResize(e.movementX);
    const onUp = () => onDone();
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);
  return null;
}

window.HudWindow = HudWindow;