// ===== SOUND.JS - Web Audio API Synthesizer =====
const Sound = (() => {
  let ctx = null;
  let muted = false;

  function _init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function _noise(duration, filterFreq = 1200, volume = 0.2) {
    if (muted) return;
    _init();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  function _tone(freq, endFreq, duration, type = 'triangle', volume = 0.15) {
    if (muted) return;
    _init();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function playShoot(soundType, distFactor = 1) {
    if (muted || distFactor <= 0.05) return;
    const v = 0.22 * distFactor;
    switch (soundType) {
      case 'pistol':  _noise(0.08, 2200, v); _tone(260, 80, 0.07, 'square', v * 0.5); break;
      case 'deagle':  _noise(0.14, 1800, v * 1.2); _tone(200, 55, 0.12, 'sawtooth', v * 0.7); break;
      case 'smg':     _noise(0.06, 2600, v * 0.8); _tone(320, 120, 0.05, 'square', v * 0.4); break;
      case 'shotgun': _noise(0.22, 1200, v * 1.4); _tone(140, 40, 0.18, 'sawtooth', v * 0.8); break;
      case 'ar':      _noise(0.11, 2000, v); _tone(230, 70, 0.09, 'sawtooth', v * 0.5); break;
      case 'sniper':  _noise(0.28, 3000, v * 1.5); _tone(420, 50, 0.22, 'sawtooth', v * 0.8); break;
      case 'melee':   _noise(0.07, 900, v * 0.6); break;
      default:        _noise(0.09, 1800, v); break;
    }
  }

  function playHit(isPlayer = false) {
    if (muted) return;
    if (isPlayer) _tone(150, 70, 0.08, 'sine', 0.18);
    else _noise(0.05, 800, 0.12);
  }

  function playExplosion() {
    if (muted) return;
    _noise(0.55, 500, 0.4);
    _tone(90, 25, 0.5, 'sine', 0.35);
  }

  function playPickup() {
    if (muted) return;
    _tone(480, 760, 0.08, 'sine', 0.1);
  }

  function playReload() {
    if (muted) return;
    _tone(320, 460, 0.06, 'triangle', 0.08);
  }

  function playCrateBreak() {
    if (muted) return;
    _noise(0.16, 700, 0.2);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() { return muted; }

  return { playShoot, playHit, playExplosion, playPickup, playReload, playCrateBreak, toggleMute, isMuted };
})();
