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

    // First user interaction unlocks the Web Audio context without making noise.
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
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);

    // Existing KEDIS map/controller events.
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

    // VIA lifecycle hooks. These are intentionally generic so they remain compatible
    // with the current VIA implementation without coupling the audio layer to React.
    window.addEventListener('kedis-via-activated', () => play('activate'));
    window.addEventListener('kedis-via-listening', () => play('listening'));
    window.addEventListener('kedis-via-processing', () => play('processing'));
    window.addEventListener('kedis-via-response', () => play('response'));
    window.addEventListener('kedis-via-error', () => play('error'));

    // Existing DOM controls: sound should follow real interaction, not hover.
    document.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.closest('.map-modes')) return; // handled by map event below
      if (button.matches('.action,.exec,.iconbtn,.modebtn,.mobilebar button,.suggestions button')) {
        throttled('command', 80);
      }
    }, true);

    // MapLibre emits the most reliable map-level signals for direct user actions.
    document.addEventListener('click', e => {
      if (e.target.closest('.map-modes')) throttled('map', 140);
    }, true);

    // Expose a tiny control surface for the eventual sound settings UI.
    window.KEDISSoundControl = {
      play,
      enabled: () => S.enabled(),
      volume: () => S.volume(),
      setEnabled: S.setEnabled,
      setVolume: S.setVolume
    };

    // Do not play automatically on page load. The first sound comes from interaction.
    window.dispatchEvent(new CustomEvent('kedis-sounds-ready'));
  });
})();
