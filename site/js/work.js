// Work page: inside the cabin. The room is a soft backdrop; the books (projects) are the focus.
// The window shows the same live time/weather as the forest (Bordeaux or Aspen).
import { getWeather, effects, initialPlace, rememberPlace, clockState } from './weather.js';
import { createLiveLabel } from './live.js';
import { asset } from './i18n.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const layout = innerWidth / innerHeight <= 1 ? 'mobile' : 'desktop';
const $ = (id) => document.getElementById(id);
const stage = $('stage'), view = $('view'), outside = $('outside'), inside = $('inside'), glass = $('glass');
// the window always uses the wide (desktop) forest image; CSS frames a stretch away from the cabin

function load(src) {
  return new Promise((ok, fail) => {
    const i = new Image();
    i.decoding = 'async';
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });
}
const interiorFor = (w) => (w.preset === 'night' || w.preset === 'dusk' ? 'night' : 'day');

/** Show a picture in an <img> with a soft fade (the old one, if there is one, fades out first). The latest call wins. */
const wanted = new Map();
async function showImage(el, src) {
  if (wanted.get(el) === src) return;
  wanted.set(el, src);
  try { await load(src); } catch { wanted.delete(el); return; }
  if (wanted.get(el) !== src) return;
  if (el.getAttribute('src') && !reduceMotion) {
    el.classList.add('fading');
    await new Promise((r) => setTimeout(r, 500));
    if (wanted.get(el) !== src) return;
  }
  el.src = src;
  await el.decode().catch(() => {});
  el.classList.remove('fading');
}
const showInside = (w) => showImage(inside, asset(`interior-${layout}-${interiorFor(w)}.webp`));
// The view outside comes in two sizes, like the homepage's forest (js/main.js): the smaller copy only where the
// window is so small that the screen can't show more. 1.65: its height in the window (css); 1.12: the room's deepest zoom.
let look = null;
function showOutside(preset = look) {
  look = preset;
  const small = view.clientHeight * 1.65 * 1.12 * (devicePixelRatio || 1) <= 900;
  return showImage(outside, asset(`forest-desktop-${preset}${small ? '-1600' : ''}.webp`));
}

// ---- layout: size the room to cover the viewport, place the window, glows ------
let meta = null, aspect = 16 / 9;
function placeRoom() {
  const vw = innerWidth, vh = innerHeight;
  const w = Math.max(vw, vh * aspect), h = w / aspect;
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  if (!meta) return;
  const [a, b, c] = meta.window;
  const pad = 0.01;
  const x0 = Math.min(a[0], b[0], c[0]) - pad, x1 = Math.max(a[0], b[0], c[0]) + pad;
  const y0 = Math.min(a[1], b[1], c[1]) - pad, y1 = Math.max(a[1], b[1], c[1]) + pad;
  for (const el of [view, glass]) {
    Object.assign(el.style, {
      left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%`,
    });
  }
  // the glass canvas only draws inside the triangular window
  const rel = (p) => `${((p[0] - x0) / (x1 - x0)) * 100}% ${((p[1] - y0) / (y1 - y0)) * 100}%`;
  glass.style.clipPath = `polygon(${rel(a)}, ${rel(b)}, ${rel(c)})`;
  const put = (el, p) => Object.assign(el.style, { left: `${p[0] * 100}%`, top: `${p[1] * 100}%` });
  put($('stove-glow'), meta.stove);
  put($('lamp-glow'), meta.lamp);
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  glass.width = Math.round(glass.clientWidth * dpr);
  glass.height = Math.round(glass.clientHeight * dpr);
}

// ---- gentle scroll parallax: the room drifts and leans in as you go deeper -----
function parallax() {
  const max = document.documentElement.scrollHeight - innerHeight || 1;
  const p = Math.min(1, scrollY / max);
  document.documentElement.classList.toggle('scrolled', scrollY > innerHeight * 0.25); // tuck the weather toggle away
  stage.style.transform = `translate(-50%, calc(-50% - ${p * 28}px)) scale(${1.06 + p * 0.06})`;
}

// ---- weather on the window: drops on the glass, snow, fog, stars, lightning ----
const fx = { rain: 0, snow: 0, fog: 0, stars: 0, thunder: false, fogCol: [0.7, 0.72, 0.75] };
const drops = [], flakes = [], stars = [];
let lastT = 0, nextFlash = 0, flash = 0;
function glassFrame(t) {
  requestAnimationFrame(glassFrame);
  const ctx = glass.getContext('2d');
  const W = glass.width, H = glass.height;
  const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 1 / 60;
  lastT = t;
  ctx.clearRect(0, 0, W, H);
  const k = W / 800; // scale details with the window size

  if (fx.stars > 0.01) {
    if (!stars.length) for (let i = 0; i < 90; i++) stars.push({ x: Math.random(), y: Math.random() * 0.45, p: Math.random() * 6 });
    for (const s of stars) {
      ctx.globalAlpha = fx.stars * (0.35 + 0.35 * Math.sin(t / 900 + s.p));
      ctx.fillStyle = '#e8eeff';
      ctx.fillRect(s.x * W, s.y * H, 1.4 * k, 1.4 * k);
    }
  }
  if (fx.snow > 0.01) {
    while (flakes.length < 160 * fx.snow) flakes.push({ x: Math.random() * W, y: -Math.random() * H, r: (0.8 + Math.random() * 2.2) * k, v: (25 + Math.random() * 35) * k, ph: Math.random() * 6 });
    ctx.fillStyle = '#f2f5ff';
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.y += f.v * dt;
      f.x += Math.sin(t / 1300 + f.ph) * 10 * k * dt;
      if (f.y > H) { if (flakes.length > 160 * fx.snow) { flakes.splice(i, 1); continue; } f.y = -5; f.x = Math.random() * W; }
      ctx.globalAlpha = 0.75;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
  }
  if (fx.fog > 0.01) {
    const [r, g, b] = fx.fogCol.map((v) => Math.round(v * 255));
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, `rgba(${r},${g},${b},${0.35 * fx.fog})`);
    grd.addColorStop(1, `rgba(${r},${g},${b},${0.75 * fx.fog})`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
  }
  if (fx.rain > 0.01) {
    // distant rain outside: faint slanted streaks
    ctx.globalAlpha = 0.18 * fx.rain;
    ctx.strokeStyle = '#cfd8e6';
    ctx.lineWidth = 1 * k;
    ctx.beginPath();
    for (let i = 0; i < 70 * fx.rain; i++) {
      const x = ((i * 97.3 + t * 0.6) % (W + 40)) - 20, y = ((i * 53.7 + t * 1.4) % (H + 60)) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 4 * k, y + 22 * k);
    }
    ctx.stroke();
    // drops on the glass: bead up, pause, then run down leaving a faint trail
    while (drops.length < 90 * fx.rain) drops.push({ x: Math.random() * W, y: Math.random() * H, r: (1.5 + Math.random() * 3.5) * k, v: 0, wait: Math.random() * 3 });
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.wait -= dt;
      if (d.wait <= 0) { d.v = Math.min(d.v + 140 * k * dt, (40 + d.r * 18) * k); if (Math.random() < dt * 0.6) { d.wait = Math.random() * 1.5; d.v = 0; } }
      const y0 = d.y;
      d.y += d.v * dt;
      if (d.v > 0) {
        ctx.globalAlpha = 0.12;
        ctx.strokeStyle = '#dfe8f5';
        ctx.lineWidth = d.r * 0.6;
        ctx.beginPath(); ctx.moveTo(d.x, y0 - d.r * 3); ctx.lineTo(d.x, d.y); ctx.stroke();
      }
      if (d.y > H + 10) { if (drops.length > 90 * fx.rain) { drops.splice(i, 1); continue; } d.y = -10; d.x = Math.random() * W; d.v = 0; }
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#e6eef8';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 0.8, d.r, 0, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.25, d.y - d.r * 0.35, d.r * 0.25, 0, 6.283); ctx.fill();
    }
  }
  // lightning: the window flashes
  if (fx.thunder) {
    const now = t / 1000;
    if (!nextFlash) nextFlash = now + 4;
    if (now > nextFlash) { flash = 1; nextFlash = now + 8 + Math.random() * 17; }
  }
  if (flash > 0.01) {
    ctx.globalAlpha = flash * 0.6;
    ctx.fillStyle = '#dde6ff';
    ctx.fillRect(0, 0, W, H);
    flash *= Math.pow(0.02, dt);
  }
  ctx.globalAlpha = 1;
}


// ---- the books: each opens as you scroll through its section ------------------------
// Scrolling through a project's tall section drives two CSS variables on it:
//   --open  (0..1)  the cover swinging open around the spine
//   --shots (0..1)  the project image landing on the right-hand page
// Without JS, or with reduced motion, the books stay open (CSS default of 1), so nothing is hidden.
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Scroll to a book at the point where it lies open, with its picture on the page (without the opening, to its top). */
const OPEN_AT = 0.82;
function goToBook(p, behavior) {
  const r = p.getBoundingClientRect();
  const run = document.documentElement.classList.contains('js-books') ? Math.max(0, r.height - innerHeight) * OPEN_AT : 0;
  scrollTo({ top: scrollY + r.top + run, behavior });
}
const bookFor = (hash) => (/^#project-\d+$/.test(hash) ? document.querySelector(hash) : null);

// the scroll button glides to the first book, closed, so it opens as you go on; the project list goes to an open one
// (without JS they are plain links)
document.querySelector('.scroll-cue')?.addEventListener('click', (e) => {
  e.preventDefault();
  document.querySelector(e.currentTarget.hash).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
});
for (const a of document.querySelectorAll('.work-list a')) {
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const p = bookFor(a.hash);
    goToBook(p, reduceMotion ? 'auto' : 'smooth');
    if (e.detail === 0) p.querySelector('.book-link').focus({ preventScroll: true }); // from the keyboard: carry on from that book
  });
}

function watchBooks() {
  const projects = [...document.querySelectorAll('.project')];
  if (!projects.length || reduceMotion) return;
  document.documentElement.classList.add('js-books'); // gives each section its scroll length
  let queued = false;
  const update = () => {
    queued = false;
    const vh = innerHeight;
    let anyOpen = false;
    for (const p of projects) {
      const r = p.getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      const t = clamp01(-r.top / span); // 0 when the section's top reaches the top of the screen, 1 at its end
      let open = smooth(clamp01((t - 0.17) / 0.4));
      let shots = clamp01((t - 0.5) / 0.3);
      if (p.classList.contains('kb')) { open = 1; shots = 1; } // keyboard focus inside: show it open
      p.style.setProperty('--open', open.toFixed(4));
      p.style.setProperty('--shots', shots.toFixed(4));
      p.toggleAttribute('data-open', open > 0.9);
      if (open > 0.25 && r.top < vh * 0.6 && r.bottom > vh * 0.4) anyOpen = true;
    }
    document.body.classList.toggle('focus', anyOpen); // the room dims a little more behind an open book
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  for (const p of projects) {
    p.addEventListener('focusin', () => { p.classList.add('kb'); queue(); });
    p.addEventListener('focusout', () => { p.classList.remove('kb'); queue(); });
  }
  update();
}
// ---- a book with a case study opens it when clicked anywhere --------------------
// (the link inside each book stays the keyboard and screen-reader path)
function wireBookLinks() {
  for (const p of document.querySelectorAll('.project[data-href]')) {
    const book = p.querySelector('.book');
    book.style.cursor = 'pointer';
    book.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let new-tab clicks through
      e.preventDefault();
      if (reduceMotion) { location.href = p.dataset.href; return; }
      document.body.classList.add('turning'); // the room fades to paper, like turning to the page
      setTimeout(() => { location.href = p.dataset.href; }, 360);
    });
  }
}

// ---- weather state -> outside view, interior light, glass effects --------
function applyEffects(w) {
  const e = effects(w);
  Object.assign(fx, { rain: e.rain, snow: e.snow, fog: e.fog, stars: e.stars, thunder: e.thunder, fogCol: e.fogCol });
  outside.classList.toggle('wet', e.rain > 0.2);
}

async function boot() {
  watchBooks();
  wireBookLinks();
  // arriving from "← Work" on a project page: show its book open. Reload and Back keep the visitor's own place.
  const target = bookFor(location.hash);
  if (target && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    goToBook(target, 'auto');
    // the browser jumps to the link's own spot (the closed book) once more when the page has loaded: open it again
    const again = () => requestAnimationFrame(() => { if (Math.abs(target.getBoundingClientRect().top) < 4) goToBook(target, 'auto'); });
    if (document.readyState === 'complete') again(); else addEventListener('load', () => setTimeout(again), { once: true });
  }

  let place = initialPlace();
  let request = 0;
  const label = createLiveLabel((key) => switchPlace(key));
  label.mark(place);
  // the room's own light only depends on the time of day there, so it needn't wait for the weather
  showInside(clockState(place));
  // the forecast alone nearly always settles the view outside; the rain radar after it can take a while
  let settled = false;
  const room = fetch(asset('interior.json')).then((r) => r.json()).catch(() => null);
  const weather = getWeather(place, { onForecast: async (f) => { await room; if (!settled) showOutside(f.preset); } });
  const m = await room;
  meta = m && m[layout];
  aspect = meta ? meta.aspect : aspect;
  placeRoom();
  parallax();
  addEventListener('resize', () => { placeRoom(); parallax(); if (look) showOutside(); });

  const w = await weather;
  settled = true;
  let current = w;
  showInside(w);
  showOutside(w.preset);
  label.show(w);
  applyEffects(w);
  if (!reduceMotion) {
    let pq = false; // one parallax update per frame, however many scroll events arrive
    addEventListener('scroll', () => { if (!pq) { pq = true; requestAnimationFrame(() => { pq = false; parallax(); }); } }, { passive: true });
    requestAnimationFrame(glassFrame);
  } else {
    glassFrame(0); // one still frame (fog veil, stars) without animation
  }
  setInterval(() => label.show(current), 60 * 1000);

  async function apply(next, id) {
    current = next;
    label.show(next);
    applyEffects(next);
    await Promise.all([
      showOutside(next.preset),
      showInside(next),
    ]);
    if (id === request) label.loading(false);
  }
  async function switchPlace(key) {
    if (key === place) return;
    place = key;
    rememberPlace(key);
    label.mark(key);
    label.loading(true);
    const id = ++request;
    const next = await getWeather(key);
    if (id === request) apply(next, id);
  }
  setInterval(async () => {
    const id = ++request;
    const next = await getWeather(place);
    if (id === request) apply(next, id);
  }, 10 * 60 * 1000);
}

addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
boot().catch((err) => {
  console.warn(err);
  for (const el of [inside, outside]) { if (!el.getAttribute('src')) el.src = el.dataset.still; el.classList.remove('fading'); }
});
