// The QueerAmerica.co title, told as a short motion graphic (about 4 seconds, once; the shared part is title-motion.js):
//   a pencil draws "founder", "selling" swings in on a price tag, "business" is screen-printed in the six Pride colours,
//   and the full stop lands as the red dot a gallery puts beside a sold work. The Pride line then runs out under the title.
import { BACK, start } from './title-motion.js';

const h1 = document.querySelector('[data-title-motion]');

start(h1, ({ words, em, add, go, then, glyph, rise }) => {
  const [from, a1, founder, to, selling, a2, last] = words;
  const stop = last.at(-1), business = last.slice(0, -1);
  const box = (word) => { const p = word[0], q = word.at(-1); return { x: p.x, y: p.y, w: q.x + q.w - p.x, h: p.h }; };
  const inside = (group, b, l, cls = '') => { // a letter that moves with its group
    const g = glyph(l, cls);
    g.style.left = `${l.x - b.x}px`; g.style.top = `${l.y - b.y}px`;
    group.append(g);
    return g;
  };
  rise(from, 0);
  rise(a1, 140);

  // founder: drawn in outline behind a pencil, then filled in
  const DRAW = 340, STEP = 98, f = box(founder);
  founder.forEach((l, i) => {
    const line = glyph(l, 'tm-outline'), at = DRAW + i * STEP;
    go(line, [{ opacity: 1, clipPath: 'inset(-10% 100% -10% -10%)' }, { opacity: 1, clipPath: 'inset(-10% -10% -10% -10%)' }], at, STEP * 1.5, 'linear');
    then(line, [{ opacity: 1 }, { opacity: 0 }], at + 560, 380);
    go(glyph(l), [{ opacity: 0 }, { opacity: 1 }], at + 460, 380);
  });
  const pencil = add('tm-pencil', f.x, f.y + f.h * 0.74 - em * 0.62, em * 0.62, em * 0.62); // its point sits on the line
  pencil.innerHTML = '<svg viewBox="0 0 24 24"><path d="M1 23l1.6-6.2L17.8 1.6a2 2 0 0 1 2.8 0l1.8 1.8a2 2 0 0 1 0 2.8L7.2 21.4z"/><path class="tip" d="M1 23l1.6-6.2 4.6 4.6z"/></svg>';
  const strokes = founder.length * 2;
  go(pencil, [
    { opacity: 0, transform: `translate(${-em * 0.3}px, ${-em * 0.35}px)` },
    ...Array.from({ length: strokes + 1 }, (_, i) => ({
      opacity: 1, offset: 0.08 + (i / strokes) * 0.8, transform: `translate(${(f.w * i) / strokes}px, ${i % 2 ? -em * 0.36 : 0}px) rotate(${i % 2 ? 5 : -3}deg)`,
    })),
    { opacity: 0, transform: `translate(${f.w + em * 0.5}px, ${-em * 0.7}px) rotate(14deg)` },
  ], DRAW - 60, founder.length * STEP + 330, 'linear');

  rise(to, 980);

  // selling: the word hangs on a price tag, swings to rest, then the tag drops away
  const SWING = 1100, DROP = SWING + 960, s = box(selling), pad = em * 0.11;
  const swing = [{ opacity: 0, transform: `translateY(${-em * 0.9}px) rotate(-13deg)` }, { opacity: 1, transform: 'rotate(9deg)', offset: 0.34 },
    { opacity: 1, transform: 'rotate(-5deg)', offset: 0.56 }, { opacity: 1, transform: 'rotate(2.4deg)', offset: 0.76 }, { opacity: 1, transform: 'none' }];
  const tag = add('tm-tag', s.x - pad, s.y + s.h * 0.09, s.w + pad * 2, s.h * 0.91);
  tag.innerHTML = '<i></i>';
  const sold = add('tm-hang', s.x, s.y, s.w, s.h);
  tag.style.transformOrigin = `${em * 0.21}px ${em * 0.21}px`; // both turn around the hole in the tag's corner, over the "s"
  sold.style.transformOrigin = `${em * 0.1}px ${s.h * 0.09 + em * 0.21}px`;
  selling.forEach((l) => inside(sold, s, l));
  go(tag, swing, SWING, 940, 'ease-in-out');
  go(sold, swing, SWING, 940, 'ease-in-out');
  then(tag, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${em * 0.9}px) rotate(16deg)` }], DROP, 520, 'cubic-bezier(.5, 0, .9, .6)');

  rise(a2, 1860);

  // business: a squeegee pulls six colours across, then the ink dries white
  const PRINT = 2120, PULL = 600, b = box(business);
  business.forEach((l) => {
    const at = PRINT + ((l.x - b.x) / b.w) * PULL, dry = PRINT + PULL + 160 + ((l.x - b.x) / b.w) * 260;
    const ink = glyph(l, 'tm-ink');
    go(ink, [{ opacity: 1, clipPath: 'inset(-10% 100% -10% -10%)' }, { opacity: 1, clipPath: 'inset(-10% -10% -10% -10%)' }], at, Math.max(60, (l.w / b.w) * PULL), 'linear');
    then(ink, [{ opacity: 1 }, { opacity: 0 }], dry + 180, 420, 'linear');
    go(glyph(l), [{ opacity: 0 }, { opacity: 1 }], dry, 420, 'linear');
  });
  const squeegee = add('tm-squeegee', b.x - em * 0.05, b.y + b.h * 0.06, em * 0.1, b.h * 0.92);
  go(squeegee, [{ opacity: 0, transform: 'translateX(0)' }, { opacity: 1, transform: 'translateX(0)', offset: 0.12 },
    { opacity: 1, transform: `translateX(${b.w}px)`, offset: 0.88 }, { opacity: 0, transform: `translateX(${b.w + em * 0.1}px)` }], PRINT - 100, PULL + 200, 'linear');

  // sold: the red dot
  const SOLD = PRINT + PULL + 380, cx = stop.x + stop.w / 2, cy = stop.y + stop.h * 0.735;
  const d = em * 0.24, dot = add('tm-sold-dot', cx - d / 2, cy - d / 2, d, d);
  go(dot, [{ opacity: 0, transform: `translateY(${-em * 0.6}px) scale(1.6)` }, { opacity: 1, transform: 'none', offset: 0.5 }, { opacity: 1, transform: 'scale(1.25, .8)', offset: 0.62 }, { opacity: 1, transform: 'none' }], SOLD, 420, 'ease-in');
  then(dot, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.45)', offset: 0.8 }, { opacity: 0, transform: 'scale(.4)' }], SOLD + 560, 360);
  go(glyph(stop, 'tm-dot tm-sold'), [{ opacity: 0 }, { opacity: 1 }], SOLD + 760, 140);
  const ring = add('tm-ring tm-sold-ring', cx - em * 0.3, cy - em * 0.3, em * 0.6, em * 0.6);
  go(ring, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 0.9, transform: 'scale(.6)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.5)' }], SOLD + 220, 700);

  const line = h1.nextElementSibling;
  if (line?.classList.contains('pride-line')) {
    line.style.transformOrigin = '0 50%';
    go(line, [{ transform: 'scaleX(0)' }, { transform: 'none' }], SOLD + 160, 700, BACK.replace('1.56', '1.1'));
  }
});
