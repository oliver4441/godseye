/* KEDIS Mobile Drawer — collapsible bottom-sheet for small screens */
const { useState, useRef, useCallback } = React;

function MobileDrawer({ title, icon, badge, badgeColor = 'bg-blue-400', children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [dragY, setDragY] = useState(0);
  const contentRef = useRef(null);
  const startYRef = useRef(null);
  const isDragging = useRef(false);

  const handleTouchStart = useCallback((e) => {
    startYRef.current = e.touches[0].clientY;
    isDragging.current = true;
  }, []);

  const handleTouchMove = useCallback((e) => {
    if (!isDragging.current || startYRef.current === null) return;
    const dy = e.touches[0].clientY - startYRef.current;
    if (open && dy > 0) setDragY(Math.min(dy, 200));
    else if (!open && dy < 0) setDragY(Math.max(dy, -200));
  }, [open]);

  const handleTouchEnd = useCallback(() => {
    isDragging.current = false;
    if (Math.abs(dragY) > 60) {
      setOpen(prev => !prev);
    }
    // clear drag after decision
    setDragY(0);
    startYRef.current = null;
  }, [dragY]);

  return (
    <div className="sm:hidden fixed bottom-0 left-0 right-0 z-[55] pointer-events-auto"
         style={{ transform: `translateY(${open ? dragY : dragY}px)` }}>
      {/* Handle bar */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 py-2 bg-slate-950/90 backdrop-blur-2xl border-t border-white/[0.08] rounded-t-2xl touch-manipulation"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        aria-expanded={open}
        aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`}
      >
        <div className="w-8 h-1 rounded-full bg-white/10"></div>
      </button>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950/90 backdrop-blur-2xl border-t border-white/[0.06]">
        <div className="flex items-center gap-2">
          {badge ? (
            <div className={`w-2 h-2 rounded-full ${badgeColor} animate-pulse`}></div>
          ) : (
            <i className={`${icon} text-xs text-slate-500`}></i>
          )}
          <span className="text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">{title}</span>
          {badge > 0 && (
            <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">{badge}</span>
          )}
        </div>
        <i className={`icon-chevron-up text-[10px] text-slate-500 transition-transform duration-200 ${open ? '' : 'rotate-180'}`}></i>
      </div>

      {/* Content */}
      <div
        ref={contentRef}
        className="bg-slate-950/90 backdrop-blur-2xl border-t border-white/[0.04] overflow-y-auto transition-all duration-300 ease-out"
        style={{
          maxHeight: open ? '50vh' : '0px',
          opacity: open ? 1 : 0,
        }}
      >
        <div className="p-3 space-y-2 max-h-[48vh] overflow-y-auto scrollbar-thin">
          {children}
        </div>
      </div>
    </div>
  );
}

window.MobileDrawer = MobileDrawer;
