/**
 * KEDIS — Service Worker Registration & Update Detection
 *
 * Handles SW lifecycle: registration, periodic update checks,
 * and automatic refresh when a new version activates.
 *
 * Injected into every page via <script src="/assets/sw-register.js">.
 */
(function () {
  if (!('serviceWorker' in navigator)) return;

  // ── Registration ────────────────────────────────────────
  let registration = null;
  let updateToast = null;
  let isRefreshing = false;

  async function register() {
    try {
      registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',          // always check for SW byte-diff
      });

      // ── A new SW is found (updatefound event) ──────────
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            // New version is installed and waiting (skipWaiting will promote it)
            showUpdateAvailable();
          }
        });
      });
    } catch (err) {
      console.warn('[KEDIS SW] Registration failed:', err);
    }
  }

  // ── Auto-refresh when a new SW takes over ──────────────
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (isRefreshing) return;
    isRefreshing = true;
    showUpdateApplied();
    // Wait a moment for caches to settle, then reload
    setTimeout(() => window.location.reload(), 800);
  });

  // ── Messages from the SW ────────────────────────────────
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'SW_ACTIVATED') {
      console.log('[KEDIS SW] Activated:', event.data.cache);
    }
  });

  // ── Periodic update checks ─────────────────────────────
  // Check for SW updates every 30 minutes while the app is open
  function startPolling() {
    setInterval(() => {
      if (registration) {
        registration.update().catch(() => {});
      }
    }, 30 * 60 * 1000);
  }

  // ── UI: Update toast ────────────────────────────────────
  function showUpdateAvailable() {
    removeToast();
    updateToast = document.createElement('div');
    updateToast.id = 'kedis-sw-update';
    updateToast.setAttribute('role', 'status');
    updateToast.innerHTML = `
      <div class="sw-toast-inner">
        <span class="sw-toast-icon">⟳</span>
        <span class="sw-toast-text">Update available — applying...</span>
      </div>
    `;
    document.body.appendChild(updateToast);
    applyToastStyles();
    // Fade in
    requestAnimationFrame(() => updateToast.classList.add('visible'));
  }

  function showUpdateApplied() {
    removeToast();
    updateToast = document.createElement('div');
    updateToast.id = 'kedis-sw-update';
    updateToast.setAttribute('role', 'status');
    updateToast.innerHTML = `
      <div class="sw-toast-inner">
        <span class="sw-toast-icon sw-toast-icon--success">✓</span>
        <span class="sw-toast-text">Update applied — reloading...</span>
      </div>
    `;
    document.body.appendChild(updateToast);
    applyToastStyles();
    requestAnimationFrame(() => updateToast.classList.add('visible'));
  }

  function removeToast() {
    if (updateToast && updateToast.parentNode) {
      updateToast.parentNode.removeChild(updateToast);
    }
    updateToast = null;
  }

  function applyToastStyles() {
    const style = document.createElement('style');
    style.textContent = `
      #kedis-sw-update {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(20px);
        z-index: 99999;
        opacity: 0;
        transition: opacity 0.4s ease, transform 0.4s ease;
        pointer-events: none;
      }
      #kedis-sw-update.visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .sw-toast-inner {
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(15, 23, 42, 0.95);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(59, 130, 246, 0.25);
        border-radius: 12px;
        padding: 12px 20px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.5);
        color: #e2e8f0;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        font-size: 0.85rem;
        font-weight: 500;
        line-height: 1.3;
        white-space: nowrap;
      }
      .sw-toast-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: rgba(59, 130, 246, 0.15);
        color: #60a5fa;
        font-size: 0.75rem;
        flex-shrink: 0;
      }
      .sw-toast-icon--success {
        background: rgba(34, 197, 94, 0.15);
        color: #4ade80;
      }
      .sw-toast-text {
        text-shadow: none;
      }
    `;
    document.head.appendChild(style);
  }

  // ── Install prompt (PWA) ──────────────────────────────────
  // Capture the beforeinstallprompt event so the app can offer
  // an "Install App" button (shown via window.kedisInstallPrompt).
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    window.dispatchEvent(new CustomEvent('kedis-install-ready'));
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    window.dispatchEvent(new CustomEvent('kedis-installed'));
  });

  window.kedisPromptInstall = async function () {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    return choice && choice.outcome === 'accepted';
  };

  window.kedisInstallReady = function () {
    return !!deferredPrompt;
  };

  // ── Boot ─────────────────────────────────────────────────
  // Wait for page to be fully loaded before registering
  if (document.readyState === 'complete') {
    register().then(startPolling);
  } else {
    window.addEventListener('load', () => {
      register().then(startPolling);
    });
  }
})();
