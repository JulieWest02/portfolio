// The user journey (svg.flow): a light travels the connectors and goes once around every step before moving on.
// Two journeys take turns: a first visit, then a returning player. It runs while it is on screen, and it can be paused.
// On narrow screens the diagram is wider than the screen and scrolls along with the light, until someone scrolls it.
// Without JavaScript, or with reduced motion, it is simply the diagram.
const fig = document.querySelector('[data-flow]');
const svg = fig?.querySelector('svg.flow');
const SPEED = 430;   // diagram units a second
const GAP = 500;     // ms of rest where a journey picks up somewhere else
// a step, or [connector, step]; null: the light fades and starts again from the next step
const JOURNEYS = [
  ['splash', ['l-first', 'first'], ['l-onboard', 'onboard'], ['l-tutorial', 'tutorial'], ['l-back', 'returning'], ['l-apps', 'apps'],
    ['l-details', 'details'], ['l-download', 'download'], ['l-play', 'play'], ['l-earn', 'earn'],
    null, 'rewards', ['l-gift', 'gift'], ['l-spend', 'spend'], ['l-redeem', 'redeem']],
  ['splash', ['l-return', 'returning'], ['l-apps', 'apps'], ['l-recent', 'recent'], ['l-play2', 'play'], ['l-earn', 'earn'],
    null, 'apps', ['l-rewards', 'rewards'], ['l-notif', 'notif']],
];

if (svg && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const $ = (id) => svg.querySelector(`[data-id="${id}"]`);
  const dot = svg.querySelector('.flow-dot');
  const steps = {};
  for (const g of svg.querySelectorAll('.step')) {
    const shape = g.querySelector('.shape'), trace = shape.cloneNode();
    trace.setAttribute('class', 'trace');
    shape.after(trace);
    steps[g.dataset.id] = { g, shape, trace, len: shape.getTotalLength(), x: g.getBBox().x + g.getBBox().width / 2 };
  }
  const nearest = (s, p) => { // where on a step's outline a point is
    let best = 0, d = Infinity;
    for (let l = 0; l < s.len; l += 3) { const q = s.shape.getPointAtLength(l), e = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (e < d) { d = e; best = l; } }
    return best;
  };
  // each journey becomes legs: along a connector, or around a step
  const plans = JOURNEYS.map((list) => {
    const legs = [];
    list.forEach((item, i) => {
      if (!item) { legs.push({ kind: 'rest', ms: GAP }); return; }
      const [line, id] = Array.isArray(item) ? item : [null, item], s = steps[id], next = list[i + 1];
      if (line) { const el = $(line); legs.push({ kind: 'line', el, len: el.getTotalLength() }); }
      const from = line ? nearest(s, $(line).getPointAtLength($(line).getTotalLength())) : 0;
      let extra = 0, dir = 1;
      if (Array.isArray(next)) { // once around, then on to the side where the next connector leaves, the shorter way
        const cw = (nearest(s, $(next[0]).getPointAtLength(0)) - from + s.len) % s.len;
        extra = cw <= s.len / 2 ? cw : s.len - cw; dir = cw <= s.len / 2 ? 1 : -1;
      }
      legs.push({ kind: 'step', s, from, dir, len: s.len + extra });
    });
    legs.push({ kind: 'rest', ms: 1800, last: true });
    return legs;
  });

  let j = 0, leg = 0, at = 0, last = 0, raf = 0, seen = false, paused = false, follow = true, glow = 0;
  const scroller = fig.querySelector('.flow-scroll');
  const setTrace = (s, from, dir, n) => { // the outline lights up behind the light, wrapping past the outline's start
    const a = dir > 0 ? from : (from - n + s.len) % s.len, over = a + n - s.len;
    s.trace.style.strokeDasharray = n >= s.len ? 'none' : over > 0 ? `${over} ${a - over} ${s.len - a} 0` : `0 ${a} ${n} ${s.len}`;
  };
  const clear = () => { for (const s of Object.values(steps)) s.g.classList.remove('on', 'done'); };
  function enter(l) {
    if (l.kind !== 'step') return;
    l.s.g.classList.remove('done'); l.s.g.classList.add('on');
    if (follow && scroller.scrollWidth > scroller.clientWidth + 4) {
      const k = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      scroller.scrollTo({ left: (l.s.x - svg.viewBox.baseVal.x) * k - scroller.clientWidth / 2, behavior: 'smooth' });
    }
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(now - last, 50); last = now;
    const l = plans[j][leg];
    at += dt * (l.kind === 'rest' ? 1 : SPEED / 1000);
    const end = l.kind === 'rest' ? l.ms : l.len, d = Math.min(at, end);
    glow += ((l.kind === 'rest' ? 0 : 1) - glow) * 0.14;
    dot.style.opacity = glow.toFixed(3);
    if (l.kind !== 'rest') {
      const p = l.kind === 'line' ? l.el.getPointAtLength(d) : l.s.shape.getPointAtLength((((l.from + l.dir * d) % l.s.len) + l.s.len) % l.s.len);
      dot.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
      if (l.kind === 'step') setTrace(l.s, l.from, l.dir, d);
    } else if (l.last && at > l.ms * 0.55) clear();
    if (at >= end) {
      if (l.kind === 'step') { l.s.g.classList.remove('on'); l.s.g.classList.add('done'); }
      at = 0; leg++;
      if (leg >= plans[j].length) { leg = 0; j = (j + 1) % plans.length; clear(); }
      enter(plans[j][leg]);
    }
    run();
  }
  const run = () => { if (!raf && seen && !paused) raf = requestAnimationFrame(frame); };
  const start = () => { last = performance.now(); run(); };

  const button = fig.querySelector('.cs-video-toggle');
  button.hidden = false;
  button.addEventListener('click', () => {
    paused = !paused;
    button.setAttribute('aria-pressed', String(paused));
    button.setAttribute('aria-label', paused ? 'Play the user journey' : 'Pause the user journey');
    if (!paused) start();
  });
  for (const e of ['pointerdown', 'wheel', 'keydown']) scroller.addEventListener(e, () => { follow = false; }, { passive: true });
  svg.classList.add('is-live');
  enter(plans[0][0]);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) start(); }, { threshold: 0.25 }).observe(fig);
}
