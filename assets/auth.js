/**
 * GOD's Eye - Authentication Module
 * sessionStorage-based auth for government enterprise dashboard.
 * In production, replace hardcoded credentials with Supabase Auth.
 */

const GODSEYE_AUTH_KEY = 'godseye_auth';

// DEV CREDENTIALS — replace with proper auth provider in production
const DEV_CREDENTIALS = {
  management: {
    username: 'admin@gov.ke',
    password: 'GoDs3y3!',
    role: 'management',
    displayName: 'System Administrator',
  },
  'field-agent': {
    username: 'agent@gov.ke',
    password: 'F13ldW0rk!',
    role: 'field-agent',
    displayName: 'Field Agent',
  },
};

function getAuth() {
  try {
    const raw = sessionStorage.getItem(GODSEYE_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setAuth(data) {
  sessionStorage.setItem(GODSEYE_AUTH_KEY, JSON.stringify(data));
}

function clearAuth() {
  sessionStorage.removeItem(GODSEYE_AUTH_KEY);
}

/** Check if the user is authenticated */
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

/** Get the current user's role */
function getUserRole() {
  const auth = getAuth();
  return auth ? auth.role : null;
}

/** Get current user display name */
function getUserDisplayName() {
  const auth = getAuth();
  return auth ? auth.displayName : null;
}

/**
 * Attempt login with username/password.
 * Returns { success, role?, error? }
 */
function attemptLogin(username, password) {
  // Normalize: check management first, then field-agent
  for (const [role, creds] of Object.entries(DEV_CREDENTIALS)) {
    if (creds.username === username && creds.password === password) {
      setAuth({
        role,
        authenticated: true,
        username,
        displayName: creds.displayName,
        timestamp: Date.now(),
      });
      return { success: true, role };
    }
  }
  return { success: false, error: 'Invalid credentials. Please try again.' };
}

/** Logout the current user */
function logout() {
  clearAuth();
  window.location.href = '/';
}

/** Redirect to login if not authenticated */
function requireAuth(allowedRoles) {
  if (!isAuthenticated()) {
    const roleParam = (allowedRoles && allowedRoles.length > 0) ? '&role=' + encodeURIComponent(allowedRoles[0]) : '';
    window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname) + roleParam;
    return false;
  }
  if (allowedRoles && allowedRoles.length > 0) {
    const role = getUserRole();
    if (!allowedRoles.includes(role)) {
      window.location.href = '/?error=unauthorized';
      return false;
    }
  }
  return true;
}
