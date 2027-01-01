// Scroll scenes: reusable, scroll-linked project showcases (no libraries).
//
// Markup contract (see the Fast Track showcase in index.html):
//   <article class="showcase" data-scene="name"
//            data-steps='{"stepA":[start,end], "stepB":[start,end]}'   ← scene progress windows, 0..1
//            data-play="stepB">                                          ← steps that still animate when not pinned
//     <div class="sc-stage"> ...  [data-play-el] ... </div>
//   </article>
//
// Pinned (wide screens, motion allowed): the article is a tall track and .sc-stage is position: sticky, so the page
// scrolls normally and nothing is hijacked. Each frame sets --p (0..1 through the track) and one variable per step
// (--stepA, --stepB, each 0..1) on the article only; CSS turns them into transforms and opacity. data-active names
// the current step (for step rails).
//
// Not pinned (phones, portrait tablets, reduced motion, or no JS): CSS lays the scene out as a normal vertical story
// in its final state. Steps listed in data-play run once, over time, when [data-play-el] scrolls into view
// (and are simply final under reduced motion).
//
// Counters: any [data-count] inside a scene counts from data-from to data-to while its step (data-step) runs,
// over the part of the step given by data-span ("start,end", default "0,1"), formatted by data-fmt:
//   clock (seconds → m:ss) · int (10,000) · money ($100K) · pct (200%) · k (575K; French 575 000).
//   data-prefix is always shown (e.g. "+"); a suffix such as "+" is written in the element's text, so it appears once the count lands.
// The element's own text is the final value and never changes, so search engines, AI tools and screen readers always
// read the real number. The moving number goes in data-now, which css/style.css draws on top ([data-count][data-now]).
//
// A scene can add a hook in SCENES for anything else CSS can't do.

const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const pinMQ = matchMedia('(min-width: 900px) and (min-height: 600px) and (min-aspect-ratio: 1/1)');
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => t * t * (3 - 2 * t);

/** Optional per-scene hooks, keyed by data-scene: init(el), update(el, values, p). */
export const SCENES = {};

const FR = document.documentElement.lang.startsWith('fr');
const FORMATS = {
  clock: (v) => { const t = Math.round(v); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; },
  int: (v) => Math.round(v).toLocaleString(FR ? 'fr-FR' : 'en-US'),
  money: FR
    ? (v) => (v >= 1000 ? `${Math.round(v / 1000)} k$` : `${Math.round(v)} $`)
    : (v) => (v >= 1000 ? `$${Math.round(v / 1000)}K` : `$${Math.round(v)}`),
  pct: FR ? (v) => `${Math.round(v)} %` : (v) => `${Math.round(v)}%`,
  k: FR ? (v) => Math.round(v).toLocaleString('fr-FR') : (v) => (v >= 1000 ? `${Math.round(v / 1000)}K` : `${Math.round(v)}`),
};

function makeCounters(el) {
  return [...el.querySelectorAll('[data-count]')].map((c) => {
    const [a, b] = (c.dataset.span || '0,1').split(',').map(Number);
    return {
      c, step: c.dataset.step, a, b, last: null,
      from: Number(c.dataset.from || 0), to: Number(c.dataset.to),
      fmt: FORMATS[c.dataset.fmt] || FORMATS.int, prefix: c.dataset.prefix || '',
    };
  });
}

function runCounters(counters, values) {
  for (const k of counters) {
    const v = values[k.step];
    if (v == null) continue;
    const t = smooth(clamp01((v - k.a) / (k.b - k.a)));
    const now = t >= 1 ? null : k.prefix + k.fmt(k.from + (k.to - k.from) * t); // null: landed, show the real text
    if (now === k.last) continue;
    k.last = now;
    if (now === null) delete k.c.dataset.now; else k.c.dataset.now = now;
  }
}

export function initScenes(hooks = SCENES) {
  const scenes = [...document.querySelectorAll('[data-scene]')].map((el) => {
    let steps = {};
    try { steps = JSON.parse(el.dataset.steps || '{}'); } catch { /* bad config: no steps */ }
    const hook = hooks[el.dataset.scene] ? Object.create(hooks[el.dataset.scene]) : null;
    hook?.init?.(el);
    return { el, steps, hook, counters: makeCounters(el), rail: [...el.querySelectorAll('.sc-rail [data-step]')], play: (el.dataset.play || '').split(/\s+/).filter(Boolean), visible: false, played: false, raf: 0 };
  });
  if (!scenes.length) return null;

  let pinned = false;

  const apply = (s, values, p) => {
    for (const [k, v] of Object.entries(values)) s.el.style.setProperty(`--${k}`, v.toFixed(4));
    if (p != null) {
      s.el.style.setProperty('--p', p.toFixed(4));
      let active = '';
      for (const [k, [a]] of Object.entries(s.steps)) if (p >= a - 0.015) active = k;
      if (s.el.dataset.active !== active) {
        s.el.dataset.active = active;
        for (const li of s.rail) li.classList.toggle('is-active', li.dataset.step === active);
      }
    }
    for (const li of s.rail) li.style.setProperty('--fill', (values[li.dataset.step] ?? 0).toFixed(3));
    runCounters(s.counters, values);
    s.hook?.update?.(s.el, values, p);
  };

  const fromProgress = (s, p) => {
    const values = {};
    for (const [k, [a, b]] of Object.entries(s.steps)) values[k] = clamp01((p - a) / (b - a));
    return values;
  };

  // pinned: progress through the tall track
  let queued = false;
  const frame = () => {
    queued = false;
    if (!pinned) return;
    for (const s of scenes) {
      if (!s.visible) continue;
      const r = s.el.getBoundingClientRect();
      const span = r.height - innerHeight;
      const p = span > 0 ? clamp01(-r.top / span) : 1;
      apply(s, fromProgress(s, p), p);
    }
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };

  // not pinned: final state, except data-play steps, which run once when their element is seen
  const playOnce = (s) => {
    if (s.played) return;
    s.played = true;
    const final = Object.fromEntries(Object.keys(s.steps).map((k) => [k, 1]));
    if (reduceMQ.matches || !s.play.length) { apply(s, final, 1); return; }
    const t0 = performance.now(), dur = 1600;
    const tick = (now) => {
      const t = clamp01((now - t0) / dur);
      const values = { ...final };
      for (const k of s.play) values[k] = t;
      apply(s, values, 1);
      if (t < 1 && !pinned) s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  };

  const visibleIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const s = scenes.find((x) => x.el === e.target);
      if (s) s.visible = e.isIntersecting;
    }
    request();
  });
  const playIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting || pinned) continue;
      const s = scenes.find((x) => x.el.contains(e.target));
      if (s) { playOnce(s); playIO.unobserve(e.target); }
    }
  }, { threshold: 0.45 });

  const setMode = () => {
    pinned = pinMQ.matches && !reduceMQ.matches;
    for (const s of scenes) {
      cancelAnimationFrame(s.raf);
      s.el.classList.toggle('is-pinned', pinned);
      if (pinned) continue;
      // static: show the final state; data-play steps wait at 0 until seen (or are final with reduced motion)
      const values = Object.fromEntries(Object.keys(s.steps).map((k) => [k, s.played || reduceMQ.matches || !s.play.includes(k) ? 1 : 0]));
      apply(s, values, 1);
      const target = s.el.querySelector('[data-play-el]');
      if (target && !s.played) playIO.observe(target);
    }
    request();
  };

  // clicking a step tab scrolls (natively, smoothly) to where that step begins
  for (const s of scenes) {
    for (const li of s.rail) li.addEventListener('click', () => {
      const win = s.steps[li.dataset.step];
      if (!pinned || !win) return;
      const top = s.el.getBoundingClientRect().top + scrollY;
      const span = s.el.offsetHeight - innerHeight;
      scrollTo({ top: top + span * (win[0] + (win[1] - win[0]) * 0.2), behavior: 'smooth' });
    });
  }

  for (const s of scenes) visibleIO.observe(s.el);
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  pinMQ.addEventListener?.('change', setMode);
  reduceMQ.addEventListener?.('change', setMode);
  setMode();
  return { refresh: request };
}
