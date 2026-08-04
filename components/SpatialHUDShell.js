/* KEDIS Spatial HUD Shell — main layout with full-screen map + floating widget zones.
 * The map IS the application (~90% screen). All UI floats as lightweight HUD elements.
 * Every widget: draggable, dockable, minimizable, expandable, hideable, magnetic snap.
 *
 * NOTE: FloatingWidget is defined in components/FloatingWidget.js (loaded after this
 * file in the build entry). This file only provides the shell layout.
 */
const { useState, useEffect, useRef, useCallback, useMemo } = React;

const WIDGET_ZONES = {
  topLeft: { x: 16, y: 16, gravity: 'top-left' },
  topRight: { x: 16, y: 16, gravity: 'top-right' },
  left: { x: 16, y: 120, gravity: 'left', stack: true, gap: 12 },
  right: { x: 16, y: 120, gravity: 'right', stack: true, gap: 12 },
  bottomLeft: { x: 16, y: 16, gravity: 'bottom-left' },
  bottomCenter: { x: 'center', y: 16, gravity: 'bottom-center' },
  bottomRight: { x: 16, y: 16, gravity: 'bottom-right' },
};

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
  const LS_KEY = `kedis.hud.${id}`;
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

function SpatialHUDShell({ children, mapElement }) {
  return (
    <div className="h-screen w-screen relative overflow-hidden bg-surface-deepest">
      {mapElement}
      <div className="absolute inset-0 z-[5] pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, transparent 40%, var(--map-vignette) 100%)' }}></div>
      <div className="absolute inset-0 z-[10] pointer-events-auto" style={{ overflow: 'hidden' }}>
        {children}
      </div>
    </div>
  );
}

window.SpatialHUDShell = SpatialHUDShell;
