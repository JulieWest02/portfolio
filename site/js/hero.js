// The homepage headline: "I design products for people, developers, and AI agents."
// The finished sentence is real HTML (index.html), so it reads the same without this script, with reduced
// motion, to screen readers and to AI agents. This file plays the 16-second opening on top of it, once per
// visit: the full stop opens into a phone, unfolds into </>, gathers into a small character, and the
// character pulls the sentence into place. Shapes: js/hero-rig.js. Styles: css/hero.css.
import { FOOT, KEYS, bud, phone, brackets, creature, reach, dot, live, createRigView } from './hero-rig.js';

const page = document.documentElement;
const h1 = document.querySelector('h1.headline'), root = h1.querySelector('.kh');
const $ = (s) => root.querySelector(s);
const button = document.getElementById('hero-play');

const COL = { dusk: [160, 170, 246], sage: [169, 196, 160], ember: [245, 143, 82], ink: [242, 233, 221], dark: [38, 20, 10] };
const WORDS = [['people', 'people'], ['dev', 'developers'], ['ai', 'AI agents']];
const EYE = { people: COL.dusk, dev: COL.sage, ai: COL.dark };
const HOLD = { people: 2.9, dev: 2.1, ai: 3.3 };

let gsap = null, tl = null, R = null, M = null, wipe = null, blink = null;
let l2, slot, text, el, rig;
const chars = {};

function mount() {
  const layer = document.createElement('span');
  layer.className = 'kh-live';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `<span class="kh-l2"><span class="kh-probe"></span><span class="kh-text"><span class="kh-slot">${
    WORDS.map(([k, w]) => `<span class="kh-w kh-${k}">${w}</span>`).join('')}</span></span><span class="kh-obj"><svg class="kh-rig"></svg></span></span>`;
  root.append(layer);
  l2 = $('.kh-l2'); slot = $('.kh-slot'); text = $('.kh-text');
  el = Object.fromEntries(WORDS.map(([k]) => [k, $(`.kh-l2 .kh-${k}`)]));
  rig = createRigView($('.kh-rig'));
  WORDS.forEach(([k]) => split(k));
}

// split into letters without losing the kerning: remember where each letter sat, then nudge it back
function split(k) {
  const node = el[k], str = node.textContent, r = document.createRange();
  node.textContent = str;
  const xs = [...str].map((_, i) => { r.setStart(node.firstChild, i); r.setEnd(node.firstChild, i + 1); return r.getBoundingClientRect().left; });
  node.innerHTML = [...str].map((c) => `<span class="kc">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  chars[k] = [...node.children];
  const x0 = chars[k][0].getBoundingClientRect().left - xs[0];
  chars[k].forEach((c, i) => { const d = xs[i] + x0 - c.getBoundingClientRect().left; if (Math.abs(d) > 0.05) c.style.marginLeft = `${d}px`; });
}

function measure() {
  const b = l2.getBoundingClientRect(), F = parseFloat(getComputedStyle(l2).fontSize);
  const w = Object.fromEntries(WORDS.map(([k]) => [k, el[k].getBoundingClientRect().width]));
  return { F, w, base: $('.kh-l2 .kh-probe').getBoundingClientRect().bottom - b.top, drop: parseFloat(getComputedStyle(root).getPropertyValue('--kh-drop')) * parseFloat(getComputedStyle(h1).fontSize) };
}

// where the object lives in each state, in px from the start of the second line. Words start on the margin and
// the opening bracket hangs outside it; on narrow screens the word moves in by just what the bracket needs.
function layout() {
  const { F, w, base } = M, mid = base - 0.35 * F;
  const at = (cx, em, cy = mid) => ({ cx, cy, s: (em * F) / 100 });
  const open = Math.max(-0.3 * F, 6 + 0.18 * F - h1.getBoundingClientRect().left), xd = open + 0.3 * F, e = xd + w.dev, s = 0.0124 * F;
  return {
    lead: [0, xd, 0], P: at(w.people + 0.4 * F, 1.06), L: at(open, 0.98), S: at(e + 0.27 * F, 0.98), Rr: at(e + 0.62 * F, 0.98),
    C: { cx: w.ai + 0.47 * F, cy: base - (FOOT - 50) * s, s }, // standing on the baseline
    Dot: at(w.people + 0.12 * F, 1, base - 0.06 * F), cdir: -1,
  };
}

// the object is the light: letters near it take its colour, letters further off fall back to the page's off-white
function light() {
  const near = { people: COL.dusk, dev: COL.sage, ai: COL.ember };
  for (const [k] of WORDS) {
    const n = chars[k].length - 1;
    chars[k].forEach((c, i) => {
      const t = i / n, d = k === 'dev' ? 1 - Math.abs(2 * t - 1) : 1 - t, a = 0.34 + 0.66 * (1 - d) ** 1.4;
      c.style.color = `rgb(${COL.ink.map((v, j) => Math.round(v + (near[k][j] - v) * a))})`;
    });
  }
}

function toPose(p, at, dur, ease, { gap = 0, order = KEYS, body = true } = {}) {
  order.forEach((k, i) => {
    tl.to(R.s[k].p, { endArray: p.s[k].p, duration: dur, ease }, at + i * gap);
    tl.to(R.s[k].w, { endArray: p.s[k].w, duration: dur, ease }, at + i * gap);
    tl.to(R.s[k], { a: p.s[k].a, duration: dur * 0.6, ease: 'none' }, at + i * gap);
  });
  if (body) {
    tl.to(R.body, { endArray: p.body, duration: dur, ease }, at);
    tl.to(R, { bodyA: p.bodyA, er: p.er, duration: dur * 0.7, ease: 'power2.out' }, at);
    tl.to(R.eyes, { endArray: p.eyes, duration: dur, ease }, at);
  }
}
const pivot = (p, at) => tl.set(R, { pivot: [...p.pivot] }, at);
const tint = (c, e, at, dur) => { tl.to(R.color, { endArray: c, duration: dur, ease: 'none' }, at); tl.to(R.eye, { endArray: e, duration: dur, ease: 'none' }, at); };

const width = (k, at, dur, ease = 'sweep') => tl.to(slot, { width: M.w[k], duration: dur, ease }, at);

function blinkAt(at) { tl.to(R, { open: 0, duration: 0.07, ease: 'power2.in' }, at).to(R, { open: 1, duration: 0.13, ease: 'power2.out' }, at + 0.09); }
function meet(at, L) { // it wakes, notices the word, leans in and touches the nearest letter
  const t = L.cdir, list = t > 0 ? chars.ai : [...chars.ai].reverse(), e = R.look;
  blinkAt(at + 0.25);
  tl.to(R, { ex: t * e, ey: -e * 0.25, duration: 0.22, ease: 'power3.out' }, at + 0.62);
  tl.to(R, { rot: t * 9, sx: 1.05, sy: 0.95, duration: 0.42, ease: 'gather' }, at + 0.8);
  const edge = t > 0 ? L.lead[2] + 0.02 * M.F : M.w.ai + 0.01 * M.F, away = creature(L.C, t).s.TR.p;
  tl.to(R.s.TR.p, { endArray: reach(L.C, t, edge - t * 0.06 * M.F), duration: 0.3, ease: 'power2.out' }, at + 0.82); // out it comes, hesitates
  tl.to(R.s.TR.p, { endArray: reach(L.C, t, edge), duration: 0.12, ease: 'power3.in' }, at + 1.25);
  tl.to(R, { dx: t * 0.025 * M.F, duration: 0.26, ease: 'power3.in' }, at + 1.12);
  // the touch: the letter tips, and the nudge travels down the word as width
  tl.to(list[0], { rotation: t * 9, x: t * 0.03 * M.F, transformOrigin: t > 0 ? '100% 100%' : '0% 100%', duration: 0.1, ease: 'power2.out' }, at + 1.36)
    .to(list[0], { rotation: 0, x: 0, duration: 0.9, ease: 'elastic.out(1.1,0.35)' }, at + 1.47);
  list.forEach((c, i) => tl.to(c, { '--wg': 620, '--wd': 91, duration: 0.14, ease: 'power2.out' }, at + 1.4 + i * 0.045).to(c, { '--wg': 380, '--wd': 100, duration: 0.5, ease: 'power2.inOut' }, at + 1.54 + i * 0.045));
  // startled, pleased with itself, then settles
  tl.to(R, { dx: -t * 0.03 * M.F, rot: -t * 5, sx: 0.93, sy: 1.09, ex: t * e * 1.1, duration: 0.18, ease: 'power3.out' }, at + 1.42);
  tl.to(R.s.TR.p, { endArray: away, duration: 0.24, ease: 'power3.out' }, at + 1.42);
  tl.to(R, { dx: 0, rot: 0, sx: 1, sy: 1, duration: 0.8, ease: 'elastic.out(1,0.45)' }, at + 1.62);
  blinkAt(at + 2.05);
  tl.to(R, { ex: 0, ey: 0, duration: 0.3, ease: 'power2.inOut' }, at + 2.5);
}
function use(at, L) { // someone uses the phone: a press, and the word answers
  const F = M.F;
  tl.to(R, { yaw: 24, duration: 0.9, ease: 'sine.inOut' }, at).to(R, { yaw: -10, duration: 1.1, ease: 'sine.inOut' }, at + 0.9).to(R, { yaw: 0, duration: 0.5, ease: 'sine.inOut' }, at + 2);
  const p = phone(L.P), short = phone(L.P);
  ['I2', 'I3'].forEach((k, i) => { // the little page loads
    const q = short.s[k].p.map((v, j) => (j % 2 ? v : p.s[k].p[0] + (v - p.s[k].p[0]) * 0.25));
    tl.to(R.s[k].p, { endArray: q, duration: 0.25, ease: 'power2.in' }, at + 0.5 + i * 0.06).to(R.s[k].p, { endArray: p.s[k].p, duration: 0.5, ease: 'power3.out' }, at + 0.85 + i * 0.1);
  });
  tl.to(R, { press: 0.025 * F, sx: 0.97, sy: 0.96, duration: 0.09, ease: 'power2.in' }, at + 1.42).to(R, { press: 0, sx: 1, sy: 1, duration: 0.6, ease: 'elastic.out(1.1,0.4)' }, at + 1.52);
  tl.to(chars.people, { yPercent: -9, rotation: (i) => (i % 2 ? 2.5 : -2.5), duration: 0.16, ease: 'power2.out', stagger: { each: 0.05, from: 'end' } }, at + 1.52);
  tl.to(chars.people, { yPercent: 0, rotation: 0, duration: 0.7, ease: 'elastic.out(1,0.45)', stagger: { each: 0.05, from: 'end' } }, at + 1.68);
}
function clamp(at, L) { // the brackets take the measure of the word, once
  const g = 0.055 * M.F, n = chars.dev.length, shift = (k, d) => R.s[k].p.map((_, i) => (i % 2 ? 0 : d));
  const b = brackets(L.L, L.S, L.Rr), t = { TL: g, BL: g, TR: -g, BR: -g, I1: -g * 0.8, I2: -g * 0.8, I3: -g * 0.8, I4: -g * 0.8 };
  for (const k of KEYS) {
    const o = shift(k, t[k]);
    tl.to(R.s[k].p, { endArray: b.s[k].p.map((v, i) => v + o[i]), duration: 0.22, ease: 'power3.in' }, at);
    tl.to(R.s[k].p, { endArray: b.s[k].p, duration: 0.5, ease: 'expo.out' }, at + 0.24);
  }
  tl.to(chars.dev, { x: (i) => (0.5 - i / (n - 1)) * g * 1.7, duration: 0.2, ease: 'power3.in' }, at + 0.03);
  tl.to(chars.dev, { x: 0, duration: 0.5, ease: 'expo.out', stagger: { each: 0.008, from: 'center' } }, at + 0.25);
}

// ---- the timeline ------------------------------------------------------------------------------------
function choreograph(L) {
  const P = phone(L.P), B = brackets(L.L, L.S, L.Rr), C = creature(L.C, L.cdir);
  gsap.set(text, { x: L.lead[0] }); gsap.set(slot, { width: M.w.people });
  gsap.set(el.people, { visibility: 'visible' });

  // arrival: the sentence's own full stop dips, springs up, and opens
  const D = dot(L.Dot, 6.6), air = bud({ ...L.P, cy: L.P.cy - 0.1 * M.F }, 0.16);
  R = live(D, COL.ink); R.look = 5 * L.C.s; R.gr = 44 * L.C.s;
  tl.to(R, { sx: 1.3, sy: 0.7, duration: 0.24, ease: 'power2.inOut' }, 0.9);
  tl.to(R, { sx: 0.86, sy: 1.2, duration: 0.12, ease: 'power2.out' }, 1.14);
  toPose(air, 1.14, 0.34, 'power2.out');
  tl.to(R, { sx: 1, sy: 1, duration: 0.2 }, 1.3);
  pivot(P, 1.48);
  toPose(P, 1.46, 0.75, 'burst');
  tint(COL.dusk, EYE.people, 1.3, 0.5);
  let t = 2.1;
  tl.addLabel('people', t);
  use(t, L); t += HOLD.people;

  // people -> developers: the case opens along its hinges; the page inside falls into line as a slash
  tl.addLabel('toDev', t);
  pivot(P, t);
  tl.to(R, { sx: 0.93, sy: 1.04, duration: 0.2, ease: 'power2.inOut' }, t).to(R, { sx: 1, sy: 1, duration: 0.3, ease: 'power2.out' }, t + 0.2);
  const T1 = t + 0.18;
  const here = brackets({ ...L.P, cx: L.P.cx - 0.32 * M.F }, L.P, { ...L.P, cx: L.P.cx + 0.32 * M.F });
  toPose(here, T1, 0.5, 'hinge', { gap: 0.02 });
  toPose(B, T1 + 0.46, 0.95, 'sweep', { gap: 0 });
  tl.set(R, { wipe: 1 }, T1 + 0.4); // the brackets themselves uncover the new word
  tl.set(el.dev, { visibility: 'visible' }, T1 + 0.4); tl.set(chars.dev, { opacity: 1, x: 0 }, T1 + 0.4);
  tl.set(el.people, { visibility: 'hidden' }, T1 + 1.36); tl.set(R, { wipe: 0 }, T1 + 1.4);
  width('dev', T1 + 0.46, 0.95); tl.to(text, { x: L.lead[1], duration: 0.95, ease: 'sweep' }, T1 + 0.46);
  tl.addLabel('developers', T1 + 1.42); t = T1 + 1.42;
  tint(COL.sage, EYE.dev, T1, 0.6);
  clamp(t + 0.55, L); t += HOLD.dev;

  // developers -> AI agents: everything is drawn to one point, held, let go
  tl.addLabel('toAgents', t);
  const knot = { ...creature({ ...L.C, s: L.C.s * 0.62 }, L.cdir, 0), er: 0 };
  const burstOrder = ['TL', 'TR', 'I1', 'I2', 'I3', 'I4', 'BL', 'BR'];
  const hit = t + 0.74;
  const far = brackets({ ...L.C, cx: L.C.cx - 0.2 * M.F }, L.C, { ...L.C, cx: L.C.cx + 0.2 * M.F });
  toPose(far, t, 0.82, 'gather');
  tl.set(R, { wipe: 2 }, t); tl.set(el.ai, { visibility: 'visible' }, t); tl.set(chars.ai, { opacity: 1 }, t);
  tl.fromTo(chars.ai, { '--wd': 78, '--wg': 240 }, { '--wd': 100, '--wg': 380, duration: 0.7, ease: 'power3.out', stagger: 0.03, immediateRender: false }, t + 0.25);
  width('ai', t, 0.82, 'gather'); tl.to(text, { x: L.lead[2], duration: 0.82, ease: 'gather' }, t);
  tl.set(el.dev, { visibility: 'hidden' }, t + 0.82); tl.set(R, { wipe: 0 }, t + 0.84);
  toPose(knot, hit, 0.26, 'power3.in');
  pivot(C, hit + 0.26);
  // the strokes knock together into a block; it pops up, finds its feet, lands
  const up = hit + 0.27;
  tl.to(R, { dy: -0.2 * M.F, sx: 0.92, sy: 1.1, duration: 0.2, ease: 'power2.out' }, up);
  toPose(C, up, 0.3, 'power2.out', { gap: 0.012, order: burstOrder });
  tl.to(R, { dy: 0, duration: 0.17, ease: 'power2.in' }, up + 0.2);
  tl.to(R, { sx: 1.17, sy: 0.8, duration: 0.08, ease: 'power2.out' }, up + 0.37).to(R, { sx: 1, sy: 1, duration: 0.75, ease: 'elastic.out(1.1,0.38)' }, up + 0.45);
  tint(COL.ember, EYE.ai, hit, 0.3); tl.to(R, { glow: 1, duration: 0.6, ease: 'power2.out' }, hit + 0.2);
  tl.set(R, { open: 0.1 }, hit); tl.to(R, { open: 1, duration: 0.2, ease: 'power2.out' }, hit + 0.86);
  t = hit + 1.15;
  tl.addLabel('agents', t);
  meet(t, L); t += HOLD.ai;
  settle(t - 0.1, L);
}

// the three voices come together and the sentence is whole. The character pulls it into place.
function settle(at, L) {
  const S = (c) => $(`.kh-static ${c}`), box = (n) => n.getBoundingClientRect();
  const k = parseFloat(getComputedStyle(h1).fontSize) / M.F, o = box(l2), p = box(S('.sp'));
  const x = p.left - o.left, y = p.bottom - o.top - M.base;
  gsap.set(l2, { transformOrigin: `0 ${M.base}px` });
  const t = L.cdir;
  tl.addLabel('settle', at);
  tl.to(R, { sx: 1.1, sy: 0.88, ex: -t * R.look, duration: 0.26, ease: 'power2.inOut' }, at); // looks where it is going, crouches
  tl.to(l2, { x, y, scale: k, duration: 1.05, ease: 'sweep' }, at + 0.24);
  tl.to(R.s.TR.p, { endArray: reach(L.C, t, M.w.ai + 0.01 * M.F), duration: 0.22, ease: 'power3.out' }, at + 0.04);
  tl.to(R, { rot: 9, duration: 0.24, ease: 'power2.out' }, at + 0.26);
  [[0.28, 0.2, 0.17], [0.5, 0.2, 0.15], [0.72, 0.18, 0.09]].forEach(([o, d, h]) => {
    tl.to(R, { dy: -h * M.F, sx: 0.95, sy: 1.07, duration: d * 0.5, ease: 'power2.out' }, at + o).to(R, { dy: 0, sx: 1.06, sy: 0.92, duration: d * 0.5, ease: 'power2.in' }, at + o + d * 0.5);
  });
  tl.to(R.s.TR.p, { endArray: creature(L.C, t).s.TR.p, duration: 0.25, ease: 'power3.out' }, at + 1.2);
  tl.to(root, { y: M.drop, duration: 1.05, ease: 'sweep' }, at + 0.24);
  tl.fromTo([S('.s1'), S('.s1c')], { opacity: 0, yPercent: 26, rotation: 5, transformOrigin: '20% 85%' }, { opacity: 1, yPercent: 0, rotation: 0, duration: 0.8, ease: 'back.out(1.4)', stagger: 0.08, immediateRender: false }, at + 0.5);
  tl.fromTo(S('.s2'), { opacity: 1, clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -2% -20% 0)', duration: 0.8, ease: 'sweep', immediateRender: false }, at + 0.36);
  tl.fromTo(S('.s2c'), { opacity: 0 }, { opacity: 1, duration: 0.4, immediateRender: false }, at + 0.86);
  tl.to(R, { rot: 0, sx: 1.05, sy: 0.95, duration: 0.14, ease: 'power2.in' }, at + 1.0).to(R, { sx: 1, sy: 1, duration: 0.8, ease: 'elastic.out(1,0.4)' }, at + 1.14);
  tl.to(R, { ex: t * R.look, duration: 0.3, ease: 'power3.out' }, at + 1.35); // back to its work
  blinkAt(at + 1.75);
  tl.addLabel('end', at + 2.3); tl.to({}, { duration: 0.01 }, at + 2.3);
}

function draw() {
  // the cursor has its attention, except while it is looking at something in particular
  const free = R.glow * (1 - Math.min(1, Math.hypot(R.ex, R.ey) / R.look));
  R.gx = gaze.x * R.look * free; R.gy = gaze.y * R.look * free;
  rig.draw(R, tl.time());
  // the word is uncovered exactly where the brackets are, so type and object can't drift apart
  const wp = R.wipe || 0;
  if (wp !== wipe && !wp) for (const [k] of WORDS) el[k].style.clipPath = '';
  wipe = wp;
  if (wp) {
    const lead = gsap.getProperty(text, 'x'), g = 0.05 * M.F, v = R.s.TL.p[18] - lead - g, l = R.s.TL.p[0] - lead + g, r = Math.min(R.s.TR.p[0], R.s.I3.p[18]) - lead - g;
    const inside = (n) => `inset(-30% ${n.toFixed(1)}px -30% ${l.toFixed(1)}px)`;
    const now = wp === 1 ? ['dev', 'people'] : ['dev', 'ai'];
    el.dev.style.clipPath = inside(M.w.dev - r);
    const other = el[now[1]], ow = M.w[now[1]];
    other.style.clipPath = `inset(-30% ${(ow - v).toFixed(1)}px -30% -40px)`;
  }
}

function build() {
  tl?.kill(); blink?.kill(); blink = null;
  gsap.set([root, l2, ...root.querySelectorAll('.s1, .s1c, .s2, .s2c'), text, slot, ...Object.values(el), ...Object.values(chars).flat()], { clearProps: 'transform,opacity,visibility,width,clipPath' });
  Object.values(chars).flat().forEach((c) => { c.style.removeProperty('--wd'); c.style.removeProperty('--wg'); });
  M = measure(); light(); wipe = null;
  tl = gsap.timeline({ paused: true, onUpdate: draw, onComplete: rest });
  choreograph(layout()); draw();
}

// ---- at rest nothing runs except a blink every few seconds ----------------------------------------------
function rest() {
  blink?.kill();
  blink = gsap.timeline({ repeat: -1, repeatDelay: 4.6, onUpdate: draw }).to(R, { open: 0, duration: 0.07 }, 2).to(R, { open: 1, duration: 0.14 });
  if (gaze.on) lookUp();
  sync();
}
const lookUp = () => gsap.to(R, { ex: 0, ey: 0, duration: 0.35, ease: 'power2.out', overwrite: 'auto', onUpdate: draw }); // from the word to the cursor

// ---- the eyes follow the cursor, whether the character is the moving one or the still one in the HTML ----
const gaze = { x: 0, y: 0, tx: 0, ty: 0, on: false, raf: 0 };
const stillEyes = $('.kh-static .eyes');
function follow(e) {
  if (away()) return;
  const alive = root.classList.contains('is-live'), b = (alive ? $('.kh-rig path') : stillEyes.ownerSVGElement).getBoundingClientRect();
  const x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, d = Math.hypot(x, y) || 1, far = Math.min(1, d / (b.width * 1.5));
  gaze.tx = (x / d) * far * 1.15; gaze.ty = (y / d) * far * 0.85;
  if (!gaze.on) { gaze.on = true; if (!alive) gaze.x = -1; else if (blink) lookUp(); }
  gaze.raf ||= requestAnimationFrame(glance);
}
function glance() {
  gaze.x += (gaze.tx - gaze.x) * 0.2; gaze.y += (gaze.ty - gaze.y) * 0.2;
  const more = Math.abs(gaze.tx - gaze.x) + Math.abs(gaze.ty - gaze.y) > 0.01;
  gaze.raf = more ? requestAnimationFrame(glance) : 0;
  if (!root.classList.contains('is-live')) stillEyes.setAttribute('transform', `translate(${(gaze.x * 5).toFixed(2)} ${(gaze.y * 5).toFixed(2)})`);
  else if (tl.paused() || done()) draw(); // while the timeline runs, it draws
}

// ---- playing, pausing, replaying -------------------------------------------------------------------------
let held = false; // paused by the visitor
const away = () => document.hidden || scrollY > innerHeight * 0.7 || page.dataset.reality === 'other';
const done = () => !tl || tl.progress() === 1;
function sync() {
  const state = done() ? 'replay' : held ? 'play' : 'pause';
  if (button.dataset.state !== state) {
    button.dataset.state = state;
    button.querySelector('span').textContent = button.dataset[`label${state[0].toUpperCase()}${state.slice(1)}`];
  }
  if (!tl) return;
  const off = away();
  if (!done()) tl.paused(held || off);
  blink?.paused(off);
}

async function load() {
  const [g, c] = await Promise.all([import('gsap'), import('gsap/CustomEase.js'), document.fonts.ready,
    ...['italic 340 60px Fraunces', '300 60px "JetBrains Mono"', '380 60px "Mona Sans"', '300 60px "Noto Serif"'].map((f) => document.fonts.load(f, 'AIagentsdvlopr').catch(() => {}))]);
  g.gsap.registerPlugin(c.CustomEase);
  c.CustomEase.create('hinge', 'M0,0 C0.3,0 0.2,1 1,1');               // people <-> developers: a clean mechanical fold
  c.CustomEase.create('sweep', 'M0,0 C0.55,0 0.12,1 1,1');             // brackets crossing the line
  c.CustomEase.create('burst', 'M0,0 C0.1,0.9 0.25,1.13 0.46,1.07 0.66,1.01 0.8,1 1,1'); // fast out, a little too far, settle
  c.CustomEase.create('gather', 'M0,0 C0.5,-0.16 0.5,1 1,1');          // a breath in before moving
  return g.gsap;
}
function start() {
  if (!l2) {
    mount();
    let wide = innerWidth, timer;
    addEventListener('resize', () => { // only the width matters: phones resize the height as their toolbar hides
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (innerWidth === wide) return;
        wide = innerWidth;
        const at = tl.time(), end = done();
        build(); tl.time(at); draw();
        end ? rest() : sync();
      }, 150);
    });
    addEventListener('scroll', sync, { passive: true });
    document.addEventListener('visibilitychange', sync);
    addEventListener('realitychange', sync);
  }
  root.classList.add('is-live');
  page.classList.remove('kh-wait');
  held = false;
  build(); sync();
}
// clear the finished sentence away gently, back to "I design products for"
async function rewind() {
  if (root.classList.contains('is-live')) {
    blink?.kill(); blink = null;
    gsap.to(root, { y: 0, duration: 0.45, ease: 'power2.inOut' });
    await gsap.to([l2, ...root.querySelectorAll('.s1, .s1c, .s2, .s2c')], { opacity: 0, duration: 0.35 });
  } else { page.classList.add('kh-wait'); }
  await new Promise((r) => setTimeout(r, 200));
}

button.addEventListener('click', async () => {
  if (tl && !done()) { held = !held; sync(); return; }
  button.disabled = true;
  try { gsap ||= await load(); await rewind(); start(); } catch (err) { page.classList.remove('kh-wait'); console.warn('Headline animation unavailable.', err); }
  button.disabled = false;
});

// The inline script in <head> sets .kh-wait when the opening should play, and takes it off again after a few
// seconds. If this is too late, or anything fails, the finished sentence simply stays.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  button.hidden = false;
  sync();
  addEventListener('pointermove', follow, { passive: true });
  // the browser's Back button reloads the page (js/main.js); that is not a new visit
  addEventListener('pageshow', (e) => { if (e.persisted) sessionStorage.setItem('hero-back', '1'); });
  if (page.classList.contains('kh-wait')) {
    try {
      gsap = await load();
      if (page.classList.contains('kh-wait')) { start(); try { sessionStorage.setItem('hero-seen', '1'); } catch { /* private mode */ } }
    } catch (err) {
      page.classList.remove('kh-wait');
      console.warn('Headline animation unavailable, showing the sentence.', err);
    }
  }
}

if (new URLSearchParams(location.search).has('debug')) { // step through it: __hero.seek(11.1)
  window.__hero = { seek(t) { held = true; blink?.kill(); blink = null; tl.pause().time(t); draw(); }, get time() { return tl?.time(); }, get paused() { return tl?.paused(); }, get resting() { return !!blink && !blink.paused(); }, get labels() { return tl?.labels; } };
}
