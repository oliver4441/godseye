/* KEDIS sound runtime
 * Loads the lightweight Web Audio layer and binds it to existing dashboard events.
 * Intentionally conservative: no continuous ambience and no sound spam.
 */
(function () {
  'use strict';

  function loadSounds(done) {
    if (window.KEDISSounds) return done();
    const script = document.createElement('script');
    script.src = '/assets/kedis-sounds.js';
    script.async = true;
    script.onload = done;
    script.onerror = function () {};
    document.head.appendChild(script);
  }

  loadSounds(function () {
    const S = window.KEDISSounds;
    if (!S) return;

    const play = name => S.play(name);
    let last = Object.create(null);

    function throttled(name, ms) {
      const now = Date.now();
      if (now - (last[name] || 0) < ms) return;
      last[name] = now;
      play(name);
    }

    const unlock = () => {
      if (!S.enabled()) return;
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          const c = new AudioContext();
          if (c.state === 'suspended') c.resume().catch(() => {});
          c.close().catch(() => {});
        }
      } catch (_) {}
      // Tactical boot chirp on the first interaction, once the context is unlocked.
      try { play('boot'); } catch (_) {}
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);

    window.addEventListener('kedis-map-mode', () => throttled('map', 180));
    window.addEventListener('kedis-map-select', () => throttled('select', 120));
    window.addEventListener('kedis-command', () => throttled('command', 120));
    window.addEventListener('kedis-command-result', e => {
      const text = String(e.detail?.text || '').toLowerCase();
      if (/error|failed|unavailable|invalid/.test(text)) play('error');
      else throttled('response', 180);
    });
    window.addEventListener('kedis-intelligence-alert', e => {
      const severity = String(e.detail?.alert?.severity || '').toLowerCase();
      play(severity === 'critical' ? 'critical' : 'signal');
    });
    window.addEventListener('kedis-operation-created', () => throttled('processing', 180));
    window.addEventListener('kedis-operation-closed', () => throttled('success', 180));
    window.addEventListener('kedis-action-created', () => throttled('command', 180));
    window.addEventListener('kedis-action-updated', e => {
      if (e.detail?.action?.status === 'completed') play('success');
    });
    window.addEventListener('kedis-evidence-added', () => throttled('select', 180));

    // ── Tactical UI layer events ──
    window.addEventListener('kedis-spatial-layers-changed', e => {
      const visible = e.detail?.visible;
      throttled(visible ? 'layer' : 'toggle', 90);
    });
    window.addEventListener('kedis-layer-toggle', () => throttled('layer', 90));
    window.addEventListener('kedis-timeline-scrub', () => throttled('tick', 60));
    window.addEventListener('kedis-timeline-play', () => throttled('fly', 160));
    window.addEventListener('kedis-widget-toggle', e => {
      throttled(e.detail?.opened ? 'focus' : 'toggle', 80);
    });
    window.addEventListener('kedis-widget-dock', () => throttled('dock', 120));
    window.addEventListener('kedis-map-fly', () => throttled('fly', 200));
    window.addEventListener('kedis-school-focused', () => throttled('focus', 140));
    window.addEventListener('kedis-notification', () => throttled('signal', 200));

    window.addEventListener('kedis-via-activated', () => play('activate'));
    window.addEventListener('kedis-via-listening', () => play('listening'));
    window.addEventListener('kedis-via-processing', () => play('processing'));
    window.addEventListener('kedis-via-response', () => play('response'));
    window.addEventListener('kedis-via-error', () => play('error'));

    document.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.closest('.map-modes')) return;
      if (button.matches('.action,.exec,.iconbtn,.modebtn,.mobilebar button,.suggestions button')) {
        throttled('command', 80);
      }
    }, true);

    document.addEventListener('click', e => {
      if (e.target.closest('.map-modes')) throttled('map', 140);
    }, true);

    // Wrap the existing map controller once it becomes available so VIA-driven
    // camera changes receive the same audio feedback as direct user interaction.
    let controller;
    const wrapMapController = () => {
      const c = window.kedisMapController;
      if (!c || c === controller || c.__kedisSoundsWrapped) return;
      controller = c;
      ['setView', 'zoom', 'focusConstituency'].forEach(name => {
        if (typeof c[name] !== 'function') return;
        const original = c[name];
        c[name] = function () {
          const result = original.apply(this, arguments);
          if (result?.ok !== false) throttled(name === 'zoom' ? 'map' : 'map', 180);
          return result;
        };
      });
      ['selectSchool', 'highlightSchools'].forEach(name => {
        if (typeof c[name] !== 'function') return;
        const original = c[name];
        c[name] = function () {
          const result = original.apply(this, arguments);
          if (result?.ok !== false) throttled('select', 180);
          return result;
        };
      });
      Object.defineProperty(c, '__kedisSoundsWrapped', { value: true, configurable: false });
    };
    wrapMapController();
    const mapTimer = window.setInterval(() => {
      wrapMapController();
      if (controller && window.kedisMapController === controller) return;
    }, 500);
    window.addEventListener('beforeunload', () => window.clearInterval(mapTimer), { once: true });

    window.KEDISSoundControl = {
      play,
      enabled: () => S.enabled(),
      volume: () => S.volume(),
      setEnabled: S.setEnabled,
      setVolume: S.setVolume
    };

    window.dispatchEvent(new CustomEvent('kedis-sounds-ready'));
  });
})();
