// Ambient forest sound (Web Audio). Opt-in: browsers only allow audio after a click.
// Recordings: Wikimedia Commons (public domain / CC0; owls CC BY-SA 4.0), see work.html.
// Each layer loads only when the scene first needs it.

import { asset } from './i18n.js';
const DIR = asset('audio/');
const LOOPS = {
  birds: 'day-birds.mp3',
  chorus: 'dawn-chorus.mp3',
  crickets: 'night-crickets.mp3',
  rain: 'rain.mp3',
};
const SHOTS = { tawny: 'owl-tawny.mp3', greathorned: 'owl-greathorned.mp3', thunder: 'thunder.mp3' };
const OWL_FOR = { bordeaux: 'tawny', aspen: 'greathorned' }; // the local owl for each place
const BASE = { birds: 0.8, chorus: 0.6, crickets: 0.75, rain: 0.9, wind: 0.22 }; // layer balance
export const MASTER = 0.6; // overall volume when on

/** How loud each layer should be for a weather state (0..1 before BASE). */
function mixFor(s) {
  const m = { birds: 0, chorus: 0, crickets: 0, rain: 0, wind: 0.25 };
  switch (s.phase) {
    case 'day': m.birds = 1; m.chorus = 0.3; break;
    case 'dawn': m.birds = 0.6; m.chorus = 1; break;
    case 'sunset': m.birds = 0.5; m.chorus = 0.4; m.crickets = 0.25; break;
    case 'dusk': m.birds = 0.1; m.chorus = 0.15; m.crickets = 0.7; break;
    default: m.crickets = 1; // night
  }
  if (s.rain > 0) {
    m.birds *= 0.25; m.chorus *= 0.25; m.crickets *= 0.3;
    m.rain = 0.3 + 0.7 * s.rain;
  }
  if (s.snow > 0) { m.birds *= 0.3; m.chorus *= 0.2; m.crickets = 0; m.wind = 0.55 + 0.3 * s.snow; }
  if (s.fogged) for (const k of ['birds', 'chorus', 'crickets']) m[k] *= 0.75;
  if (s.thunder) m.wind = Math.max(m.wind, 0.6);
  if (s.sky === 'overcast') m.wind += 0.1;
  const owls = (s.phase === 'night' || s.phase === 'dusk') && s.rain < 0.3 && !s.snow;
  return { mix: m, owls, owlKind: OWL_FOR[s.place] || 'tawny' };
}

/**
 * indoor: true on the work page. Outdoor layers are muffled (low-pass, as through walls
 * and glass), rain sounds like it's on the roof, and a soft wood-stove crackle joins in.
 */
export function createSound({ indoor = false } = {}) {
  let ctx = null, master = null, bus = null, on = false, scene = null, owlTimer = 0, owlsWanted = false, owlKind = 'tawny';
  let crackleTimer = 0;
  const buffers = {}, layers = {};

  async function getBuffer(file) {
    if (!buffers[file]) {
      buffers[file] = fetch(DIR + file)
        .then((r) => { if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`); return r.arrayBuffer(); })
        .then((b) => ctx.decodeAudioData(b))
        .then(trimPadding);
    }
    return buffers[file];
  }

  // MP3 encoders pad the start/end with exact silence, which would leave a gap in loops
  function trimPadding(buf) {
    const d = buf.getChannelData(0);
    let a = 0, b = d.length - 1;
    while (a < b && Math.abs(d[a]) < 1e-5) a++;
    while (b > a && Math.abs(d[b]) < 1e-5) b--;
    if (a === 0 && b === d.length - 1) return buf;
    const out = ctx.createBuffer(buf.numberOfChannels, b - a + 1, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(a, b + 1), c);
    return out;
  }

  function gainNode(v = 0) {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(bus); // outdoor sounds go through the (indoor) muffling bus
    return g;
  }

  // ---- wood stove: a low, soft roar plus random little crackles (generated, no files)
  function startFire() {
    if (layers.fire) return;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03; d[i] = last * 4; }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(lp).connect(gain).connect(master);
    src.start();
    layers.fire = { gain, src };
    gain.gain.setTargetAtTime(0.16, ctx.currentTime, 1.0);
    const pop = () => {
      if (!on) return;
      const n = Math.floor(ctx.sampleRate * (0.004 + Math.random() * 0.02));
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      const cd = b.getChannelData(0);
      for (let i = 0; i < n; i++) cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      const s = ctx.createBufferSource();
      s.buffer = b;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1500 + Math.random() * 3500;
      bp.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.value = 0.05 + Math.random() * 0.22 * (Math.random() < 0.15 ? 2.5 : 1); // the odd louder snap
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (p) { p.pan.value = -0.35 + Math.random() * 0.15; s.connect(bp).connect(g).connect(p).connect(master); }
      else s.connect(bp).connect(g).connect(master);
      s.start();
      crackleTimer = setTimeout(pop, 40 + Math.random() * (Math.random() < 0.3 ? 900 : 260));
    };
    pop();
  }

  async function ensureLoop(name) {
    if (layers[name]) return layers[name];
    const layer = { gain: gainNode(0), src: null };
    layers[name] = layer;
    const buf = await getBuffer(LOOPS[name]);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(layer.gain);
    src.start(0, Math.random() * buf.duration); // random start so it never sounds "restarted"
    layer.src = src;
    return layer;
  }

  // soft wind: looped brown-ish noise through a slowly wandering low-pass filter
  function ensureWind() {
    if (layers.wind) return layers.wind;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    lp.Q.value = 0.6;
    const lfo = ctx.createOscillator();
    const lfoAmt = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoAmt.gain.value = 280;
    lfo.connect(lfoAmt).connect(lp.frequency);
    const gain = gainNode(0);
    src.connect(lp).connect(gain);
    src.start();
    lfo.start();
    layers.wind = { gain, src };
    return layers.wind;
  }

  async function playShot(name, { gain = 0.6, pan = 0 } = {}) {
    if (!on || !ctx) return;
    try {
      const buf = await getBuffer(SHOTS[name]);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = gain;
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (p) { p.pan.value = pan; src.connect(g).connect(p).connect(bus); } else src.connect(g).connect(bus);
      src.start();
    } catch (err) { console.warn('Sound clip failed to load', err); }
  }

  function scheduleOwl(first = false) {
    clearTimeout(owlTimer);
    if (!on || !owlsWanted) return;
    const wait = (first ? 6 + Math.random() * 8 : 15 + Math.random() * 30) * 1000;
    owlTimer = setTimeout(() => {
      playShot(owlKind, { gain: 0.45 + Math.random() * 0.2, pan: (Math.random() * 2 - 1) * 0.55 });
      scheduleOwl();
    }, wait);
  }

  function applyScene(fade = 3) {
    if (!ctx || !scene) return;
    const { mix, owls, owlKind: kind } = mixFor(scene);
    const now = ctx.currentTime;
    for (const name of Object.keys(LOOPS)) {
      const v = mix[name] * BASE[name] * (indoor && name === 'rain' ? 1.3 : 1); // rain on the roof
      if (v > 0 || layers[name]) {
        ensureLoop(name).then((l) => l.gain.gain.setTargetAtTime(v, ctx.currentTime, fade / 3))
          .catch((err) => console.warn('Sound layer failed to load', err));
      }
    }
    ensureWind().gain.gain.setTargetAtTime(mix.wind * BASE.wind, now, fade / 3);
    const owlChanged = owls !== owlsWanted || kind !== owlKind;
    owlsWanted = owls;
    owlKind = kind;
    if (owlChanged) scheduleOwl(true);
  }

  async function enable() {
    if (on) return;
    on = true;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { on = false; return; }
      // 'playback' = larger buffers: far more resistant to crackles when the device is busy
      try { ctx = new AC({ latencyHint: 'playback' }); } catch { ctx = new AC(); }
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      if (indoor) { // heard from inside: muffle everything that's outdoors
        bus = ctx.createBiquadFilter();
        bus.type = 'lowpass';
        bus.frequency.value = 1300;
        bus.Q.value = 0.5;
        bus.connect(master);
      } else {
        bus = master;
      }
    }
    await ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(MASTER, ctx.currentTime, 0.7); // gentle ~2 s fade in
    applyScene(0.5);
    scheduleOwl(true);
    if (indoor) {
      if (layers.fire) { clearTimeout(crackleTimer); layers.fire.src.stop(); delete layers.fire; }
      startFire();
    }
  }

  function disable() {
    if (!on) return;
    on = false;
    clearTimeout(owlTimer);
    clearTimeout(crackleTimer);
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    setTimeout(() => { if (!on) ctx.suspend(); }, 1200);
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (on) ctx.resume();
  });

  return {
    enable, disable,
    isOn: () => on,
    state: () => (ctx ? ctx.state : 'none'),
    /** Weather state from weather.js getWeather(). */
    setScene(s) { scene = s; if (on) applyScene(); },
    /** Lightning just flashed: thunder follows after a distance-like delay. */
    flash() {
      if (!on || !scene?.thunder) return;
      setTimeout(() => playShot('thunder', { gain: 0.5 + Math.random() * 0.3, pan: (Math.random() - 0.5) * 0.6 }),
        1000 + Math.random() * 3000);
    },
    debug: () => ({
      state: ctx?.state, owls: owlsWanted, owlKind,
      gains: Object.fromEntries(Object.entries(layers).map(([k, l]) => [k, +l.gain.gain.value.toFixed(3)])),
      master: master ? +master.gain.value.toFixed(3) : 0,
    }),
  };
}
