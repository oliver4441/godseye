/* KEDIS interface sounds
 * Dependency-free Web Audio API sound layer.
 * No audio files, network requests, or third-party libraries.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'kedis.sound.enabled';
  const VOLUME_KEY = 'kedis.sound.volume';
  let ctx = null;
  let master = 0.045;
  let enabled = true;

  try {
    enabled = localStorage.getItem(STORAGE_KEY) !== 'false';
    const stored = Number(localStorage.getItem(VOLUME_KEY));
    if (Number.isFinite(stored)) master = Math.max(0, Math.min(0.12, stored));
  } catch (_) {}

  function getContext() {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone({ frequency = 440, duration = 0.06, type = 'sine', volume = 1, delay = 0, endFrequency } = {}) {
    if (!enabled || master <= 0) return;
    const audio = getContext();
    if (!audio) return;

    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, master * volume), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  }

  const sounds = {
    boot() {
      tone({ frequency: 260, duration: 0.07, volume: 0.55 });
      tone({ frequency: 390, duration: 0.09, volume: 0.45, delay: 0.07 });
    },
    activate() { tone({ frequency: 520, duration: 0.055, type: 'triangle', volume: 0.7, endFrequency: 700 }); },
    listening() { tone({ frequency: 440, duration: 0.075, type: 'sine', volume: 0.35, endFrequency: 470 }); },
    processing() { tone({ frequency: 330, duration: 0.045, type: 'triangle', volume: 0.3, endFrequency: 370 }); },
    response() { tone({ frequency: 620, duration: 0.06, type: 'sine', volume: 0.5, endFrequency: 760 }); },
    command() { tone({ frequency: 480, duration: 0.035, type: 'square', volume: 0.22 }); },
    map() { tone({ frequency: 380, duration: 0.055, type: 'triangle', volume: 0.3, endFrequency: 460 }); },
    select() { tone({ frequency: 600, duration: 0.05, type: 'sine', volume: 0.35, endFrequency: 680 }); },
    signal() { tone({ frequency: 250, duration: 0.09, type: 'triangle', volume: 0.6, endFrequency: 190 }); },
    critical() {
      tone({ frequency: 220, duration: 0.075, type: 'triangle', volume: 0.75 });
      tone({ frequency: 175, duration: 0.085, type: 'triangle', volume: 0.65, delay: 0.09 });
    },
    success() {
      tone({ frequency: 520, duration: 0.05, volume: 0.45 });
      tone({ frequency: 680, duration: 0.075, volume: 0.4, delay: 0.055 });
    },
    error() { tone({ frequency: 180, duration: 0.1, type: 'sawtooth', volume: 0.35, endFrequency: 130 }); },
    // ── Tactical UI layer ──
    toggle() { tone({ frequency: 700, duration: 0.03, type: 'square', volume: 0.18 }); },
    tick() { tone({ frequency: 900, duration: 0.02, type: 'square', volume: 0.12 }); },
    dock() { tone({ frequency: 300, duration: 0.045, type: 'triangle', volume: 0.4, endFrequency: 240 }); },
    fly() { tone({ frequency: 320, duration: 0.08, type: 'sine', volume: 0.28, endFrequency: 560 }); },
    focus() { tone({ frequency: 560, duration: 0.05, type: 'sine', volume: 0.3, endFrequency: 660 }); },
    layer() { tone({ frequency: 460, duration: 0.04, type: 'triangle', volume: 0.25, endFrequency: 520 }); }
  };

  function setEnabled(value) {
    enabled = Boolean(value);
    try { localStorage.setItem(STORAGE_KEY, String(enabled)); } catch (_) {}
    if (enabled) sounds.activate();
  }

  function setVolume(value) {
    master = Math.max(0, Math.min(0.12, Number(value) || 0));
    try { localStorage.setItem(VOLUME_KEY, String(master)); } catch (_) {}
  }

  function dispatch(name) {
    window.dispatchEvent(new CustomEvent('kedis-sound', { detail: { name } }));
  }

  window.KEDISSounds = Object.assign({}, sounds, {
    enabled: () => enabled,
    volume: () => master,
    setEnabled,
    setVolume,
    play(name) {
      if (typeof sounds[name] === 'function') sounds[name]();
      dispatch(name);
    }
  });

  // Keep the layer passive until the application explicitly asks for a sound.
  // This avoids browser autoplay restrictions and prevents unwanted audio on load.
})();
