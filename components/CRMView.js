function CRMView({ schools = [] }) {
  const [selectedContact, setSelectedContact] = React.useState(null);

  // Build simple contacts list from schools (placeholder for real contacts)
  const contacts = schools.map(s => ({
    id: s.id,
    name: s.name || s.school_name || `School ${s.id}`,
    org: s.constituency || 'Unknown',
    status: s.health || 'unknown'
  }));

  return (
    <div className="h-full flex gap-3 overflow-hidden">
      {/* Left: Contacts */}
      <div className="w-72 flex-shrink-0 flex flex-col glass-panel p-3 overflow-y-auto scrollbar-thin">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-text-primary">Contacts</h3>
          <button className="icon-btn" title="New contact"><i className="icon-plus"></i></button>
        </div>

        <div className="space-y-2">
          {contacts.length === 0 && <div className="text-xs text-text-tertiary">No contacts yet</div>}
          {contacts.slice(0,50).map(c => (
            <button key={c.id} onClick={() => setSelectedContact(c)} className={`w-full text-left p-2 rounded-lg hover:bg-surface-hover transition-colors flex items-center gap-3 ${selectedContact?.id===c.id? 'ring-1 ring-brand-blue/30 bg-surface-elevated':''}`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${c.status==='critical'? 'bg-status-critical': c.status==='good' ? 'bg-status-good' : 'bg-surface-hover'}`}>{(c.name||' ')[0]}</div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-text-primary truncate">{c.name}</div>
                <div className="text-[11px] text-text-tertiary truncate">{c.org}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Center: Overview */}
      <div className="flex-1 flex flex-col gap-3 min-h-0">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="glass-panel p-4">
            <div className="text-xs text-text-tertiary">Leads</div>
            <div className="text-2xl font-bold text-text-primary">{contacts.length}</div>
            <div className="text-[11px] text-text-tertiary mt-1">Contacts derived from schools (placeholder)</div>
          </div>

          <div className="glass-panel p-4">
            <div className="text-xs text-text-tertiary">Open Tasks</div>
            <div className="text-2xl font-bold text-text-primary">{Math.max(0, Math.floor(contacts.length * 0.12))}</div>
            <div className="text-[11px] text-text-tertiary mt-1">Auto-calculated demo metrics</div>
          </div>

          <div className="glass-panel p-4">
            <div className="text-xs text-text-tertiary">Pipeline Value</div>
            <div className="text-2xl font-bold text-text-primary">KES {((contacts.length * 3500) || 0).toLocaleString()}</div>
            <div className="text-[11px] text-text-tertiary mt-1">Dummy numbers for visual CRM</div>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-3 min-h-0">
          {/* Left column: Activity feed */}
          <div className="glass-panel p-3 overflow-y-auto scrollbar-thin">
            <h4 className="text-sm font-semibold mb-2">Recent Activity</h4>
            <div className="space-y-2">
              <div className="text-xs text-text-tertiary">No recent activity — this space can show notes, calls, and tasks.</div>
            </div>
          </div>

          {/* Middle column: Map / Analytics */}
          <div className="glass-panel p-3 overflow-hidden min-h-0">
            <h4 className="text-sm font-semibold mb-2">Overview Map</h4>
            <div className="h-full rounded-md overflow-hidden bg-surface-hover/30 flex items-center justify-center text-text-tertiary">Map or analytics go here (uses existing SpatialView if desired)</div>
          </div>

          {/* Right column: Contact detail */}
          <div className="glass-panel p-3 overflow-auto scrollbar-thin">
            <h4 className="text-sm font-semibold mb-2">Contact</h4>
            {!selectedContact && <div className="text-xs text-text-tertiary">Select a contact to see details</div>}
            {selectedContact && (
              <div>
                <div className="text-sm font-bold text-text-primary">{selectedContact.name}</div>
                <div className="text-[11px] text-text-tertiary">{selectedContact.org}</div>
                <div className="mt-3 text-xs text-text-tertiary">Status: <span className="font-medium text-text-primary">{selectedContact.status}</span></div>
                <div className="mt-4 space-y-2">
                  <button className="w-full px-3 py-2 bg-brand-blue text-white rounded-lg text-sm">Log activity</button>
                  <button className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm">Create task</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Pipeline columns (visual only) */}
      <div className="w-80 flex-shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Pipeline</h3>
          <button className="icon-btn" title="New deal"><i className="icon-plus"></i></button>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {['New','Contacted','Follow-up','Closed'].map(stage => (
            <div key={stage} className="glass-panel p-3 min-h-[120px]">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs text-text-tertiary">{stage}</div>
                <div className="text-xs text-text-primary font-bold">{Math.floor(Math.random()*6)}</div>
              </div>
              <div className="space-y-2">
                <div className="p-2 bg-surface-hover rounded-md text-sm">Example card — {stage}</div>
                <div className="p-2 bg-surface-hover rounded-md text-sm">Example card — {stage}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}