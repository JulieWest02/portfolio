import { openForest } from './forest-stage.js';
import { createLeaves } from './leaves.js';
import { getWeather, effects, PLACES, initialPlace, rememberPlace, clockState } from './weather.js';
import { createLiveLabel } from './live.js';
import { initHeadline } from './headline.js';
import { initStatement } from './statement.js';
import { initTitles } from './titles.js';
import { initScenes } from './scenes.js';
import { asset } from './i18n.js';
import { initFlashlight } from './flashlight.js';

// the statement's words start dim right away (before the weather loads) and brighten as you scroll
initTitles();
const statement = initStatement();

// project showcases: scroll-linked scenes on the homepage (js/scenes.js); no-op on pages without [data-scene]
initScenes();

// two pictures that play once, on their own, as soon as they are in view (the timing is in css/style.css):
// the five design teams unfold from a closed deck, and the short way from idea to product draws itself
function playWhenSeen(el, target, start, end) {
  if (!el || !('IntersectionObserver' in window)) return;
  el.classList.add(...start);
  new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { end(el); io.disconnect(); }
  }, { threshold: 0.4 }).observe(target);
}
playWhenSeen(document.querySelector('.sec-lead'), document.querySelector('.lead-cards'), ['deals'], (el) => el.classList.add('is-dealt'));
playWhenSeen(document.querySelector('.sw'), document.querySelector('.sw'), ['is-waiting'], (el) => el.classList.remove('is-waiting'));

// the cursor is a little flashlight that softly lights the forest where it points
initFlashlight();

const img = document.getElementById('forest-img');
const canvas = document.getElementById('forest-gl');
const leavesCanvas = document.getElementById('leaves');
const cabinLink = document.getElementById('cabin');
const warmth = document.getElementById('warmth');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const portrait = () => innerWidth / innerHeight <= 1;
const layout = portrait() ? 'mobile' : 'desktop';

// The forest comes in two sizes: the full render, and a smaller copy for screens that can't show more than that.
// Counted in the screen's real pixels, so high-resolution screens always get the full render.
const [FULL_W, FULL_H] = layout === 'mobile' ? [1290, 2796] : [2560, 1440];
const SMALL_W = layout === 'mobile' ? 860 : 1600;
const smallIsEnough = () => Math.max(innerWidth / FULL_W, innerHeight / FULL_H) * (devicePixelRatio || 1) <= SMALL_W / FULL_W;
let small = smallIsEnough();

function load(src) {
  return new Promise((ok, fail) => {
    const i = new Image();
    i.decoding = 'async';
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });
}

// Position the clickable cabin over the cabin in the (object-fit: cover) image.
function placeCabin(box, iw, ih) {
  const vw = innerWidth, vh = innerHeight;
  const s = Math.max(vw / iw, vh / ih);
  const dw = iw * s, dh = ih * s, ox = (vw - dw) / 2, oy = (vh - dh) / 2;
  let x0 = ox + box.x0 * dw, x1 = ox + box.x1 * dw;
  let y0 = oy + box.y0 * dh, y1 = oy + box.y1 * dh;
  const minSize = 56; // comfortable touch target even when the cabin is small
  if (x1 - x0 < minSize) { const c = (x0 + x1) / 2; x0 = c - minSize / 2; x1 = c + minSize / 2; }
  if (y1 - y0 < minSize) { const c = (y0 + y1) / 2; y0 = c - minSize / 2; y1 = c + minSize / 2; }
  Object.assign(cabinLink.style, {
    left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px`,
  });
  cabinLink.classList.add('placed');
  warmth.style.setProperty('--wx', `${((ox + box.cx * dw) / vw) * 100}%`);
  warmth.style.setProperty('--wy', `${((oy + box.cy * dh) / vh) * 100}%`);
}

// snowing: the winter render of the same light (bare aspens, snow on the ground and roof), see snow_scene.py
const presetSrc = (preset, snow = false) => asset(`forest-${layout}-${preset}${snow ? '-snow' : ''}${small ? `-${SMALL_W}` : ''}.webp`);
const lookOf = (w) => w.preset + (effects(w).snow > 0 ? '-snow' : '');

// The lighting image for a weather state, falling back to the plain render, then to the default dusk image.
async function loadPreset(preset, snow = false) {
  if (snow) { try { return await load(presetSrc(preset, true)); } catch { /* no snow render for this light */ } }
  try { return await load(presetSrc(preset)); } catch { return load(asset(`forest-${layout}.webp`)); }
}
// the footer (js/footer.js) follows the same weather
const announce = (w) => {
  document.documentElement.dataset.light = lookOf(w); // the headline's shade follows it (css/hero.css)
  dispatchEvent(new CustomEvent('weatherchange', { detail: { snow: effects(w).snow } }));
};

let switchPlace = () => {};
const label = createLiveLabel((key) => switchPlace(key));
const showLabel = (w) => label.show(w);

// the forest fades up out of the dark (css: .forest-loading); an inline script in <head> covers for this one if it never loads
const revealForest = () => document.documentElement.classList.remove('forest-loading');

const showStill = (pic) => { if (img.src !== pic.src) img.src = pic.src; };

async function boot() {
  window.__forestBoot = true; // the safety net in <head> can stand down
  let place = initialPlace();
  label.mark(place);
  // The forecast alone almost always settles the light, and the rain-radar check after it can take a
  // while: show the still in the forecast's light as soon as it's ready. If the radar changes the
  // light, the animated forest fades in over it in the final light (as when the 1.5 s cap wins).
  let finalShown = false, lit = false;
  async function showForecastLight(w) {
    lit = true;
    const pic = await loadPreset(w.preset, effects(w).snow > 0).catch(() => null);
    if (!pic || finalShown || !document.documentElement.classList.contains('forest-loading')) return;
    showStill(pic);
    await img.decode().catch(() => {});
    if (!finalShown) revealForest();
  }
  // no forecast 1.5 s into the visit: go by the time of day there
  setTimeout(() => { if (!lit) showForecastLight(clockState(place)); }, Math.max(0, 1500 - performance.now()));
  let forest = null, leaves = null, wind = null; // set once the living forest wakes (wakeForest)

  // ---- scrolling past the hero: the forest dims, the headline lifts away, the statement rises ----
  // set up before the weather arrives: a slow forecast must not leave the headline lying over the page
  const root = document.documentElement;
  // --p goes only on the few elements that use it: set on <html> it would restyle the whole page every frame
  const pEls = [...document.querySelectorAll('.topbar, .shade, .intro')];
  const cue = document.querySelector('.scroll-cue');
  cue?.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector(cue.hash).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  let scrollQueued = false;
  function onScroll() {
    scrollQueued = false;
    const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.75)));
    statement?.update(); // first: it reads the layout, everything below only writes
    for (const el of pEls) el.style.setProperty('--p', p.toFixed(3));
    cabinLink.inert = p > 0.3; // the cabin can't be clicked or tabbed to while covered
    if (cue) cue.inert = p > 0.3;
    const seen = p < 0.98 && root.dataset.reality !== 'other'; // paused behind the other side
    forest?.setActive(seen);
    leaves?.setActive(seen);
    root.classList.toggle('scrolled', p > 0.25); // the weather toggle tucks away once you scroll
  }
  addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  addEventListener('realitychange', onScroll);
  onScroll();
  // paragraphs ease into view as they're scrolled to (text stays plain, readable HTML throughout)
  const reveals = [...document.querySelectorAll('.reveal')];
  if (reveals.length && 'IntersectionObserver' in window) {
    root.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    reveals.forEach((r) => io.observe(r));
  }

  // scene layout and live weather load in parallel
  const [meta, weather] = await Promise.all([
    fetch(asset('scene.json')).then((r) => r.json()),
    getWeather(place, { onForecast: showForecastLight }),
  ]);
  const box = meta[layout];
  let look = lookOf(weather);
  lit = true;
  let color = await loadPreset(weather.preset, effects(weather).snow > 0);
  announce(weather);
  if (document.documentElement.classList.contains('forest-loading') || reduceMotion) {
    finalShown = true;
    // still hidden (or no animation): show the still in the live light, so nothing jumps from dusk later
    showStill(color);
    await img.decode().catch(() => {});
  }
  revealForest();
  let current = weather;
  showLabel(current);
  setInterval(() => showLabel(current), 60 * 1000); // keep the local clock ticking
  const iw = FULL_W, ih = FULL_H;
  placeCabin(box, iw, ih);
  addEventListener('resize', () => {
    if ((portrait() ? 'mobile' : 'desktop') !== layout) location.reload(); // swap image set
    else {
      placeCabin(box, iw, ih);
      if (small && !smallIsEnough()) { small = false; sharpen(); } // a bigger window, or a sharper screen
    }
  });

  // headline hovers: "experiences" sends a gust through the forest and shakes a few leaves loose;
  // clicking it makes the cabin's lights flicker
  initHeadline({
    onGust: (rect) => {
      leaves?.burst(rect, 2 + Math.floor(Math.random() * 3));
      wind?.blow(1, 0.85);
    },
    onFlicker: () => forest?.flicker(),
  });
  // The still is up. The living forest is heavy to set up, so it waits until the page has loaded and the browser
  // has a quiet moment; the canvas then fades in over the same picture.
  async function wakeForest() {
    if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
    await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 200)));
    const shown = color;
    const stage = await openForest(canvas, { color, dataSrc: asset(`data-${layout}.webp`), iw, ih, cabin: box });
    if (!stage) { showStill(color); return; }
    ({ forest, wind } = stage);
    if (color !== shown) forest.setColor(color, 0); // the light changed while it was waking
    const fx = effects(current);
    forest.setEffects(fx, true);
    setTimeout(() => stage.canvas.classList.add('ready'), 50); // its first frames are drawn
    leaves = createLeaves(leavesCanvas, { ...stage, iw, ih });
    leaves.setSnow(fx.snow);
    if (new URLSearchParams(location.search).has('debug')) window.__forest = { forest, leaves };
    onScroll();
  }

  // Show a weather state: ease the effects, crossfade the light if it changed.
  let request = 0;
  async function applyWeather(w, id) {
    current = w;
    showLabel(w);
    const fx = effects(w);
    forest?.setEffects(fx);
    leaves?.setSnow(fx.snow);
    announce(w);
    if (lookOf(w) === look) return;
    const next = await loadPreset(w.preset, fx.snow > 0);
    if (id !== request) return; // a newer switch is on its way
    look = lookOf(w);
    color = next;
    if (forest) forest.setColor(next, 2500);
    else showStill(next);
  }
  async function sharpen() {
    const id = request;
    const next = await loadPreset(current.preset, effects(current).snow > 0).catch(() => null);
    if (!next || id !== request) return;
    color = next;
    if (forest) forest.setColor(next, 400);
    else showStill(next);
  }

  switchPlace = async (key) => {
    if (key === place) return;
    place = key;
    rememberPlace(key);
    label.mark(key);
    const id = ++request;
    label.loading(true);
    const w = await getWeather(key);
    if (id === request) await applyWeather(w, id);
    if (id === request) label.loading(false);
  };

  // re-check the selected place every 15 min
  setInterval(async () => {
    const id = ++request;
    const w = await getWeather(place);
    if (id === request) applyWeather(w, id);
  }, 10 * 60 * 1000);

  // reaching for the place switch: fetch the other place's weather and light, so it's ready (or nearly) on the click
  let warmed = 0;
  const warm = async () => {
    if (Date.now() - warmed < 10 * 60 * 1000) return;
    warmed = Date.now();
    const w = await getWeather(Object.keys(PLACES).find((k) => k !== place));
    load(presetSrc(w.preset, effects(w).snow > 0)).catch(() => {});
  };
  for (const on of ['pointerenter', 'focusin', 'touchstart']) document.querySelector('#live .places')?.addEventListener(on, warm, { passive: true });

  cabinLink.addEventListener('pointerenter', () => forest?.setHover(true));
  cabinLink.addEventListener('pointerleave', () => forest?.setHover(false));
  cabinLink.addEventListener('focus', () => forest?.setHover(true));
  cabinLink.addEventListener('blur', () => forest?.setHover(false));

  // "Walk" into the cabin and arrive at the projects, further down this page.
  let walking = false;
  cabinLink.addEventListener('click', async (e) => {
    if (reduceMotion || e.metaKey || e.ctrlKey || e.shiftKey) return; // jump straight there
    e.preventDefault();
    if (walking) return;
    walking = true;
    if (forest) {
      forest.setHover(true);
      setTimeout(() => warmth.classList.add('on'), 750);
      // the zoom runs on animation frames; never let a throttled tab block the link
      await Promise.race([forest.zoomIn(1200), new Promise((r) => setTimeout(r, 1800))]);
    } else {
      img.style.transformOrigin = `${box.cx * 100}% ${box.cy * 100}%`;
      img.style.transform = 'scale(4)';
      warmth.classList.add('on');
      await new Promise((r) => setTimeout(r, 1100));
    }
    // behind the blue light: go to the projects, and put the forest back for the way up
    if (location.hash === cabinLink.hash) document.querySelector(cabinLink.hash).scrollIntoView();
    else location.hash = cabinLink.hash;
    forest?.setHover(false);
    forest?.zoomOut();
    img.style.transform = '';
    warmth.classList.remove('on');
    walking = false;
  });

  if (!reduceMotion) {
    wakeForest().catch((err) => {
      console.warn('Forest animation unavailable, showing the still image.', err);
      showStill(color);
    });
  }
}

// Coming back with the browser's Back button: start the living forest afresh.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

boot().catch((err) => { if (!img.getAttribute('src')) img.src = img.dataset.still; revealForest(); console.warn(err); });
