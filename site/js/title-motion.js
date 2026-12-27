// Animated project titles: the shared part. Each title's own story is in title-cosmic.js and title-beyond.js.
// The real title never moves: it goes transparent while copies of its letters, placed exactly on top of it,
// are animated, then they are removed. With reduced motion or without JavaScript it is simply the title.
export const OUT = 'cubic-bezier(.16, 1, .3, 1)', BACK = 'cubic-bezier(.34, 1.56, .64, 1)';
let running = null;
export const isRunning = () => !!running;

function letters(h1, root) { // every visible character of the title with its box, in px from the title's corner
  const o = h1.getBoundingClientRect(), out = [], range = document.createRange();
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    for (let i = 0; i < n.data.length; i++) {
      if (!n.data[i].trim()) { out.push({ c: ' ' }); continue; }
      range.setStart(n, i); range.setEnd(n, i + 1);
      const r = range.getBoundingClientRect();
      out.push({ c: n.data[i], x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
    }
  }
  return out;
}

// play a title, or one part of it: build({ words, em, add, go, then, glyph, rise }) sets up the animations
export function play(h1, target, build) {
  const words = [[]];
  for (const l of letters(h1, target)) l.c === ' ' ? words.push([]) : words.at(-1).push(l);
  const stage = document.createElement('span');
  stage.className = 'tm-stage';
  stage.setAttribute('aria-hidden', 'true');
  const anims = [];
  const add = (cls, x, y, w, h, text = '') => {
    const s = document.createElement('span');
    s.className = cls;
    if (text) s.dataset.c = text; // drawn by CSS, so the title's own text stays clean for search engines
    s.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;line-height:${h}px`;
    stage.append(s);
    return s;
  };
  const go = (el, frames, delay, duration, easing = OUT) => anims.push(el.animate(frames, { delay, duration, easing, fill: 'both' }));
  const then = (el, frames, delay, duration, easing = OUT) => anims.push(el.animate(frames, { delay, duration, easing, fill: 'forwards' })); // a second move
  const glyph = (l, cls = '') => add(`tm-l ${cls}`, l.x, l.y, l.w, l.h, l.c);
  const rise = (word, at) => word.forEach((l, i) => go(glyph(l), [{ opacity: 0, transform: 'translateY(.45em)' }, { opacity: 1, transform: 'none' }], at + i * 45, 620));
  build({ words, em: parseFloat(getComputedStyle(h1).fontSize), add, go, then, glyph, rise });

  h1.append(stage);
  target.classList.add('tm-playing');
  const end = () => {
    if (running !== end) return;
    running = null;
    target.classList.remove('tm-playing');
    stage.remove();
    removeEventListener('resize', onResize);
  };
  const width = innerWidth, onResize = () => { if (innerWidth !== width) end(); }; // the letters no longer line up: show the title
  running = end;
  addEventListener('resize', onResize);
  Promise.allSettled(anims.map((a) => a.finished)).then(end);
}

// once the font is in, play the title if it's still in view, and show it
export function start(h1, build) {
  const ready = () => h1.classList.add('tm-ready'); // the title may show (see case.css)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !h1.animate) { ready(); return false; }
  Promise.race([document.fonts.load('360 60px Manrope', h1.textContent), new Promise((r) => setTimeout(r, 800))]).catch(() => {}).then(() => {
    if (scrollY < innerHeight * 0.5) {
      try { play(h1, h1, build); } catch { h1.classList.remove('tm-playing'); h1.querySelector('.tm-stage')?.remove(); running = null; }
    }
    ready();
  });
  return true;
}
