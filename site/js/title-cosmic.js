// The Cosmic Rewards title, told as a short motion graphic (about 3 seconds, once; the shared part is title-motion.js):
//   "beta" is a loose draft in a design-tool frame until a cursor clicks it into place, 575K rolls up,
//   "downloads" drops in over a download bar, the bar shrinks into the full stop, and stars burst from the plus.
// Hovering the number rolls it again.
import { BACK, isRunning, play, start } from './title-motion.js';

const h1 = document.querySelector('[data-title-motion]');
const num = h1.querySelector('.tm-num');
const ROLL = 'cubic-bezier(.2, .75, .15, 1)';

function number({ em, add, go, glyph }, word, at) {
  let d = 0;
  word.forEach((l) => {
    if (/\d/.test(l.c)) { // a reel of digits behind a window the height of the line
      const turns = d + 1, n = turns * 10 + Number(l.c);
      const win = add('tm-win', l.x, l.y, l.w, l.h), reel = document.createElement('span');
      reel.className = 'tm-reel';
      reel.innerHTML = Array.from({ length: n + 1 }, (_, i) => `<span data-c="${i % 10}" style="height:${l.h}px"></span>`).join('');
      win.append(reel);
      go(win, [{ opacity: 0 }, { opacity: 1 }], at + d * 70, 220);
      go(reel, [{ transform: 'none' }, { transform: `translateY(${-n * l.h}px)` }], at, 1050 + d * 150, ROLL);
      d++;
    } else if (l.c === '+') {
      go(glyph(l, 'tm-plus'), [{ opacity: 0, transform: 'rotate(-180deg) scale(0)' }, { opacity: 1, transform: 'none' }], at + 1180, 560, BACK);
      burst({ em, add, go }, l, at + 1260);
    } else go(glyph(l), [{ opacity: 0, transform: 'translateX(-.25em) scale(.7)' }, { opacity: 1, transform: 'none' }], at + 820, 480, BACK);
  });
}

function burst({ em, add, go }, l, at) {
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI / 2 + (i / 11) * Math.PI * 2 + 0.2, r = em * (0.72 + (i * 7 % 5) * 0.13), s = em * (0.09 + (i * 3 % 4) * 0.035);
    const star = add('tm-star', cx - s / 2, cy - s / 2, s, s);
    const to = (k, sc, turn) => `translate(${Math.cos(a) * r * k}px, ${Math.sin(a) * r * k}px) rotate(${turn}deg) scale(${sc})`;
    go(star, [{ opacity: 0, transform: to(0.1, 0, 0) }, { opacity: 1, transform: to(0.75, 1.25, 60), offset: 0.35 }, { opacity: 0, transform: to(1.15, 0, 140) }], at + (i % 3) * 45, 980);
  }
}

function story(t) {
  const { words, em, add, go, then, glyph, rise } = t;
  const [from, beta, to, count, down] = words;
  rise(from, 0);

  // beta: a draft in a selection frame, then the click that puts it right
  const CLICK = 1050, mess = [[-0.1, 0.13, -13], [0.05, -0.12, 9], [-0.03, 0.1, 15], [0.1, -0.08, -10]];
  beta.forEach((l, i) => {
    const [x, y, r] = mess[i % 4], loose = `translate(${x}em, ${y}em) rotate(${r}deg)`;
    const g = glyph(l, 'tm-draft');
    go(g, [{ opacity: 0, transform: `${loose} scale(.8)` }, { opacity: 0.55, transform: loose }], 260 + i * 70, 420);
    then(g, [{ opacity: 0.55, transform: loose, color: 'var(--accent)' }, { opacity: 1, transform: 'none', color: '#edf1f6' }],
      CLICK + i * 45, 560, BACK);
  });
  const b0 = beta[0], b1 = beta.at(-1), pad = em * 0.1;
  const fx = b0.x - pad, fy = b0.y + b0.h * 0.1, fw = b1.x + b1.w - b0.x + pad * 2, fh = b0.h * 0.84;
  const frame = add('tm-frame', fx, fy, fw, fh);
  frame.innerHTML = '<i></i><i></i><i></i><i></i>';
  go(frame, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], 180, 420);
  then(frame, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.97)', offset: 0.2 }, { opacity: 0, transform: 'scale(1.12)' }],
    CLICK, 620, 'ease-out');
  const c = add('tm-cursor', fx + fw - em * 0.03, fy + fh - em * 0.03, em * 0.3, em * 0.3);
  c.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 2l7.2 19 2.7-8.1L21 10.2z"/></svg>';
  go(c, [
    { opacity: 0, transform: `translate(${em * 1.1}px, ${em * 0.7}px)` },
    { opacity: 1, transform: 'none', offset: 0.45 },
    { opacity: 1, transform: 'none', offset: 0.52 },
    { opacity: 1, transform: 'scale(.78)', offset: 0.57 },
    { opacity: 1, transform: 'none', offset: 0.66 },
    { opacity: 0, transform: `translate(${em * 0.35}px, ${em * 0.25}px)` },
  ], 450, 1100, 'ease-in-out');

  rise(to, 1150);
  const ROLLS = 1250, FULL = ROLLS + 1200;
  number(t, count, ROLLS);

  // downloads: each letter lands on the bar, the bar fills, then shrinks into the full stop
  const stop = down.at(-1), word = down.slice(0, -1), d0 = down[0];
  word.forEach((l, i) => go(glyph(l), [
    { opacity: 0, transform: `translateY(-.85em) rotate(${i % 2 ? 9 : -9}deg)`, easing: 'cubic-bezier(.5, 0, .9, .6)' },
    { opacity: 1, transform: 'translateY(0) scaleY(.9)', offset: 0.55, easing: 'ease-out' },
    { opacity: 1, transform: 'translateY(-.07em)', offset: 0.76, easing: 'ease-in' },
    { opacity: 1, transform: 'none' },
  ], ROLLS + 60 + i * 95, 520, 'linear'));
  const bar = add('tm-bar', d0.x, d0.y + d0.h * 0.93, stop.x + stop.w * 0.75 - d0.x, Math.max(3, em * 0.05));
  bar.innerHTML = '<i></i>';
  go(bar, [{ opacity: 0 }, { opacity: 1 }], ROLLS - 100, 260);
  go(bar.firstChild, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], ROLLS, FULL - ROLLS, 'cubic-bezier(.45, .05, .3, 1)');
  then(bar, [{ transform: 'none', opacity: 1 }, { transform: 'scaleX(.02)', opacity: 1, offset: 0.85 }, { transform: 'scaleX(0)', opacity: 0 }],
    FULL + 60, 420, 'cubic-bezier(.6, 0, .3, 1)');
  go(glyph(stop, 'tm-dot'), [
    { opacity: 0, transform: 'translateY(.12em) scale(0)' }, { opacity: 1, transform: 'translateY(-.32em) scale(1.25)', offset: 0.4 },
    { opacity: 1, transform: 'translateY(0)', offset: 0.72 }, { opacity: 1, transform: 'translateY(-.06em)', offset: 0.86 }, { opacity: 1, transform: 'none' },
  ], FULL + 400, 640, 'ease-in-out');
}

if (start(h1, story)) {
  num.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !isRunning()) play(h1, num, (t) => number(t, t.words[0], 0)); });
}
