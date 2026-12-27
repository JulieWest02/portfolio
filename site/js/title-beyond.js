// "Designing beyond the interface", told as a short motion graphic (about 3 seconds, once; the shared part is title-motion.js):
//   "the interface" loads inside a small app window, "beyond" breaks out of it letter by letter to its own place,
//   the window comes apart, and three lights (a person, a developer, an AI agent) fly on towards the drawing beside it.
import { start } from './title-motion.js';

start(document.querySelector('[data-title-motion]'), ({ words, em, add, go, then, glyph, rise }) => {
  const [designing, beyond, the, face] = words, inside = [...the, ...face];
  rise(designing, 0);

  // the window, around "the interface" (which may take two lines on a phone)
  const pad = em * 0.13;
  const x0 = Math.min(...inside.map((l) => l.x)) - pad, x1 = Math.max(...inside.map((l) => l.x + l.w)) + pad;
  const y0 = Math.min(...inside.map((l) => l.y + l.h * 0.13)), y1 = Math.max(...inside.map((l) => l.y + l.h * 0.96));
  const w = x1 - x0, h = y1 - y0, cx = x0 + w / 2, cy = y0 + h / 2;
  const BURST = 1250, LAST = BURST + beyond.length * 70;
  const pane = add('tm-pane', x0, y0, w, h);
  go(pane, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], 260, 480);
  // it strains a little as each letter leaves
  then(pane, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.025, 1.05)', opacity: 1, offset: 0.3 }, { transform: 'scale(1.01, .98)', opacity: 1, offset: 0.65 }, { transform: 'scale(1.05, 1.1)', opacity: 0 }], BURST - 90, LAST - BURST + 420, 'ease-in-out');
  const dots = add('tm-dots', x0 + em * 0.12, y0 - 2.5, em * 0.4, 5);
  dots.innerHTML = '<i></i><i></i><i></i>';
  go(dots, [{ opacity: 0 }, { opacity: 1 }], 520, 300);
  then(dots, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-em * 0.5}px)` }], LAST, 500);

  // its words load like a page does: grey bars first, then the text
  for (const word of [the, face]) {
    const a = word[0], b = word.at(-1);
    const bar = add('tm-skeleton', a.x, a.y + a.h * 0.4, b.x + b.w - a.x, a.h * 0.3);
    go(bar, [{ opacity: 0, transform: 'scaleX(.2)' }, { opacity: 1, transform: 'none' }], 480, 380);
    then(bar, [{ opacity: 1 }, { opacity: 0 }], 900, 260, 'ease-in');
    word.forEach((l, i) => go(glyph(l), [{ opacity: 0, transform: 'translateY(.08em)' }, { opacity: 1, transform: 'none' }], 940 + i * 26, 340));
  }

  // beyond: every letter leaves the middle of the window on its own arc
  beyond.forEach((l, i) => {
    const dx = cx - (l.x + l.w / 2), dy = cy - (l.y + l.h / 2), at = BURST + i * 70, turn = (i - 2.5) * 16;
    go(glyph(l, 'tm-beyond'), [
      { opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(${-turn}deg) scale(.15)`, color: '#9cc8ff' },
      { opacity: 1, transform: `translate(${dx * 0.42}px, ${dy * 0.42 - em * 0.5}px) rotate(${turn}deg) scale(1.12)`, color: '#73e0ff', offset: 0.45 },
      { opacity: 1, transform: 'none', color: '#edf1f6' },
    ], at, 820, 'cubic-bezier(.3, .6, .25, 1)');
  });
  const ring = add('tm-ring', cx - em * 0.5, cy - em * 0.5, em, em);
  go(ring, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 0.8, transform: 'scale(1)', offset: 0.25 }, { opacity: 0, transform: `scale(${Math.min(5, (w / em) * 0.8)})` }], BURST, 1100);

  // the window's sides drift apart
  const sides = [[x0, y0, w, 1.5, 0, -1, -5], [x1, y0, 1.5, h, 1, 0, 8], [x0, y1, w, 1.5, 0, 1, 4], [x0, y0, 1.5, h, -1, 0, -9]];
  sides.forEach(([x, y, sw, sh, sx, sy, r], i) => {
    const s = add('tm-side', x, y, sw, sh), out = em * 0.75;
    go(s, [{ opacity: 0 }, { opacity: 0.9, offset: 0.12 }, { opacity: 0, transform: `translate(${sx * out}px, ${sy * out * 0.7}px) rotate(${r}deg)` }], LAST - 40 + i * 40, 1050);
  });

  // three lights go on ahead
  ['#a0aaf6', '#a9c4a0', '#f58f52'].forEach((c, i) => {
    const s = em * 0.13, light = add('tm-light', x1 - s, cy - s / 2, s, s), far = Math.max(em * 2.5, Math.min(em * 6, innerWidth - x1 - em)), up = (i - 1) * em * 0.95;
    light.style.color = c;
    go(light, [
      { opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: `translate(${far * 0.25}px, ${up * 0.35}px) scale(1.15)`, offset: 0.25 },
      { opacity: 1, transform: `translate(${far * 0.75}px, ${up}px) scale(1)`, offset: 0.75 }, { opacity: 0, transform: `translate(${far}px, ${up * 0.9}px) scale(.3)` },
    ], LAST + 40 + i * 110, 1250, 'ease-in-out');
  });
});
