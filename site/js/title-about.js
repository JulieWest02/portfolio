// "Hey, I'm Julie.", told as a short motion graphic (about 3 seconds, once; the shared part is title-motion.js):
// "Hey" waves, then the J of "Julie" stands up and each letter helps the next one up, and the full stop drops in.
import { BACK, start } from './title-motion.js';

start(document.querySelector('[data-title-motion]'), ({ words, em, add, go, then, glyph, rise }) => {
  const [hey, im, last] = words, stop = last.at(-1), julie = last.slice(0, -1);
  const BLUE = '#9cc8ff', INK = '#edf1f6';

  // Hey: rises, then waves from its feet
  hey.forEach((l, i) => {
    const g = glyph(l);
    g.style.transformOrigin = '50% 85%';
    go(g, [{ opacity: 0, transform: 'translateY(.45em)' }, { opacity: 1, transform: 'none' }], i * 45, 520);
    then(g, [{ transform: 'none' }, { transform: 'translateY(-.06em) rotate(-13deg)' }, { transform: 'translateY(-.03em) rotate(11deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'none' }], 560 + i * 70, 900, 'ease-in-out');
  });
  rise(im, 620);

  // Julie: the letters wait low and dim; each one leans over and lifts the next
  const FIRST = 1150, STEP = 170;
  julie.forEach((l, i) => {
    const g = glyph(l), low = 'translateY(.3em) scale(.86)';
    g.style.transformOrigin = '50% 85%';
    go(g, [{ opacity: 0, transform: low, color: BLUE }, { opacity: 0.4, transform: low, color: BLUE }], 820 + i * 40, 300, 'linear');
    then(g, [{ opacity: 0.4, transform: low, color: BLUE }, { opacity: 1, transform: 'none', color: BLUE }], FIRST + i * STEP, 420, BACK);
    if (i < julie.length - 1) then(g, [{ opacity: 1, transform: 'none', color: BLUE }, { opacity: 1, transform: 'translateY(.04em) rotate(9deg)', color: BLUE, offset: 0.4 }, { opacity: 1, transform: 'none', color: BLUE }], FIRST + i * STEP + 430, 380, 'ease-in-out');
    then(g, [{ opacity: 1, transform: 'none', color: BLUE }, { opacity: 1, transform: 'none', color: INK }], FIRST + julie.length * STEP + 640 + i * 40, 420, 'linear');
  });

  // the full stop
  const DOT = FIRST + julie.length * STEP + 300, cx = stop.x + stop.w / 2, cy = stop.y + stop.h * 0.735;
  go(glyph(stop, 'tm-dot'), [{ opacity: 0, transform: `translateY(${-em * 0.8}px)` }, { opacity: 1, transform: 'none', offset: 0.55 }, { opacity: 1, transform: `translateY(${-em * 0.14}px)`, offset: 0.76 }, { opacity: 1, transform: 'none' }], DOT, 560, 'ease-in');
  const ring = add('tm-ring', cx - em * 0.3, cy - em * 0.3, em * 0.6, em * 0.6);
  go(ring, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 0.8, transform: 'scale(.6)', offset: 0.3 }, { opacity: 0, transform: 'scale(1.5)' }], DOT + 300, 700);
});
