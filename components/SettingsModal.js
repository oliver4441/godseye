/* ── KEDIS SettingsModal — Account settings (email + password change) ────
 *  Global React component (UMD + Babel). Opened from the Topbar user menu.
 *  Submits to POST /api/auth/account and refreshes sessionStorage via
 *  updateAuthUser(). Requires current password for any change.
 * ────────────────────────────────────────────────────────────────────────*/

function SettingsModal({ open, onClose }) {
  const { useState, useEffect } = React;

  const [tab, setTab] = useState('account');
  const [email, setEmail] = useState(getUserEmail() || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success' | 'error', text }

  // Prefill email when opened
  useEffect(() => {
    if (open) {
      setEmail(getUserEmail() || '');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatus(null);
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);

    // Validation
    if (!currentPassword) {
      setStatus({ type: 'error', text: 'Enter your current password to confirm changes.' });
      return;
    }
    if (tab === 'account') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setStatus({ type: 'error', text: 'Please enter a valid email address.' });
        return;
      }
    }
    if (tab === 'password') {
      if (newPassword.length < 6) {
        setStatus({ type: 'error', text: 'New password must be at least 6 characters.' });
        return;
      }
      if (newPassword !== confirmPassword) {
        setStatus({ type: 'error', text: 'New password and confirmation do not match.' });
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch((window.KEDIS_API_BASE || (window.location.origin.includes('localhost') ? '' : 'https://kedis-api.kipkiruigideon890.workers.dev')) + '/api/auth/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(window.kedisAuthHeaders && window.kedisAuthHeaders() || {}) },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword,
          email: tab === 'account' ? email.trim() : undefined,
          newPassword: tab === 'password' ? newPassword : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', text: data.error || 'Could not update account' });
        return;
      }
      // Refresh sessionStorage with the new user data
      if (typeof updateAuthUser === 'function') updateAuthUser(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatus({ type: 'success', text: data.message || 'Account updated successfully.' });
    } catch {
      setStatus({ type: 'error', text: 'Could not connect. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const inputCls = "w-full h-9 pl-3 pr-3 bg-surface-inset/60 border border-surface-border rounded-lg text-xs text-text-primary placeholder-text-tertiary focus:outline-none focus:border-brand-blue/50 focus:ring-1 focus:ring-brand-blue/20 transition-all";
  const labelCls = "block text-[10px] text-text-tertiary uppercase tracking-wider font-semibold mb-1.5";

  return (
    <div className="fixed inset-0 z-[3000] flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>

      {/* Panel — bottom sheet on mobile, centered dialog on sm+ */}
      <div className="relative w-full max-w-md glass-panel-elevated rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto scrollbar-thin animate-slide-up sm:animate-scale-in pb-[env(safe-area-inset-bottom)] sm:pb-0">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-blue/10 border border-brand-blue/20 flex items-center justify-center text-brand-blue text-sm">
              <i className="icon-settings"></i>
            </div>
            <div>
              <h3 className="text-sm font-bold text-text-primary">Account Settings</h3>
              <p className="text-[10px] text-text-tertiary">Manage your sign-in details</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors" aria-label="Close settings">
            <i className="icon-x text-sm"></i>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex px-5 pt-3 gap-1 border-b border-surface-border">
          {[
            { id: 'account', label: 'Email', icon: 'icon-mail' },
            { id: 'password', label: 'Password', icon: 'icon-lock' },
          ].map(t => (
            <button key={t.id} onClick={() => { setTab(t.id); setStatus(null); }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-colors ${
                tab === t.id
                  ? 'text-brand-blue border-brand-blue'
                  : 'text-text-tertiary border-transparent hover:text-text-primary'
              }`}>
              <i className={`${t.icon} text-[11px]`}></i>
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {tab === 'account' && (
            <div>
              <label className={labelCls}>Email Address</label>
              <div className="relative">
                <i className="icon-mail absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary text-xs pointer-events-none"></i>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@gov.ke" className={inputCls + " pl-8"} />
              </div>
              <p className="text-[10px] text-text-muted mt-1.5">You'll sign in with this email from now on.</p>
            </div>
          )}

          {tab === 'password' && (
            <>
              <div>
                <label className={labelCls}>New Password</label>
                <div className="relative">
                  <i className="icon-lock absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary text-xs pointer-events-none"></i>
                  <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters" className={inputCls + " pl-8"} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Confirm New Password</label>
                <div className="relative">
                  <i className="icon-circle-check absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary text-xs pointer-events-none"></i>
                  <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password" className={inputCls + " pl-8"} />
                </div>
              </div>
            </>
          )}

          <div>
            <label className={labelCls}>Current Password</label>
            <div className="relative">
              <i className="icon-shield absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary text-xs pointer-events-none"></i>
              <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)}
                placeholder="Confirm with your current password" className={inputCls + " pl-8"} />
            </div>
          </div>

          {/* Status */}
          {status && (
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${
              status.type === 'success'
                ? 'bg-status-good/10 border border-status-good/20 text-status-good'
                : 'bg-status-critical/10 border border-status-critical/20 text-status-critical'
            }`}>
              <i className={`${status.type === 'success' ? 'icon-circle-check' : 'icon-triangle-alert'} text-xs`}></i>
              {status.text}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-text-tertiary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={saving}
              className={`flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold transition-all ${
                saving
                  ? 'bg-brand-blue/50 text-white cursor-wait'
                  : 'bg-brand-blue hover:bg-brand-blue-deep text-white shadow-glow-primary'
              }`}>
              {saving ? (
                <><i className="icon-loader inline-block animate-spin text-xs"></i> Saving...</>
              ) : (
                <><i className="icon-check text-xs"></i> Save Changes</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
