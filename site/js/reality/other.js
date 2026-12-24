// The other side's shell: one fixed WebGL canvas (the road) behind the Lab (lab/lab.js), the hidden space the mirror
// opens onto. Mounted and unmounted in place, so switching realities never reloads the page. Falls back to a 2D
// CSS world when WebGL isn't available or the world fails to load; the Lab works the same over either.
import { discover, depth, onDiscover } from './state.js';
import { UI, EXPLORATIONS } from './lab/content.js';

const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// phones and tablets get the lighter world; ?quality=high or ?quality=low overrides it (for QA)
const forced = new URLSearchParams(location.search).get('quality');
const mobile = forced === 'low' || (forced !== 'high' && matchMedia('(max-width: 760px), (pointer: coarse)').matches);

let state = null;
let sound = null, soundWanted = false;   // ambience (world-sound.js), loaded the first time someone turns it on

export const isMounted = () => !!state;

function webgl() {
  try { const c = document.createElement('canvas'); return c.getContext('webgl2') ? 2 : c.getContext('webgl') ? 1 : 0; } catch { return 0; }
}

/** The road's three doorways hold the Lab's first three explorations. */
function doors() {
  return EXPLORATIONS.slice(0, 3).map((x) => ({ title: x.title, sub: `${UI.exploration} ${x.num}`, href: `lab:${x.id}`, cta: UI.doorCta }));
}
const openDoor = (href) => { if (href.startsWith('lab:')) state?.lab?.open(href.slice(4)); };

/** The Lab over whatever world there is (env: the road, or null). Never throws: no Lab is better than no page. */
const labModule = () => import('./lab/lab.js').catch((err) => { console.warn('[reality] lab failed to load', err); return null; });
async function mountLab(env) {
  try { return (await labModule())?.mountLab({ env }) ?? null; } catch (err) { console.warn('[reality] lab failed', err); return null; }
}

export async function mount() {
  if (state) return;
  const me = state = { pending: true, lab: null };
  // the Lab goes up straight away; the road is built behind it and handed over when it's ready
  const labReady = mountLab(null).then((lab) => { if (state === me) me.lab = lab; else lab?.destroy(); return lab; });
  // the 2D world: drifting colour fields (css/other.css), with the same Lab over them
  const flat = async () => { root.classList.add('other-2d'); await labReady; };
  const gl = webgl();
  if (!gl) return flat();

  let THREE, createWorld;
  try {
    [THREE, { createWorld }] = await Promise.all([import('three'), import('./env-world.js')]);
  } catch (err) {
    console.warn('[reality] world failed to load', err);
    return flat();
  }
  if (state !== me) return; // unmounted while loading

  const canvas = document.createElement('canvas');
  canvas.className = 'other-env';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const lowEnd = gl < 2 || (navigator.hardwareConcurrency || 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // the world is soft and misty, but on a sharp desktop screen 1x shows as blur and blocky grain next to the crisp type;
  // 1.5x is about twice the pixels and reads sharp. Phones stay at 1x. Slow machines still step down (env.degrade).
  const ratio = Math.min(devicePixelRatio || 1, mobile || lowEnd ? 1.0 : 1.5);
  renderer.setPixelRatio(ratio);

  let env;
  try {
    env = await createWorld(renderer, {
      mobile, lowEnd, projects: doors(), onOpen: openDoor, startAt: 0,   // the walk starts at the top of the Lab
      onDiscover: (id) => discover(id),
    });
  } catch (err) {
    console.warn('[reality] world failed to build', err);
    renderer.dispose(); canvas.remove();
    return flat();
  }
  if (state !== me) { env.dispose(); renderer.dispose(); canvas.remove(); return; }
  const lab = await labReady;
  if (state !== me) { env.dispose(); renderer.dispose(); canvas.remove(); return; }

  env.setStrange((depth() - 1) / 3);
  const offFind = onDiscover((id, level) => env.setStrange((level - 1) / 3));

  const onResize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    env.resize(innerWidth, innerHeight, ratio);
    if (reduceMotion) { env.update(0, 1); env.render(); }
  };
  onResize();
  addEventListener('resize', onResize);

  let last = performance.now(), t0 = last, raf = 0;
  let slowFrames = 0, fastFrames = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const real = now - last;
    const dt = Math.min(0.1, real / 1000); last = now;
    env.update((now - t0) / 1000, dt);
    env.render();
    if (sound && env.listen) sound.update(env.listen(), dt);
    // adaptive quality: ~2 s of genuinely slow frames (under ~40 fps) steps quality down once.
    // Gaps over 250 ms (a background tab, a hiccup) don't count.
    if (real < 250) {
      slowFrames = real > 25 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
      if (slowFrames > 90) { slowFrames = 0; env.degrade?.(); }
      // and the other way, once: ~2 s of frames under 12 ms (a strong GPU on a fast screen) earns ambient occlusion
      fastFrames = real < 12 ? fastFrames + 1 : 0;
      if (fastFrames > 150) { fastFrames = -1e9; env.upgrade?.(); }
    }
  };
  const play = () => { if (!raf && !reduceMotion) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const pause = () => { cancelAnimationFrame(raf); raf = 0; };
  const onVis = () => (document.hidden ? pause() : play());
  document.addEventListener('visibilitychange', onVis);
  // reduced motion: a still world, redrawn only when the view changes (scroll)
  const onStill = () => { env.update(0, 1); env.render(); };
  if (reduceMotion) addEventListener('scroll', onStill, { passive: true });

  env.update(0, 1);
  env.render();
  requestAnimationFrame(() => canvas.classList.add('ready'));
  play();

  state = { renderer, env, canvas, pause, onResize, onVis, onStill, offFind, lab };
  lab?.attach(env);
  if (soundWanted) sound?.setOn(true);
}

export function unmount() {
  if (!state) return;
  const s = state;
  state = null;
  s.lab?.destroy?.();
  sound?.setOn(false);
  root.classList.remove('other-2d');
  if (!s.renderer) return;
  s.pause();
  s.offFind?.();
  removeEventListener('resize', s.onResize);
  removeEventListener('scroll', s.onStill);
  document.removeEventListener('visibilitychange', s.onVis);
  s.env.dispose();
  s.renderer.dispose();
  s.renderer.forceContextLoss();
  s.canvas.remove();
}

/** Ambient sound on or off. Only ever called from a click, so the browser lets the audio start. */
export async function setSound(on) {
  soundWanted = on;
  if (on && !sound) {
    try { sound = (await import('./world-sound.js')).createSound(); } catch (err) { console.warn('[reality] no sound', err); return; }
  }
  sound?.setOn(soundWanted && !!state);
}

/** For QA: the live world (scene, camera). */
export const debugEnv = () => state?.env ?? null;

/** For QA: what the GPU still holds. */
export const gpuInfo = () => state?.renderer?.info.memory ?? null;

/** For QA: render the current frame and return it as an image (the preview pane can't screenshot WebGL reliably). */
export function snapshot() {
  if (!state?.env) return null;
  const t = performance.now() / 1000;
  for (let i = 0; i < 40; i++) state.env.update(t + i * 0.05, 0.05);   // let the camera settle first
  state.env.render();
  return state.canvas.toDataURL('image/jpeg', 0.85);
}
