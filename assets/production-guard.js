/* KEDIS production guard
 * Keeps the management surface fail-closed when authentication is unavailable.
 * Loaded by the management page before application initialization.
 */
(function () {
  'use strict';
  const path = window.location.pathname;
  if (!/management-cyberpunk\.html$/i.test(path)) return;

  const loginPath = '/login.html';
  const redirect = () => {
    const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.location.replace(`${loginPath}?next=${encodeURIComponent(next)}`);
  };

  // Do not expose the management shell to anonymous users.
  // The API remains the authoritative security boundary; this guard improves UX
  // by redirecting before the dashboard initializes.
  fetch((window.KEDIS_API_BASE||'') + '/api/auth/me', { credentials: 'include', cache: 'no-store', headers: { ...(window.kedisAuthHeaders?window.kedisAuthHeaders():{}) } })
    .then((response) => {
      if (!response.ok) throw new Error('AUTH_REQUIRED');
      return response.json();
    })
    .then((session) => {
      if (!session || !session.user) throw new Error('AUTH_REQUIRED');
      window.dispatchEvent(new CustomEvent('kedis-auth-ready', { detail: session.user }));
    })
    .catch(redirect);
})();
