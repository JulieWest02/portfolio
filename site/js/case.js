// Case study pages: sections ease in as you scroll to them. The text is plain HTML throughout,
// so without JavaScript (or with reduced motion) everything is simply visible.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const reveals = [...document.querySelectorAll('.reveal')];

if (reveals.length && !reduceMotion && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('js-reveal');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -12% 0px' }); // measured from the screen, not the section: a share of a long section left the screen blank
  reveals.forEach((r) => io.observe(r));
}

// Screenshots: a slight tilt and sheen under the cursor, and a click shows them full size.
const frames = document.querySelectorAll('.shot-frame, .cs-zoom');
if (frames.length) {
  const box = document.createElement('dialog');
  box.className = 'lightbox';
  box.innerHTML = '<img alt=""><button type="button" class="lightbox-close" aria-label="Close">×</button>';
  document.body.append(box);
  const big = box.querySelector('img');
  box.addEventListener('click', () => box.close()); // anywhere, including the image, closes it
  for (const f of frames) {
    f.addEventListener('click', () => {
      const img = f.querySelector('img');
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      box.showModal();
    });
    if (reduceMotion || !f.classList.contains('shot-frame')) continue;
    f.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      f.style.setProperty('--ry', `${((x - 0.5) * 5).toFixed(2)}deg`);
      f.style.setProperty('--rx', `${((0.5 - y) * 4).toFixed(2)}deg`);
      f.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      f.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    });
    f.addEventListener('pointerleave', () => { f.style.setProperty('--rx', '0deg'); f.style.setProperty('--ry', '0deg'); });
  }
}

// Section nav (template pages, body.cs): one entry per [data-nav] section, the current one marked,
// and a line that fills as you read. It shows once the story starts and hides again at the next project.
// Without JavaScript there is no nav: the page is just one long read.
const navSections = [...document.querySelectorAll('[data-nav]')];
if (document.body.classList.contains('cs') && navSections.length > 2) {
  const paper = document.querySelector('.case-paper');
  const end = document.querySelector('.cs-next') || paper;
  const nav = document.createElement('nav');
  nav.className = 'cs-nav';
  nav.setAttribute('aria-label', 'Sections of this case study');
  const links = navSections.map((sec, i) => {
    if (!sec.id) sec.id = `s-${i + 1}-${sec.dataset.nav.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    return `<li><a href="#${sec.id}">${sec.dataset.nav}</a></li>`;
  }).join('');
  nav.innerHTML = `<div class="cs-nav-inner"><ol>${links}</ol><span class="cs-nav-bar" aria-hidden="true"></span></div>`;
  document.body.append(nav);
  const list = nav.querySelector('ol');
  const anchors = [...nav.querySelectorAll('a')];
  let current = -1, ticking = false;

  const update = () => {
    ticking = false;
    const line = innerHeight * 0.32;
    let idx = 0;
    navSections.forEach((sec, i) => { if (sec.getBoundingClientRect().top <= line) idx = i; });
    if (idx !== current) {
      current = idx;
      anchors.forEach((a, i) => (i === idx ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      const a = anchors[idx]; // keep the current entry in view inside the bar, without moving the page
      const left = a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2;
      list.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    const p = paper.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (line - p.top) / Math.max(1, p.height)));
    nav.style.setProperty('--p', progress.toFixed(4));
    const on = p.top < 140 && end.getBoundingClientRect().top > innerHeight * 0.6;
    nav.classList.toggle('is-on', on);
  };
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
}

// Tabbed demos ([data-demo]): click or arrow keys switch the panel. While nobody has touched it and it's on
// screen, it steps through the tabs by itself; any interaction stops that for good. Reduced motion, or
// data-demo="manual" (panels too long to read in a few seconds): never. Panels can be left visible in the
// HTML: the first pass below hides all but the selected one, so without JS every panel stays readable.
for (const demo of document.querySelectorAll('[data-demo]')) {
  const tabs = [...demo.querySelectorAll('[role="tab"]')];
  const show = (i, focus) => {
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tabs[i].focus();
  };
  let timer = null, touched = false;
  const stop = () => { touched = true; clearInterval(timer); timer = null; };
  tabs.forEach((t, i) => t.addEventListener('click', () => { stop(); show(i); }));
  demo.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); stop();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    show(n, true);
  });
  demo.addEventListener('pointerdown', stop);
  show(Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true')));
  demo.classList.add('is-tabbed');
  if (reduceMotion || demo.dataset.demo === 'manual' || !('IntersectionObserver' in window)) continue;
  const tick = () => show((tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true') + 1) % tabs.length);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !touched && !timer) timer = setInterval(tick, 3200);
    if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
  }, { threshold: 0.5 }).observe(demo);
}

// Hero video: muted and looping. The button pauses and plays it. Under reduced motion it starts paused on its poster.
for (const fig of document.querySelectorAll('.cs-hero-video')) {
  const v = fig.querySelector('video'), btn = fig.querySelector('.cs-video-toggle');
  if (!v || !btn) continue;
  const sync = () => {
    btn.setAttribute('aria-pressed', v.paused);
    btn.setAttribute('aria-label', v.paused ? 'Play the video' : 'Pause the video');
  };
  if (reduceMotion) { v.removeAttribute('autoplay'); v.pause(); }
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  btn.addEventListener('click', () => (v.paused ? v.play() : v.pause()));
  sync();
}

// The light around the "next" box only moves while the box is on screen.
const next = document.querySelector('.cs-next');
if (next && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => next.classList.toggle('is-seen', e.isIntersecting)).observe(next);
else next?.classList.add('is-seen');
