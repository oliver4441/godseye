function SchoolTopbar({ schoolName, schoolId }) {
  return (
    <div className="h-16 bg-surface-elevated/90 backdrop-blur-md border-b border-surface-border fixed top-0 w-full z-50 flex items-center justify-between px-6" data-name="SchoolTopbar" data-file="components/SchoolTopbar.js">
      <div className="flex items-center space-x-4">
        <a href="/dashboard.html" className="flex items-center text-text-tertiary hover:text-text-primary transition-colors">
          <div className="icon-arrow-left mr-2"></div> Dashboard
        </a>
        <div className="w-px h-6 bg-surface-hover"></div>
        <span className="font-bold text-text-primary tracking-wider flex items-center">
          <img src="/assets/192.png" alt="KEDIS" className="w-5 h-5 object-contain mr-2" /> KEDIS
        </span>
        <div className="w-px h-6 bg-surface-hover"></div>
        <span className="text-sm text-text-secondary truncate max-w-[200px]">{schoolName || 'School Twin'}</span>
      </div>
      
      <div className="flex items-center space-x-2">
        <a
          href={`/field-dashboard.html`}
          className="px-4 py-2 bg-brand-blue hover:bg-brand-blue-deep text-white rounded-lg text-sm font-medium transition-colors flex items-center shadow-glow-primary"
        >
          <div className="icon-clipboard-check mr-2"></div> Start Inspection
        </a>
        <div className="w-px h-6 bg-surface-hover mx-2"></div>
        <button className="icon-btn">
          <div className="icon-bell text-text-tertiary"></div>
        </button>
      </div>
    </div>
  );
}

window.SchoolTopbar = SchoolTopbar;
