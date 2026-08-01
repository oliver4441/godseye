/**
 * KEDIS — PWA Install Banner
 * Shows a consistent install prompt on all pages (index, login, dashboard,
 * field-dashboard, school). Works on:
 *   - Chromium (beforeinstallprompt) — PC & Android
 *   - iOS Safari (standalone check + manual instructions)
 * Dismissal is persisted in localStorage.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  const STORAGE_KEY = 'kedis-install-dismissed';
  const SHOW_AFTER_MS = 3000;

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  }
  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
  }
  function isDismissed() {
    try { return localStorage.getItem(STORAGE_KEY) === 'true'; } catch { return false; }
  }
  function markDismissed() {
    try { localStorage.setItem(STORAGE_KEY, 'true'); } catch {}
  }

  let bannerEl = null;
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    window.dispatchEvent(new CustomEvent('kedis-install-ready'));
  });

  window.addEventListener('appinstalled', function () {
    markDismissed();
    removeBanner();
  });

  window.kedisPromptInstall = async function () {
    removeBanner();
    if (deferredPrompt) {
      deferredPrompt.prompt();
      var choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (choice.outcome === 'accepted') markDismissed();
      return choice.outcome === 'accepted';
    }
    return false;
  };

  window.kedisInstallReady = function () {
    return !!deferredPrompt || (!isStandalone() && !isDismissed() && !isIOS());
  };

  function removeBanner() {
    if (bannerEl && bannerEl.parentNode) {
      bannerEl.parentNode.removeChild(bannerEl);
    }
    bannerEl = null;
  }

  function showIOSInstructions() {
    var modal = document.createElement('div');
    modal.id = 'kedis-ios-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);';
    modal.innerHTML =
      '<div style="background:rgba(15,23,42,0.98);backdrop-filter:blur(20px);border:1px solid rgba(59,130,246,0.3);border-radius:20px;padding:28px;margin:20px;max-width:420px;width:90%;font-family:Inter,system-ui,-apple-system,sans-serif;">' +
      '<h3 style="font-size:1.1rem;font-weight:700;color:#fff;margin-bottom:4px;">Install on iPhone / iPad</h3>' +
      '<p style="font-size:0.85rem;color:#94a3b8;margin-bottom:16px;line-height:1.5;">To add KEDIS to your Home Screen:</p>' +
      '<ol style="font-size:0.85rem;color:#cbd5e1;margin-bottom:20px;line-height:1.6;padding-left:18px;">' +
        '<li style="margin-bottom:6px;">Tap the <strong style="color:#fff;">Share</strong> button in Safari</li>' +
        '<li style="margin-bottom:6px;">Scroll down and tap <strong style="color:#fff;">Add to Home Screen</strong></li>' +
        '<li>Tap <strong style="color:#fff;">Add</strong> in the top-right corner</li>' +
      '</ol>' +
      '<button style="width:100%;padding:12px 16px;background:linear-gradient(180deg,#2563eb,#1d4ed8);border:none;border-radius:12px;color:#fff;font-weight:600;font-size:0.875rem;cursor:pointer;">' +
        'Got it, thanks!' +
      '</button>' +
      '</div>';
    modal.onclick = function (e) { if (e.target === modal) { document.body.removeChild(modal); } };
    var btn = modal.querySelector('button');
    btn.onclick = function () { document.body.removeChild(modal); };
    document.body.appendChild(modal);
  }

  function createBanner() {
    var root = document.createElement('div');
    root.id = 'kedis-install-banner';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-live', 'polite');
    var isIOSSafari = isIOS();

    var iconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="currentColor" opacity="0.3"/>' +
      '<path d="M12 6v6.5l4 2.5-4-6.5z" fill="currentColor"/>' +
      '</svg>';

    root.innerHTML =
      '<div class="kedis-install-inner">' +
        '<div class="kedis-install-icon">' + iconSvg + '</div>' +
        '<div class="kedis-install-text">' +
          '<div class="kedis-install-title">Install KEDIS</div>' +
          '<div class="kedis-install-desc">' +
            (isIOSSafari
              ? 'Add KEDIS to your Home Screen for faster access and offline use.'
              : 'Install KEDIS as an app for faster access and offline use.') +
          '</div>' +
        '</div>' +
        '<div class="kedis-install-actions">' +
          '<button class="kedis-install-add" type="button">' + (isIOSSafari ? 'How to Install' : 'Install') + '</button>' +
          '<button class="kedis-install-dismiss" type="button">\u00d7</button>' +
        '</div>' +
      '</div>';

    root.style.cssText =
      'position:fixed;bottom:16px;left:50%;z-index:2990;' +
      'opacity:0;transform:translateX(-50%) translateY(40px);' +
      'transition:opacity 0.4s ease,transform 0.4s ease;pointer-events:none;' +
      'max-width:calc(100vw - 32px);width:fit-content;';

    var inner = root.querySelector('.kedis-install-inner');
    inner.style.cssText =
      'display:flex;align-items:center;gap:12px;padding:14px 18px;' +
      'background:rgba(15,23,42,0.95);backdrop-filter:blur(20px);' +
      '-webkit-backdrop-filter:blur(20px);' +
      'border:1px solid rgba(59,130,246,0.3);border-radius:18px;' +
      'box-shadow:0 8px 32px rgba(0,0,0,0.5);' +
      'font-family:Inter,system-ui,-apple-system,sans-serif;max-width:440px;';

    var icon = root.querySelector('.kedis-install-icon');
    icon.style.cssText = 'display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:10px;background:rgba(59,130,246,0.15);color:#3b82f6;flex-shrink:0;';

    var text = root.querySelector('.kedis-install-text');
    text.style.cssText = 'flex:1;min-width:0;';
    root.querySelector('.kedis-install-title').style.cssText = 'font-size:0.9rem;font-weight:600;color:#fff;';
    root.querySelector('.kedis-install-desc').style.cssText = 'font-size:0.8rem;color:#94a3b8;line-height:1.4;margin-top:2px;';

    var actions = root.querySelector('.kedis-install-actions');
    actions.style.cssText = 'display:flex;align-items:center;gap:8px;flex-shrink:0;';

    var addBtn = root.querySelector('.kedis-install-add');
    addBtn.style.cssText =
      'padding:8px 16px;border:none;border-radius:10px;' +
      (isIOSSafari
        ? 'background:rgba(212,168,83,0.15);border:1px solid rgba(212,168,83,0.3);color:#d4a853;'
        : 'background:linear-gradient(180deg,#2563eb,#1d4ed8);color:#fff;') +
      'font-weight:600;font-size:0.85rem;cursor:pointer;transition:all 0.2s;';
    addBtn.onmouseenter = function () { addBtn.style.transform = 'translateY(-1px)'; };
    addBtn.onmouseleave = function () { addBtn.style.transform = 'translateY(0)'; };
    addBtn.onclick = function () {
      if (isIOSSafari) {
        showIOSInstructions();
      } else if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function (choice) {
          if (choice.outcome === 'accepted') { markDismissed(); removeBanner(); }
          else { showBanner(); }
        });
      }
    };

    var dismissBtn = root.querySelector('.kedis-install-dismiss');
    dismissBtn.style.cssText = 'width:28px;height:28px;border:none;border-radius:8px;background:rgba(255,255,255,0.05);color:#94a3b8;font-size:1.1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;transition-colors;';
    dismissBtn.onmouseenter = function () { dismissBtn.style.background = 'rgba(255,255,255,0.08)'; dismissBtn.style.color = '#e2e8f0'; };
    dismissBtn.onmouseleave = function () { dismissBtn.style.background = 'rgba(255,255,255,0.05)'; dismissBtn.style.color = '#94a3b8'; };
    dismissBtn.onclick = function () {
      markDismissed();
      removeBanner();
    };

    document.body.appendChild(root);
    bannerEl = root;
  }

  function showBanner() {
    if (!document.body) { setTimeout(showBanner, 100); return; }
    if (isDismissed() || isStandalone()) return;
    if (bannerEl) return;
    createBanner();
    setTimeout(function () {
      if (bannerEl) bannerEl.style.pointerEvents = 'auto';
      requestAnimationFrame(function () {
        if (bannerEl) {
          bannerEl.style.opacity = '1';
          bannerEl.style.transform = 'translateX(-50%) translateY(0)';
        }
      });
    }, 10);
  }

  // Wait for the page to load, then show the banner after a delay
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(showBanner, SHOW_AFTER_MS);
  } else {
    window.addEventListener('load', function () {
      setTimeout(showBanner, SHOW_AFTER_MS);
    });
  }

  // Expose for programmatic use
  window.kedisShowInstallBanner = showBanner;
  window.kedisHideInstallBanner = removeBanner;
})();
