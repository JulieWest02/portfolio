import { createForest } from './forest.js';
import { createWind } from './wind.js';
import { createLeaves, createSampler } from './leaves.js';
import { getWeather, effects, PLACES, initialPlace, rememberPlace } from './weather.js';
import { createSound } from './sound.js';
import { setupSoundButton, createLiveLabel } from './live.js';
import { initHeadline } from './headline.js';
import { initStatement } from './statement.js';
import { initScenes } from './scenes.js';
import { asset } from './i18n.js';
import { initFlashlight } from './flashlight.js';

// ---- ambient sound button (always starts silent; a click turns it on) -------
const sound = createSound();
if (new URLSearchParams(location.search).has('debug')) window.__forestSound = sound; // inspect the mix
setupSoundButton(sound);

// the statement's words start dim right away (before the weather loads) and brighten as you scroll
const statement = initStatement();

// project showcases: scroll-linked scenes on the homepage (js/scenes.js); no-op on pages without [data-scene]
initScenes();

// the cursor is a little flashlight that softly lights the forest where it points
initFlashlight();

const img = document.getElementById('forest-img');
const canvas = document.getElementById('forest-gl');
const leavesCanvas = document.getElementById('leaves');
const pictureSource = document.querySelector('.scene picture source');
const cabinLink = document.getElementById('cabin');
const warmth = document.getElementById('warmth');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const portrait = () => innerWidth / innerHeight <= 1;
const layout = portrait() ? 'mobile' : 'desktop';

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
const presetSrc = (preset, snow = false) => asset(`forest-${layout}-${preset}${snow ? '-snow' : ''}.webp`);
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

// the forest fades up out of the dark (css: .forest-loading); the inline script in <head> caps the wait
const revealForest = () => document.documentElement.classList.remove('forest-loading');

async function boot() {
  let place = initialPlace();
  label.mark(place);
  // The forecast alone almost always settles the light, and the rain-radar check after it can take a
  // while: show the still in the forecast's light as soon as it's ready. If the radar changes the
  // light, the animated forest fades in over it in the final light (as when the 1.5 s cap wins).
  let finalShown = false;
  async function showForecastLight(w) {
    const pic = await loadPreset(w.preset, effects(w).snow > 0).catch(() => null);
    if (!pic || finalShown || !document.documentElement.classList.contains('forest-loading')) return;
    pictureSource.srcset = pic.src;
    img.src = pic.src;
    await img.decode().catch(() => {});
    if (!finalShown) revealForest();
  }
  // scene layout and live weather load in parallel
  const [meta, weather] = await Promise.all([
    fetch(asset('scene.json')).then((r) => r.json()),
    getWeather(place, { onForecast: showForecastLight }),
  ]);
  const box = meta[layout];
  let look = lookOf(weather);
  const color = await loadPreset(weather.preset, effects(weather).snow > 0);
  announce(weather);
  if (document.documentElement.classList.contains('forest-loading') || reduceMotion) {
    finalShown = true;
    // still hidden (or no animation): show the still in the live light, so nothing jumps from dusk later
    pictureSource.srcset = color.src;
    img.src = color.src;
    await img.decode().catch(() => {});
  }
  revealForest();
  // let the fade start before the heavy WebGL setup below takes over the main thread
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  let current = weather;
  showLabel(current);
  sound.setScene(current);
  setInterval(() => showLabel(current), 60 * 1000); // keep the local clock ticking
  const iw = color.naturalWidth, ih = color.naturalHeight;
  placeCabin(box, iw, ih);
  addEventListener('resize', () => {
    if ((portrait() ? 'mobile' : 'desktop') !== layout) location.reload(); // swap image set
    else placeCabin(box, iw, ih);
  });

  let forest = null, leaves = null, wind = null;
  // headline hovers: "experiences" sends a gust through the forest and shakes a few leaves loose;
  // clicking it makes the cabin's lights flicker
  initHeadline({
    onGust: (rect) => {
      leaves?.burst(rect, 2 + Math.floor(Math.random() * 3));
      wind?.puff(1, 0.85);
    },
    onFlicker: () => forest?.flicker(),
  });
  if (!reduceMotion) {
    try {
      const data = await load(asset(`data-${layout}.webp`));
      wind = createWind();
      const sampler = createSampler(color, data);
      forest = createForest(canvas, { color, data, cabin: box, wind, sampler, onFlash: () => sound.flash() });
      if (forest) {
        const fx = effects(weather);
        forest.setEffects(fx, true);
        requestAnimationFrame(() => canvas.classList.add('ready'));
        leaves = createLeaves(leavesCanvas, { wind, sampler, iw, ih }); // wind.step() runs in the forest loop
        leaves.setSnow(fx.snow);
      }
    } catch (err) {
      console.warn('Forest animation unavailable, showing the still image.', err);
    }
  }
  if (!forest && img.src !== color.src) { pictureSource.srcset = color.src; img.src = color.src; } // still only: final light

  // Show a weather state: ease the effects, crossfade the light if it changed.
  let request = 0;
  async function applyWeather(w, id) {
    current = w;
    showLabel(w);
    sound.setScene(w);
    const fx = effects(w);
    forest?.setEffects(fx);
    leaves?.setSnow(fx.snow);
    announce(w);
    if (lookOf(w) === look) return;
    const next = await loadPreset(w.preset, fx.snow > 0);
    if (id !== request) return; // a newer switch is on its way
    look = lookOf(w);
    if (forest) forest.setColor(next, 2500);
    else { pictureSource.srcset = next.src; img.src = next.src; }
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

  // warm the other place's weather and image so the first switch feels instant
  setTimeout(async () => {
    const other = Object.keys(PLACES).find((k) => k !== place);
    const w = await getWeather(other);
    load(presetSrc(w.preset, effects(w).snow > 0)).catch(() => {});
  }, 2500);

  // ---- scrolling past the hero: the forest dims, the headline lifts away, the statement rises ----
  const root = document.documentElement;
  // --p goes only on the few elements that use it: set on <html> it would restyle the whole page every frame
  const pEls = [...document.querySelectorAll('.topbar, .shade, .intro')];
  let scrollQueued = false;
  function onScroll() {
    scrollQueued = false;
    const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.75)));
    for (const el of pEls) el.style.setProperty('--p', p.toFixed(3));
    cabinLink.inert = p > 0.3; // the cabin can't be clicked or tabbed to while covered
    forest?.setActive(p < 0.98 && root.dataset.reality !== 'other'); // paused behind the other side
    root.classList.toggle('scrolled', p > 0.25); // the weather toggle tucks away once you scroll
    statement?.update();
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

  cabinLink.addEventListener('pointerenter', () => forest?.setHover(true));
  cabinLink.addEventListener('pointerleave', () => forest?.setHover(false));
  cabinLink.addEventListener('focus', () => forest?.setHover(true));
  cabinLink.addEventListener('blur', () => forest?.setHover(false));

  // "Walk" into the cabin, then open the portfolio. The cabin, "Work" and "View work" all do this.
  const workLinks = [cabinLink, ...document.querySelectorAll(`a[href="${cabinLink.getAttribute('href')}"]`)];
  const walkIn = async (e) => {
    if (reduceMotion || e.metaKey || e.ctrlKey || e.shiftKey) return; // normal navigation
    e.preventDefault();
    const href = e.currentTarget.href;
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
    location.href = href;
  };
  for (const a of new Set(workLinks)) a.addEventListener('click', walkIn);
}

// Coming back with the browser's Back button: clear the transition state.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

boot().catch((err) => { revealForest(); console.warn(err); });
