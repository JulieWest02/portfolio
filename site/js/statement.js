// The design statement: words start dim and brighten one by one as you scroll to them.
// It wraps the *real* words (never copies them), so the text is identical for screen readers,
// crawlers and AI agents. Without JS, or with reduced motion, everything is simply visible.

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DIM = 0.14;          // opacity of a word that hasn't been reached yet
const START = 0.92;        // a word begins to brighten when it is this far down the screen (0 = top)
const SPAN = 0.30;         // ...and is fully bright after travelling this much of the screen height

function wrapWords(root) {
  // wrap each plain word in a span; leave key words (.kw) whole so their hover effects stay intact
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        for (const part of child.data.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(part); continue; }
          const w = document.createElement('span');
          w.className = 'w';
          w.textContent = part;
          frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !child.classList.contains('kw')) {
        walk(child);
      }
    }
  };
  walk(root);
}

/** Wrap each character of an element in a span (for per-letter hover effects). The real text stays. */
function splitLetters(el) {
  const text = el.textContent;
  el.textContent = '';
  [...text].forEach((c, i) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.style.setProperty('--i', i);
    s.textContent = c;
    el.appendChild(s);
  });
}

/** Returns { update } to call on scroll, or null when there is no statement (or motion is reduced). */
export function initStatement() {
  const root = document.querySelector('.statement-text');
  if (!root || reduceMotion) return null;
  root.querySelectorAll('.split').forEach(splitLetters);
  wrapWords(root);
  const units = [...root.querySelectorAll('.w, .kw')].map((el) => ({ el, top: 0, o: -1 }));

  const measure = () => {
    const y = scrollY;
    for (const u of units) u.top = u.el.getBoundingClientRect().top + y;
  };
  const update = () => {
    const vh = innerHeight, y = scrollY;
    const atBottom = y + vh >= document.documentElement.scrollHeight - 4; // last words are always readable
    for (const u of units) {
      const t = atBottom ? 1 : Math.min(1, Math.max(0, (y + vh * START - u.top) / (vh * SPAN)));
      const o = DIM + (1 - DIM) * (t * t * (3 - 2 * t));
      if (Math.abs(o - u.o) > 0.004) { u.el.style.opacity = o.toFixed(3); u.o = o; }
    }
  };
  const remeasure = () => { measure(); update(); };
  // dim at once; where each word sits is measured with the next frame, when the page has its layout anyway
  for (const u of units) { u.el.style.opacity = DIM.toFixed(3); u.o = DIM; }
  requestAnimationFrame(remeasure);
  document.fonts?.ready.then(remeasure); // line breaks move once the web fonts load
  let timer = 0;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(remeasure, 150); });
  return { update, measure: remeasure };
}
