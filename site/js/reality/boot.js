// The only part of the other reality every visitor loads (a few KB). It reads the mode, shows the
// Reality / Other Side switch once the crack has been found, and lazy-loads everything else:
// Three.js, GSAP and the environments are only fetched when someone actually goes through.
import { urlMode, getMode, savedMode, saveMode, markFound, discover } from './state.js';
import { LANG, asset } from '../i18n.js';

const TEXT = {
  en: {
    back: 'Back to reality',
    crack: 'A small crack in the page. Step through to the other side.',
    hint: 'Don’t tap on the crack',
  },
  fr: {
    back: 'Retour à la réalité',
    crack: 'Une petite fissure dans la page. Passez de l’autre côté.',
    hint: 'Ne touchez pas à la fissure',
  },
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

// ---- the way back, and the ambience switch: small fixed pills, only shown on the other side ----
let dock = null, snd = null;
const SOUND_KEY = 'reality-sound';
const soundPref = () => { try { return localStorage.getItem(SOUND_KEY) === '1'; } catch { return false; } };
const SPEAKER = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
  + '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none"/><path class="wave" d="M15.5 9a4 4 0 0 1 0 6"/>'
  + '<path class="wave" d="M18 6.5a7.5 7.5 0 0 1 0 11"/><path class="mute" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg>';
function setSound(on) {
  snd.setAttribute('aria-pressed', String(on));
  try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch { /* private mode */ }
  loadOther().then((m) => m.setSound(on)).catch(() => {});
}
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
    snd = document.createElement('button');
    snd.type = 'button';
    snd.className = 'reality-sound';
    snd.setAttribute('aria-label', 'Ambient sound');
    snd.title = 'Ambient sound';
    snd.setAttribute('aria-pressed', 'false');
    snd.innerHTML = SPEAKER;
    snd.addEventListener('click', () => setSound(snd.getAttribute('aria-pressed') !== 'true'));
    dock.append(back, snd);
    document.body.appendChild(dock);
    // remembered as on: browsers only allow audio after a gesture, so it starts with the first click or key
    if (soundPref()) {
      snd.setAttribute('aria-pressed', 'true');
      const start = (ev) => {
        removeEventListener('pointerdown', start, true); removeEventListener('keydown', start, true);
        if (ev.target !== snd && snd.getAttribute('aria-pressed') === 'true') setSound(true);
      };
      addEventListener('pointerdown', start, true); addEventListener('keydown', start, true);
    }
  }
  if (dock) dock.hidden = !on;
}

// ---- the crack: one on every page, just after the page's main call to action ----
const CRACK_PATH = 'M8 26 22 23 29 27 41 20 52 24 60 17 71 22 79 19 90 25 101 21 112 24M52 24l3 7-4 6M79 19l4-7';
const CRACK_SPINE = 'M8 26 22 23 29 27 41 20 52 24 60 17 71 22 79 19 90 25 101 21 112 24';   // the long line the spark runs along

function placeCrack() {
  const body = document.body.classList;
  // home: under "View work" · work: after the last book · about and case studies: in the closing section
  const [host, after] = body.contains('home') ? [document.querySelector('.statement-inner'), null]
    : body.contains('interior') ? [document.querySelector('.projects-hall')?.parentElement, document.querySelector('.projects-hall')]
    : [document.querySelector('.case-close') || document.querySelector('main'), null];
  if (!host) return null;
  const wrap = document.createElement('div');
  wrap.className = 'crack-wrap';
  wrap.innerHTML = `
    <button type="button" class="crack" aria-label="${TEXT.crack}">
      <svg viewBox="0 0 120 46" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="crack-iris" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="120" y2="46">
            <stop offset="0" stop-color="#1f8fa6"/><stop offset=".3" stop-color="#73e0ff"/><stop offset=".55" stop-color="#e6f8ff"/>
            <stop offset=".78" stop-color="#ffb866"/><stop offset="1" stop-color="#73e0ff"/>
            <animateTransform attributeName="gradientTransform" type="rotate" values="0 60 23;360 60 23" dur="9s" repeatCount="indefinite"/>
          </linearGradient>
        </defs>
        <path class="crack-lip" d="${CRACK_PATH}"/>
        <path class="crack-edge" d="${CRACK_PATH}"/>
        <path class="crack-light" d="${CRACK_PATH}" pathLength="1"/>
        <path class="crack-spark" d="${CRACK_SPINE}" pathLength="1"/>
      </svg>
    </button>
    <span class="crack-hint" aria-hidden="true">${TEXT.hint}</span>`;
  if (after) after.after(wrap); else host.appendChild(wrap);
  return wrap;
}

function wireCrack() {
  const wrap = document.querySelector('.crack-wrap') || placeCrack();
  const crack = wrap?.querySelector('.crack');
  if (crack) {
    // the hint is part of the invitation: clicking it is clicking the crack
    wrap.querySelector('.crack-hint')?.addEventListener('click', () => crack.click());
    // it tears itself open the first time it scrolls into view, so the eye goes to it
    if ('IntersectionObserver' in window) {
      const seen = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { wrap.classList.add('seen'); seen.disconnect(); }
      }, { threshold: 0.6 });
      seen.observe(wrap);
    } else wrap.classList.add('seen');
    // fetch the portal's tools quietly once someone lingers near the crack, so it opens without a wait
    let warmed = false;
    const warm = () => {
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
    };
    // the glow widens and the edges stir as the cursor comes near (measured at most once a frame)
    let px = 0, py = 0, nearQueued = false, lastNear = -1;
    const measure = () => {
      nearQueued = false;
      const r = crack.getBoundingClientRect();
      const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
      const n = Math.round(Math.max(0, 1 - d / 260) * 50) / 50;
      if (n !== lastNear) { lastNear = n; crack.style.setProperty('--near', n); }
      if (n > 0.2) warm();
    };
    const near = (e) => { px = e.clientX; py = e.clientY; if (!nearQueued) { nearQueued = true; requestAnimationFrame(measure); } };
    // it only glows, breathes and listens while it's on screen; off screen it costs nothing
    const svg = crack.querySelector('svg');
    const live = (on) => {
      wrap.classList.toggle('awake', on);
      if (on) { addEventListener('pointermove', near, { passive: true }); svg?.unpauseAnimations?.(); }
      else { removeEventListener('pointermove', near); svg?.pauseAnimations?.(); }
    };
    if ('IntersectionObserver' in window) {
      live(false);
      new IntersectionObserver(([e]) => live(e.isIntersecting), { rootMargin: '120px 0px' }).observe(wrap);
    } else live(true);
    crack.addEventListener('focus', warm);
    crack.addEventListener('touchstart', warm, { passive: true });
    if ('IntersectionObserver' in window) {
      let timer = 0;
      const io = new IntersectionObserver(([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting) timer = setTimeout(() => { warm(); io.disconnect(); }, 1500); // lingering at the bottom
      }, { threshold: 1 });
      io.observe(crack);
    }
    crack.addEventListener('click', async () => {
      if (crack.classList.contains('opening')) return;
      markFound();
      discover('crack');
      crack.classList.add('opening');
      try {
        const portal = await import('./portal.js');
        await portal.enter(crack, () => applyMode('other', { push: true }));
      } catch (err) {
        console.warn('[reality] portal fell back to a simple switch', err);
        await applyMode('other', { push: true });
        scrollTo(0, 0);
      } finally {
        crack.classList.remove('opening');
      }
    });
  }
}

// ---- start ----
// The <head> snippet decides whether the other side runs at all (.reality-lab): LAB_DEFAULT = true is on for
// everyone; set it to false to keep it to localhost and ?lab=1. ?lab=0 turns it off on one device. When it's off,
// the crack stays hidden (css/other.css) and ?reality=other or a saved mode are ignored.
if (root.classList.contains('reality-lab')) {
  const asked = urlMode();
  if (asked === 'other') markFound();
  const start = asked || savedMode();
  if (start === 'other') applyMode('other');
  else { delete root.dataset.reality; if (asked) saveMode('normal'); updateSwitch(); }
  wireCrack();
  addEventListener('popstate', () => applyMode(urlMode() || 'normal'));
} else {
  delete root.dataset.reality;
}
