// Section titles: as one scrolls into view, its words rise and grow from thin to bold one after another, then the
// full stop drops in. The words are the real ones, only wrapped, so readers and crawlers get plain headings.
// Without JS, or with reduced motion, the titles are simply bold (css/style.css, .sec-title).

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function wrap(el) {
  const words = el.textContent.trim().split(/ +/);
  el.textContent = '';
  words.forEach((word, i) => {
    const stop = i === words.length - 1 && word.endsWith('.');
    const w = document.createElement('span');
    w.className = 'tw';
    w.style.setProperty('--i', i);
    w.textContent = w.dataset.w = stop ? word.slice(0, -1) : word; // data-w holds the bold word's width (css)
    if (!stop) { el.append(w, i < words.length - 1 ? ' ' : ''); return; }
    const dot = document.createElement('span');
    dot.className = 'tdot';
    dot.style.setProperty('--i', i + 1);
    dot.textContent = '.';
    const last = document.createElement('span');
    last.className = 'nobr'; // the full stop stays with its word
    last.append(w, dot);
    el.append(last);
  });
}

export function initTitles() {
  const titles = [...document.querySelectorAll('.home-flow .sec-title, .home-flow .sub-title')];
  titles.forEach(wrap);
  if (still || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js-titles');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -14% 0px', threshold: 0.4 });
  titles.forEach((t) => io.observe(t));
}
