// The only part of the other reality every visitor loads (a few KB). It reads the mode, shows the
// Reality / Other Side switch once the mirror has been found, and lazy-loads everything else:
// Three.js, GSAP and the environments are only fetched when someone actually goes through.
import { urlMode, getMode, savedMode, saveMode, markFound, discover } from './state.js';
import { LANG, asset } from '../i18n.js';

const TEXT = {
  en: { back: 'Back to reality' },
  fr: { back: 'Retour à la réalité' },
}[LANG];

const root = document.documentElement;
let other = null;          // the loaded other.js module
let busy = Promise.resolve();

const loadOther = () => (other ? Promise.resolve(other) : import('./other.js').then((m) => (other = m)));

/** Switch reality in place (no page reload). push: add a history entry so Back returns. */
export function applyMode(mode, { push = false } = {}) {
  busy = busy.then(async () => {
    if (mode === getMode() && (mode === 'normal' || other?.isMounted())) return;
    saveMode(mode);
    if (push) {
      const url = new URL(location.href);
      if (mode === 'other') url.searchParams.set('reality', 'other'); else url.searchParams.delete('reality');
      history.pushState({ reality: mode }, '', url);
    }
    if (mode === 'other') {
      root.dataset.reality = 'other';
      try { await (await loadOther()).mount(); } catch (err) { console.warn('[reality] could not load', err); root.classList.add('other-2d'); }
    } else {
      other?.unmount();
      delete root.dataset.reality;
      root.classList.remove('other-2d');
    }
    updateSwitch();
    dispatchEvent(new CustomEvent('realitychange', { detail: { mode } }));
  });
  return busy;
}

// ---- the way back: a small fixed pill, only shown on the other side ----
let dock = null;
function updateSwitch() {
  const on = getMode() === 'other';
  if (on && !dock) {
    dock = document.createElement('div');
    dock.className = 'reality-dock';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'reality-back';
    back.innerHTML = `<span aria-hidden="true">←</span> ${TEXT.back}`;
    back.addEventListener('click', () => applyMode('normal', { push: true }));
    dock.append(back);
    document.body.appendChild(dock);
  }
  if (dock) dock.hidden = !on;
}

// ---- the mirror: lying in the leaves of every page's footer (js/mirror.js makes it; this makes it a door) ----
// fetch the portal's tools quietly once someone comes near the mirror, so it opens without a wait
let warmed = false;
function warm() {
  if (warmed) return;
  warmed = true;
  Promise.all([import('./portal.js'), import('gsap'), import('three')]).catch(() => { warmed = false; });
  // the road itself too (code, models, textures), so the build behind the flash has nothing left to download
  import('./other.js').catch(() => {});
  import('./env-world.js').catch(() => {});
  const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const base = new URL(asset('world/'));
  for (const f of ['valley.glb', 'props.glb', ...['asphalt', 'concrete', 'metal', 'rock'].flatMap((n) => [`tex/${n}_c`, `tex/${n}_n`].map((t) => `${t}${mobile ? '-m' : ''}.webp`))]) {
    fetch(new URL(f, base), { priority: 'low' }).catch(() => {});
  }
}

function wireMirror(mirror) {
  const { button } = mirror;
  if (!button || button.dataset.door) return;
  button.dataset.door = '1';
  button.addEventListener('pointerenter', warm);
  button.addEventListener('focus', warm);
  button.addEventListener('touchstart', warm, { passive: true });
  if ('IntersectionObserver' in window) {   // lingering at the bottom of the page, near it
    let timer = 0;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(timer);
      if (e.isIntersecting) timer = setTimeout(() => { warm(); io.disconnect(); }, 1500);
    }, { threshold: 1 });
    io.observe(button);
  }
  let going = false;
  button.addEventListener('click', async () => {
    if (going) return;
    going = true;
    markFound();
    discover('crack');            // the first discovery keeps its old id, so the depth count is unchanged
    try {
      const portal = await import('./portal.js');
      await portal.enterMirror(mirror, () => applyMode('other', { push: true }));
    } catch (err) {
      console.warn('[reality] portal fell back to a simple switch', err);
      await applyMode('other', { push: true });
      scrollTo(0, 0);
    } finally {
      going = false;
    }
  });
}

// ---- start ----
// The <head> snippet decides whether the other side runs at all (.reality-lab): LAB_DEFAULT = true is on for
// everyone; set it to false to keep it to localhost and ?lab=1. ?lab=0 turns it off on one device. When it's off,
// the mirror is only a mirror (js/mirror.js makes no door) and ?reality=other or a saved mode are ignored.
if (root.classList.contains('reality-lab')) {
  const asked = urlMode();
  if (asked === 'other') markFound();
  const start = asked || savedMode();
  if (start === 'other') applyMode('other');
  else { delete root.dataset.reality; if (asked) saveMode('normal'); updateSwitch(); }
  addEventListener('mirror:ready', (e) => wireMirror(e.detail));
  if (window.__mirror) wireMirror(window.__mirror);
  addEventListener('popstate', () => applyMode(urlMode() || 'normal'));
} else {
  delete root.dataset.reality;
}
