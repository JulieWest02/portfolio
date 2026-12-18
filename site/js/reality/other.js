// The other side's shell: one fixed WebGL canvas behind the page's real content (the alley and the valley),
// plus the page "dressing". Mounted and unmounted in place, so switching realities never reloads
// the page. Falls back to a 2D CSS world when WebGL isn't available or the world fails to load.
import { discover, depth, onDiscover } from './state.js';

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

function page() {
  if (document.body.classList.contains('home')) return 'home';
  if (document.body.classList.contains('interior')) return 'work';
  if (document.body.classList.contains('case')) return 'case';
  return 'other';
}

/** The projects as they appear on this page (the work page), for the billboards. */
function projects() {
  return [...document.querySelectorAll('.project')].map((p) => ({
    title: p.querySelector('h2')?.textContent.trim() || '',
    sub: p.querySelector('.meta')?.textContent.trim() || 'Project',
    href: p.dataset.href || `#${p.id}`,
  }));
}

function open(href) {
  if (href.startsWith('#')) document.querySelector(href)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  else location.href = href;
}

export async function mount() {
  if (state) return;
  state = { pending: true };
  const p = page();
  const dressing = (p === 'home' ? import('./dress-home.js') : p === 'work' ? import('./dress-work.js') : Promise.resolve(null)).catch(() => null);
  const gl = webgl();
  if (!gl) {
    root.classList.add('other-2d');
    state = { dress: (await dressing)?.dress({ env: null }) };
    return;
  }

  let THREE, createWorld;
  try {
    [THREE, { createWorld }] = await Promise.all([import('three'), import('./env-world.js')]);
  } catch (err) {
    console.warn('[reality] world failed to load', err);
    root.classList.add('other-2d');
    state = { dress: (await dressing)?.dress({ env: null }) };
    return;
  }
  if (!state) return; // unmounted while loading

  const canvas = document.createElement('canvas');
  canvas.className = 'other-env';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const lowEnd = gl < 2 || (navigator.hardwareConcurrency || 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const ratio = Math.min(devicePixelRatio || 1, mobile ? 1.0 : 1.0);   // the world is soft and misty; extra pixels cost more than they show
  renderer.setPixelRatio(ratio);

  let env;
  try {
    env = await createWorld(renderer, {
      mobile, lowEnd, projects: projects(), onOpen: open, startAt: p === 'work' ? 0 : 0.2,   // other pages: where the valley opens
      onDiscover: (id) => discover(id),
    });
  } catch (err) {
    console.warn('[reality] world failed to build', err);
    renderer.dispose(); canvas.remove();
    root.classList.add('other-2d');
    state = { dress: (await dressing)?.dress({ env: null }) };
    return;
  }
  if (!state) { env.dispose(); renderer.dispose(); canvas.remove(); return; }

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

  state = { renderer, env, canvas, pause, onResize, onVis, onStill, offFind, dress: null };
  if (soundWanted) sound?.setOn(true);
  state.dress = (await dressing)?.dress({ env }) || null;
}

export function unmount() {
  if (!state) return;
  const s = state;
  state = null;
  s.dress?.destroy?.();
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
