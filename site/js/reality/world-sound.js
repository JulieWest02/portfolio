// The other side's sound, Web Audio only. Off until the visitor turns it on (the choice is remembered).
// A slow synthwave loop made live in the browser (no audio files): detuned saw pads, a pulsing bass, a
// delayed arpeggio and a soft kick, in A minor. Rain stays low underneath and each doorway hums as you pass.
// Walking down the road opens the filters and brings the arpeggio and drums in; the beacon makes it brighter.
import { asset } from '../i18n.js';

const ROAD0 = -55, ROAD1 = -800;   // where the walk starts and ends (world_build.py camera path)
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);

const BPM = 84, BEAT = 60 / BPM, STEP = BEAT / 4;     // sixteenth notes
const CHORDS = [                                       // Am  F  C  G, eight beats each
  { root: 45, tones: [57, 60, 64] },
  { root: 41, tones: [53, 57, 60] },
  { root: 48, tones: [55, 60, 64] },
  { root: 43, tones: [55, 59, 62] },
];
const ARP = [0, 1, 2, 3, 2, 1, 2, 1];                  // which chord tone (3 = the root an octave up)

export function createSound() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain();
  master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  const bus = (v = 0, to = master) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const set = (g, v, k = 0.4) => g.gain.setTargetAtTime(v, ctx.currentTime, k);

  // rain: the site's own recording, looped, kept low under the music
  const rain = bus();
  fetch(asset('audio/rain.mp3')).then((r) => r.arrayBuffer()).then((a) => ctx.decodeAudioData(a)).then((buf) => {
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(rain); s.start();
  }).catch(() => {});

  // a short, dark reverb made from decaying noise
  const reverb = ctx.createConvolver();
  {
    const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    reverb.buffer = ir;
  }
  const verbOut = bus(0.55); reverb.connect(verbOut);
  const musicOut = bus(0.9);
  const send = (node, amt) => { const g = ctx.createGain(); g.gain.value = amt; node.connect(g).connect(reverb); };

  // pad: wide detuned saws through a low-pass that opens as you get closer to the beacon
  const padLp = ctx.createBiquadFilter(); padLp.type = 'lowpass'; padLp.frequency.value = 500; padLp.Q.value = 0.6;
  const padBus = bus(0.2, musicOut); padLp.connect(padBus); send(padBus, 0.8);

  // bass
  const bassLp = ctx.createBiquadFilter(); bassLp.type = 'lowpass'; bassLp.frequency.value = 380; bassLp.Q.value = 2;
  const bassBus = bus(0.5, musicOut); bassLp.connect(bassBus);

  // arpeggio: plucks into a dotted-eighth echo
  const arpLp = ctx.createBiquadFilter(); arpLp.type = 'lowpass'; arpLp.frequency.value = 1400; arpLp.Q.value = 3;
  const arpBus = bus(0, musicOut);
  const echo = ctx.createDelay(1.5); echo.delayTime.value = BEAT * 0.75;
  const fb = ctx.createGain(); fb.gain.value = 0.42;
  const echoLp = ctx.createBiquadFilter(); echoLp.type = 'lowpass'; echoLp.frequency.value = 2200;
  arpLp.connect(arpBus); arpLp.connect(echo); echo.connect(echoLp).connect(fb).connect(echo); echoLp.connect(arpBus);
  send(arpBus, 0.5);

  // drums: a soft kick and a quiet closed hat
  const drumBus = bus(0, musicOut);
  const white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  { const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  // the doorways: a soft chord that rises as you come level with one
  const door = bus();
  const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1200; dlp.connect(door);
  const dos = [220, 277.2, 329.6].map((f) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.25; o.connect(g).connect(dlp); o.start(); return o; });

  // ---- the notes ----
  function pad(chord, t, dur) {
    for (const n of chord.tones) {
      for (const det of [-9, 0, 9]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = det;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.2, t + 1.6);
        g.gain.setValueAtTime(0.2, t + dur - 1.2);
        g.gain.linearRampToValueAtTime(0, t + dur + 0.6);
        o.connect(g).connect(padLp); o.start(t); o.stop(t + dur + 0.7);
      }
    }
  }
  function bass(n, t) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + BEAT * 0.48);
    o.connect(g).connect(bassLp); o.start(t); o.stop(t + BEAT * 0.5);
  }
  function pluck(n, t) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(n);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(arpLp); o.start(t); o.stop(t + 0.22);
  }
  function kick(t) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(drumBus); o.start(t); o.stop(t + 0.32);
  }
  function hat(t) {
    const s = ctx.createBufferSource(); s.buffer = white;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(hp).connect(g).connect(drumBus); s.start(t, Math.random() * 0.5); s.stop(t + 0.06);
  }

  // look-ahead scheduler: notes are queued a little before they play, so timers can be late without hiccups
  let step = 0, next = 0, timer = 0;
  function tick() {
    while (next < ctx.currentTime + 0.3) {
      const bar = step % 128;                                   // 4 chords x 32 sixteenths
      const chord = CHORDS[Math.floor(bar / 32)];
      const s = bar % 32;
      if (s === 0) pad(chord, next, 32 * STEP);
      if (s % 4 === 0 || s % 16 === 10) bass(chord.root, next);
      const tone = ARP[s % 8];
      pluck(tone === 3 ? chord.tones[0] + 12 : chord.tones[tone] + 12, next);
      if (s % 8 === 0) kick(next);
      if (s % 4 === 2) hat(next);
      next += STEP; step++;
    }
  }

  let on = false;
  return {
    setOn(v) {
      on = v;
      if (v && ctx.state !== 'running') ctx.resume().catch(() => {});
      set(master, v ? 0.8 : 0, v ? 1.2 : 0.3);
      if (v && !timer) { next = ctx.currentTime + 0.1; timer = setInterval(tick, 100); }
      if (!v && timer) { clearInterval(timer); timer = 0; step -= step % 128; }   // muted: stop queuing, restart the loop from the top
    },
    /** the camera's position along the walk: z, distance to the nearest doorway, distance to the beacon */
    update({ z, door: dd, beacon: bd }) {
      if (!on) return;
      const along = smooth(ROAD0, ROAD1, z);                       // 0 at the start of the road, 1 at the end
      const near = 1 - smooth(150, 900, bd);
      set(rain, 0.22);
      set(padBus, 0.22 + 0.1 * along, 1.0);
      set(arpBus, 0.04 + 0.5 * smooth(0.04, 0.4, along), 1.5);     // the arpeggio fades in as you walk
      set(drumBus, 0.55 * smooth(0.18, 0.55, along), 1.5);         // the beat comes in later still
      padLp.frequency.setTargetAtTime(380 + 1900 * (0.3 * along + 0.7 * near), ctx.currentTime, 1.0);
      arpLp.frequency.setTargetAtTime(1100 + 2600 * (0.3 * along + 0.7 * near), ctx.currentTime, 1.0);
      set(door, 0.05 * (1 - smooth(4, 26, dd)), 0.6);
    },
    dispose() {
      if (timer) clearInterval(timer);
      timer = 0;
      set(master, 0, 0.2);
      setTimeout(() => {
        dos.forEach((o) => { try { o.stop(); } catch { /* already stopped */ } });
        ctx.close().catch(() => {});
      }, 600);
    },
  };
}
