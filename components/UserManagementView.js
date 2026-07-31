/* ── KEDIS UserManagementView — Management console for field-agent accounts ──
 *  Lists registered users + assessment progress, and lets management create
 *  new field-agent accounts. Backed by GET/POST /api/auth/users.
 * ────────────────────────────────────────────────────────────────────────*/

function UserManagementView() {
  const { useState, useEffect, useCallback } = React;

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Create-account form state
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ displayName: '', email: '', password: '', role: 'field-agent' });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success'|'error', text }

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
       const res = await fetch((window.KEDIS_API_BASE || (window.location.origin.includes('localhost') ? '' : 'https://kedis-api.kipkiruigideon890.workers.dev')) + '/api/auth/users', { credentials: 'include', headers: (window.kedisAuthHeaders && window.kedisAuthHeaders()) || {} });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load users');
      setUsers(data.users || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (!form.displayName.trim() || !form.email.trim() || !form.password) {
      setStatus({ type: 'error', text: 'All fields are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (form.password.length < 6) {
      setStatus({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch((window.KEDIS_API_BASE || (window.location.origin.includes('localhost') ? '' : 'https://kedis-api.kipkiruigideon890.workers.dev')) + '/api/auth/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(window.kedisAuthHeaders && window.kedisAuthHeaders() || {}) },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create account');
      setUsers(prev => [data.user, ...prev]);
      setStatus({ type: 'success', text: data.message || 'Account created.' });
      setForm({ displayName: '', email: '', password: '', role: 'field-agent' });
      setShowCreate(false);
      setTimeout(() => setStatus(null), 4000);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const roleBadge = (role) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
      role === 'management'
        ? 'bg-brand-gold/10 text-brand-gold ring-1 ring-brand-gold/20'
        : 'bg-status-good/10 text-status-good ring-1 ring-status-good/20'
    }`}>
      {role === 'management' ? 'Management' : 'Field Agent'}
    </span>
  );

  const inputCls = "w-full h-9 pl-3 pr-3 bg-surface-inset/60 border border-surface-border rounded-lg text-xs text-text-primary placeholder-text-tertiary focus:outline-none focus:border-brand-blue/50 focus:ring-1 focus:ring-brand-blue/20 transition-all";

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto scrollbar-thin pr-1 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-sm font-bold text-text-primary tracking-wide">User Management</h2>
          <p className="text-[10px] text-text-tertiary mt-0.5">Field-agent accounts & deployment progress</p>
        </div>
        <button onClick={() => { setShowCreate(s => !s); setStatus(null); }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-brand-blue hover:bg-brand-blue-deep text-white shadow-glow-primary transition-all">
          <i className="icon-user-plus text-xs"></i>
          {showCreate ? 'Cancel' : 'Create Field Agent'}
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="glass-panel p-4 animate-slide-up">
          <h4 className="text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-3">New Account</h4>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-1.5">Full Name</label>
              <input value={form.displayName} onChange={e => setForm(f => ({ ...f, displayName: e.target.value }))}
                placeholder="e.g. John Kiprop" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-1.5">Email</label>
              <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="agent@gov.ke" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-1.5">Temporary Password</label>
              <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Min 6 characters" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-1.5">Role</label>
              <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                className={inputCls + " appearance-none cursor-pointer"}>
                <option value="field-agent">Field Agent</option>
                <option value="management">Management</option>
              </select>
            </div>
            {status && (
              <div className={`sm:col-span-2 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${
                status.type === 'success'
                  ? 'bg-status-good/10 border border-status-good/20 text-status-good'
                  : 'bg-status-critical/10 border border-status-critical/20 text-status-critical'
              }`}>
                <i className={`${status.type === 'success' ? 'icon-check-circle' : 'icon-triangle-alert'} text-xs`}></i>
                {status.text}
              </div>
            )}
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" disabled={saving}
                className={`flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  saving ? 'bg-brand-blue/50 text-white cursor-wait' : 'bg-brand-blue hover:bg-brand-blue-deep text-white shadow-glow-primary'
                }`}>
                {saving ? (<><i className="icon-loader inline-block animate-spin text-xs"></i> Creating...</>) : (<><i className="icon-user-plus text-xs"></i> Create Account</>)}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: 'Total Users', value: users.length, icon: 'icon-users', color: 'text-brand-blue' },
          { label: 'Field Agents', value: users.filter(u => u.role === 'field-agent').length, icon: 'icon-user-check', color: 'text-status-good' },
          { label: 'Management', value: users.filter(u => u.role === 'management').length, icon: 'icon-shield', color: 'text-brand-gold' },
          { label: 'Total Assessments', value: users.reduce((a, u) => a + (u.assessments || 0), 0), icon: 'icon-clipboard-check', color: 'text-status-info' },
        ].map(s => (
          <div key={s.label} className="glass-panel p-3 text-center">
            <div className={`${s.icon} text-lg ${s.color} mb-1.5`}></div>
            <div className="text-xl font-bold text-text-primary tabular-nums">{s.value}</div>
            <div className="text-[9px] text-text-tertiary uppercase tracking-wider mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Users table */}
      <div className="glass-panel p-0 flex-1 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-surface-border shrink-0">
          <h3 className="text-xs font-semibold text-text-primary uppercase tracking-wider">Registered Accounts</h3>
          <span className="text-[10px] text-text-muted">{users.length} user(s)</span>
        </div>

        <div className="flex-1 overflow-x-auto overflow-y-auto scrollbar-thin">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-8 h-8 border-2 border-brand-blue border-t-transparent rounded-full animate-spin mb-3"></div>
              <p className="text-xs text-text-tertiary">Loading accounts...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-6">
              <i className="icon-triangle-alert text-3xl text-status-critical mb-3"></i>
              <p className="text-sm text-text-tertiary mb-1">Could not load users</p>
              <p className="text-xs text-text-muted mb-4">{error}</p>
              <button onClick={loadUsers} className="px-4 py-2 bg-surface-hover hover:bg-surface-elevated rounded-lg text-xs text-text-tertiary transition-colors">Retry</button>
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <i className="icon-users text-3xl text-text-muted mb-3"></i>
              <p className="text-sm text-text-tertiary">No accounts yet</p>
              <p className="text-xs text-text-muted mt-1">Create your first field agent account above.</p>
            </div>
          ) : (
            <table className="w-full text-sm min-w-[720px] md:min-w-0">
              <thead className="sticky top-0 bg-surface-deepest z-10">
                <tr className="border-b border-surface-border">
                  {['Agent', 'Email', 'Role', 'Assessments', 'Last Login', 'Joined'].map(h => (
                    <th key={h} className={`text-left py-2.5 px-3 font-semibold text-[10px] text-text-tertiary uppercase tracking-wider whitespace-nowrap ${h === 'Assessments' ? 'text-right' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} className="border-b border-surface-divider hover:bg-surface-hover transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          u.role === 'management' ? 'bg-brand-gold/15 text-brand-gold' : 'bg-brand-blue/15 text-brand-blue'
                        }`}>{(u.displayName || '?')[0].toUpperCase()}</div>
                        <span className="text-xs font-medium text-text-primary">{u.displayName}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-text-tertiary">{u.email}</td>
                    <td className="py-2.5 px-3">{roleBadge(u.role)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className={`inline-flex items-center gap-1 text-xs font-mono font-semibold ${
                        (u.assessments || 0) > 0 ? 'text-status-good' : 'text-text-muted'
                      }`}>
                        {u.assessments || 0}
                        {(u.assessments || 0) > 0 && <i className="icon-check-circle text-[10px]"></i>}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-text-tertiary whitespace-nowrap">
                      {u.lastLogin ? new Date(u.lastLogin).toLocaleString('en-KE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never'}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-text-tertiary whitespace-nowrap">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
