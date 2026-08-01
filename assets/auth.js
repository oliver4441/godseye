/**
 * KEDIS — Authentication Module
 * Hybrid auth: API-backed (httpOnly JWT cookie) + sessionStorage cache for sync access.
 *
 * Login flow:
 *   1. POST /api/auth/login → receives JWT cookie + user info
 *   2. Stores user info in sessionStorage (role, displayName, email)
 *   3. httpOnly cookie is set by server for subsequent API calls
 *
 * Page guard flow:
 *   1. Check sessionStorage first (sync, fast — catches most cases)
 *   2. Fall back to GET /api/auth/me if sessionStorage is empty (cold start / new tab)
 */

const KEDIS_AUTH_KEY = 'kedis_auth';
const KEDIS_API_BASE = window.KEDIS_API_BASE || (window.location.origin.includes('localhost') ? '' : 'https://kedis-api.kipkiruigideon890.workers.dev');

function getAuth() {
  try {
    const raw = sessionStorage.getItem(KEDIS_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setAuth(data) {
  sessionStorage.setItem(KEDIS_AUTH_KEY, JSON.stringify(data));
}

function clearAuth() {
  sessionStorage.removeItem(KEDIS_AUTH_KEY);
}

function authHeaders() {
  const auth = getAuth();
  const headers = {};
  if (auth && auth.token) {
    headers['Authorization'] = 'Bearer ' + auth.token;
  }
  return headers;
}

// Expose globally so components (loaded as separate <script> tags) can use
window.kedisAuthHeaders = authHeaders;
window.KEDIS_API_BASE = KEDIS_API_BASE;

/**
 * Check if the user is authenticated (sync — reads sessionStorage).
 * Fast path for existing sessions in the same browser tab.
 */
function isAuthenticated() {
  const auth = getAuth();
  if (!auth || !auth.authenticated) return false;
  // Session expires after 8 hours
  const elapsed = Date.now() - (auth.timestamp || 0);
  if (elapsed > 8 * 60 * 60 * 1000) {
    clearAuth();
    return false;
  }
  return true;
}

/** Get the current user's role (sync) */
function getUserRole() {
  const auth = getAuth();
  return auth ? auth.role : null;
}

/** Get current user display name (sync) */
function getUserDisplayName() {
  const auth = getAuth();
  return auth ? auth.displayName : null;
}

/** Get current user email (sync) */
function getUserEmail() {
  const auth = getAuth();
  return auth ? auth.email : null;
}

/**
 * Update the sessionStorage auth record with fresh user data
 * (e.g. after an email/password change). Merges + refreshes timestamp.
 */
function updateAuthUser(user) {
  const auth = getAuth();
  if (!auth) return;
  setAuth({
    ...auth,
    email: user.email || auth.email,
    displayName: user.displayName || auth.displayName,
    role: user.role || auth.role,
    timestamp: Date.now(),
  });
}

/**
 * Verify session with the server (async — validates JWT cookie).
 * Call on page load to ensure the httpOnly cookie is still valid.
 * Falls back to sessionStorage if server is cold-starting.
 */
async function verifySession() {
  try {
    const res = await fetch(KEDIS_API_BASE + '/api/auth/me', {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error('Not authenticated');
    const data = await res.json();
    if (data.authenticated && data.user) {
      // Refresh sessionStorage with server-verified data
      setAuth({
        role: data.user.role,
        authenticated: true,
        email: data.user.email,
        displayName: data.user.displayName,
        timestamp: Date.now(),
      });
      return data.user;
    }
    throw new Error('Not authenticated');
  } catch {
    // Check if we have a valid sessionStorage fallback
    if (isAuthenticated()) {
      return getAuth();
    }
    return null;
  }
}

/**
 * Attempt login with email/password via the API.
 * Sets httpOnly cookie + populates sessionStorage.
 * Returns { success, role?, error? }
 */
async function attemptLoginAPI(email, password) {
  try {
    const res = await fetch(KEDIS_API_BASE + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      return { success: false, error: data.error || 'Login failed' };
    }

    // Store user info + JWT token in sessionStorage for cross-origin API calls
    setAuth({
      role: data.user.role,
      authenticated: true,
      email: data.user.email,
      displayName: data.user.displayName,
      token: data.token,
      timestamp: Date.now(),
    });

    return { success: true, role: data.user.role };
  } catch {
    return { success: false, error: 'Could not connect to authentication service. Please try again.' };
  }
}

/** Logout — clears server cookie + sessionStorage */
async function logout() {
  try {
    await fetch(KEDIS_API_BASE + '/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(),
    });
  } catch {
    // Proceed with local logout even if server call fails
  }
  clearAuth();
  window.location.href = '/';
}

/**
 * Redirect to login if not authenticated.
 * SYNCHRONOUS check — reads sessionStorage.
 * Pair with verifySession() for server-side validation on page load.
 */
// Async version that attempts server verification before redirecting.
// Use requireAuthAsync in pages that need a robust guard (recommended).
async function requireAuthAsync(allowedRoles, options) {
  // options.wrongRoleRedirect — where to send an authenticated user whose role
  // isn't in allowedRoles (default: the landing page's unauthorized banner).
  const wrongRoleRedirect = (options && options.wrongRoleRedirect) || '/?error=unauthorized';
  // Fast path: sessionStorage says we're good
  if (isAuthenticated()) {
    if (allowedRoles && allowedRoles.length > 0) {
      const role = getUserRole();
      if (!allowedRoles.includes(role)) {
        window.location.href = wrongRoleRedirect;
        return false;
      }
    }
    return true;
  }

  // Slow path: verify server-side cookie (could be a cold-start)
  const user = await verifySession();
  if (!user) {
    const roleParam = (allowedRoles && allowedRoles.length > 0)
      ? '&role=' + encodeURIComponent(allowedRoles[0])
      : '';
    window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname) + roleParam;
    return false;
  }

  // If server verified, check role if required
  if (allowedRoles && allowedRoles.length > 0) {
    if (!allowedRoles.includes(user.role)) {
      window.location.href = wrongRoleRedirect;
      return false;
    }
  }
  return true;
}

// Backwards-compatible synchronous wrapper. Deprecated: prefer requireAuthAsync.
function requireAuth(allowedRoles) {
  // Start async verification to avoid the race, but keep the old boolean return for callers
  requireAuthAsync(allowedRoles).catch(() => {});
  // Fall back to the synchronous check (may be a race if sessionStorage was not populated yet)
  return isAuthenticated();
}
