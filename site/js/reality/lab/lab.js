// The Lab: what the mirror opens onto. "Design beyond its boundaries", an ongoing exploration laid out along
// the road. The page's own content steps aside while it's here (html.lab-on); scrolling walks the camera down
// the road, each exploration waits at its doorway, and "Enter" (or the doorway itself) opens it as a chapter.
// Chapters are a modal <dialog> with their own link (#lab/<id>); each one's experiment loads only when opened.
import { LANG } from '../../i18n.js';
import { UI, EXPLORATIONS } from './content.js';

const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CSS_HREF = new URL('../../../css/lab.css', import.meta.url).href;
const DOORS = 3;          // doorways on the road (world.json); camera keys: start, valley, door 1-3, the end
const KEYS = DOORS + 3;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function loadCss() {
  let link = document.querySelector(`link[href="${CSS_HREF}"]`);
  if (link?.sheet) return Promise.resolve();
  if (!link) {
    link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    document.head.appendChild(link);
  }
  return Promise.race([
    new Promise((res) => { link.addEventListener('load', res, { once: true }); link.addEventListener('error', res, { once: true }); }),
    new Promise((res) => setTimeout(res, 4000)),
  ]);
}

const arrow = '<span class="lab-arrow" aria-hidden="true">→</span>';

function template() {
  const lang = document.querySelector('.topbar .lang');
  const stations = EXPLORATIONS.map((x, i) => `
    <section class="lab-station${i % 2 ? ' is-right' : ''}" id="lab-${x.id}" data-i="${i}" style="--x:${x.color};--xr:${x.rgb}" aria-labelledby="lab-st-${x.id}">
      <div class="lab-panel">
        <h2 class="lab-st-title" id="lab-st-${x.id}">${esc(x.title)}</h2>
        <p class="lab-st-q">${esc(x.question)}</p>
        <p class="lab-st-desc">${esc(x.desc)}</p>
        <button type="button" class="lab-enter" data-open="${x.id}">${UI.enter} ${arrow}</button>
      </div>
    </section>`).join('');
  return `
    <header class="lab-head">
      <p class="lab-mark"><span class="lab-name">Julie West</span><span class="lab-sep" aria-hidden="true">/</span><span class="lab-space">${UI.mark}</span></p>
      ${lang ? `<a class="lab-lang" href="${esc(lang.getAttribute('href'))}" hreflang="${LANG === 'fr' ? 'en' : 'fr'}" lang="${LANG === 'fr' ? 'en' : 'fr'}" aria-label="${UI.langLabel}">${LANG === 'fr' ? 'EN' : 'FR'}</a>` : ''}
    </header>
    <main class="lab-main">
      <section class="lab-intro" aria-labelledby="lab-title">
        <div class="lab-intro-in">
          <p class="lab-eyebrow">${UI.eyebrow}</p>
          <h1 class="lab-h1" id="lab-title" tabindex="-1"><span class="lab-art">${UI.titleA}<span class="lab-frame is-sel" aria-hidden="true"><span class="lab-frame-name">${UI.eyebrow}</span><i class="lab-handle" data-h="nw"></i><i class="lab-handle" data-h="ne"></i><i class="lab-handle" data-h="sw"></i><i class="lab-handle" data-h="se"></i><span class="lab-frame-size"></span></span></span> <span class="lab-out">${UI.titleB}</span></h1>
          <p class="lab-desc">${UI.desc}</p>
        </div>
      </section>
      <section class="lab-interlude">
        <p class="lab-big">${UI.interludeA}</p>
        <p class="lab-big-sub">${UI.interludeB}</p>
      </section>
      ${stations}
      <section class="lab-end" aria-labelledby="lab-end-title">
        <h2 class="lab-end-title" id="lab-end-title">${UI.endTitle}</h2>
        <p class="lab-end-text">${UI.endText}</p>
        <button type="button" class="btn lab-back"><span aria-hidden="true">←</span> ${UI.back}</button>
      </section>
    </main>`;
}

function chapterHtml(x, i) {
  const next = EXPLORATIONS[(i + 1) % EXPLORATIONS.length];
  const qs = x.questions.map(([q, a]) => `
    <details class="lch-qa"><summary><span class="lch-qa-q">${esc(q)}</span><span class="lch-qa-icon" aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join('');
  return `
    <div class="lch-in">
      <div class="lch-top">
        <p class="lch-count"><span class="lch-n">${x.num}</span> ${UI.of} ${String(EXPLORATIONS.length).padStart(2, '0')}</p>
        <button type="button" class="lch-close" data-close><span aria-hidden="true">←</span> ${UI.close}</button>
      </div>
      <header class="lch-head">
        <p class="lch-eyebrow">${UI.exploration} ${x.num}</p>
        <h2 class="lch-title" id="lch-title">${esc(x.title)}</h2>
        <p class="lch-q">${esc(x.question)}</p>
        <p class="lch-lede">${esc(x.lede)}</p>
        ${x.grounding ? `<p class="lch-ground">${esc(x.grounding)}</p>` : ''}
      </header>
      <figure class="lch-fig">
        <div class="lch-x" data-x><p class="lch-loading">${UI.loading}</p></div>
        <figcaption class="lch-figcap">${UI.illustrative}</figcaption>
      </figure>
      <section class="lch-qs" aria-labelledby="lch-qs-title">
        <h3 class="lch-qs-title" id="lch-qs-title">${UI.questions}</h3>
        ${qs}
      </section>
      <p class="lch-closing">${esc(x.closing)}</p>
      <div class="lch-foot">
        <button type="button" class="lch-next" data-open="${next.id}" style="--x:${next.color};--xr:${next.rgb}">
          <span class="lch-next-label">${UI.next}</span>
          <span class="lch-next-title"><span class="lch-next-num">${next.num}</span> ${esc(next.title)} ${arrow}</span>
        </button>
        <button type="button" class="lch-close lch-close-foot" data-close><span aria-hidden="true">←</span> ${UI.close}</button>
      </div>
    </div>`;
}

/**
 * "Design beyond its" sits in a frame that behaves like one in Figma: hover outlines it, a click selects it (handles
 * and a size tag), a click anywhere else lets it go, and with a mouse its corners resize it and dragging moves it,
 * with the size tag counting along. Let go and it settles back where it was: the words never really leave.
 */
function wireFrame(lab) {
  const art = lab.querySelector('.lab-art'), frame = lab.querySelector('.lab-frame'), size = lab.querySelector('.lab-frame-size');
  if (!art || !frame) return () => {};
  const tag = () => { const r = frame.getBoundingClientRect(); size.textContent = `${Math.round(r.width)} × ${Math.round(r.height)}`; };
  const select = (on) => { frame.classList.toggle('is-sel', on); if (on) tag(); };
  let drag = null;
  const set = (dx, dy) => {
    const d = drag, s = frame.style;
    if (d.h === 'move') { art.style.translate = `${dx}px ${dy}px`; return; }
    const gx = Math.max(d.h.includes('w') ? -dx : dx, 40 - d.w), gy = Math.max(d.h.includes('n') ? -dy : dy, 24 - d.hh);  // never folds over itself
    s.setProperty(d.h.includes('w') ? '--dl' : '--dr', `${gx}px`);
    s.setProperty(d.h.includes('n') ? '--dt' : '--db', `${gy}px`);
    tag();
  };
  let lastType = 'mouse';
  const down = (e) => {
    lastType = e.pointerType;
    if (e.button || !e.isPrimary) return;
    const h = e.target.closest('.lab-handle')?.dataset.h;
    if (!h && e.pointerType === 'touch') return;           // on a phone a finger on the words scrolls the page; a tap still selects
    e.preventDefault();
    select(true);
    const r = frame.getBoundingClientRect();
    drag = { h: h || 'move', x: e.clientX, y: e.clientY, id: e.pointerId, w: r.width, hh: r.height };
    art.setPointerCapture(e.pointerId);
    art.classList.add('is-drag');
  };
  const move = (e) => { if (drag && e.pointerId === drag.id) set(e.clientX - drag.x, e.clientY - drag.y); };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    art.classList.remove('is-drag');
    art.style.translate = '';
    ['--dl', '--dr', '--dt', '--db'].forEach((v) => frame.style.removeProperty(v));
    frame.addEventListener('transitionend', tag, { once: true });
  };
  const tap = (e) => { if (lastType === 'touch' && !e.target.closest('.lab-handle')) select(!frame.classList.contains('is-sel')); };
  const away = (e) => { if (!art.contains(e.target)) select(false); };
  art.addEventListener('pointerdown', down);
  art.addEventListener('pointermove', move);
  art.addEventListener('pointerup', up);
  art.addEventListener('pointercancel', up);
  art.addEventListener('click', tap);
  document.addEventListener('pointerdown', away);
  addEventListener('resize', tag);
  requestAnimationFrame(tag);
  return () => { document.removeEventListener('pointerdown', away); removeEventListener('resize', tag); };
}

/** Mount the Lab. env: the road, if it's already built (attach() hands it over later; null in the 2D world). */
export async function mountLab({ env = null } = {}) {
  await loadCss();
  const before = scrollY;
  const lab = document.createElement('div');
  lab.className = 'lab';
  lab.innerHTML = template();
  const dialog = document.createElement('dialog');
  dialog.className = 'lab-chapter';
  dialog.setAttribute('aria-labelledby', 'lch-title');
  document.body.prepend(lab);
  document.body.appendChild(dialog);
  root.classList.add('lab-on');
  scrollTo(0, 0);

  // ---- scroll walks the road: intro -> the valley opens -> each doorway -> the end ----
  const stations = [...lab.querySelectorAll('.lab-station')];
  let anchors = [];
  const measure = () => {
    const max = Math.max(1, root.scrollHeight - innerHeight);
    const at = (el) => Math.min(1, Math.max(0, (el.getBoundingClientRect().top + scrollY + el.offsetHeight / 2 - innerHeight / 2) / max));
    anchors = [[0, 0], [at(lab.querySelector('.lab-interlude')), 1]];
    stations.slice(0, DOORS).forEach((s, i) => anchors.push([at(s), i + 2]));
    anchors.push([1, KEYS - 1]);
    for (let i = 1; i < anchors.length; i++) if (anchors[i][0] <= anchors[i - 1][0]) anchors[i][0] = anchors[i - 1][0] + 0.001;
  };
  const toPath = (s) => {
    for (let i = 1; i < anchors.length; i++) {
      const [s0, k0] = anchors[i - 1], [s1, k1] = anchors[i];
      if (s <= s1) return (k0 + (k1 - k0) * (s1 > s0 ? (s - s0) / (s1 - s0) : 1)) / (KEYS - 1);
    }
    return 1;
  };
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const max = Math.max(1, root.scrollHeight - innerHeight);
      world?.setProgress(toPath(Math.min(1, Math.max(0, scrollY / max))));
    });
  };
  const onResize = () => { measure(); onScroll(); };
  let world = env;
  measure();
  world?.setProgress(0);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize);

  // ---- each station floats in as you reach its doorway ----
  let io = null;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    lab.classList.add('lab-motion');
    io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { threshold: 0.25 });
    lab.querySelectorAll('.lab-panel, .lab-interlude, .lab-end').forEach((el) => io.observe(el));
  }

  // ---- chapters ----
  let current = null, widget = null, opener = null, run = 0;
  const setHash = (id) => {
    const url = new URL(location.href);
    url.hash = id ? `lab/${id}` : '';
    history.replaceState(history.state, '', id ? url : url.href.replace(/#$/, ''));   // no history entries: Back still leaves the other side
  };
  const teardown = () => { try { widget?.(); } catch { /* already gone */ } widget = null; };
  async function open(id) {
    const i = EXPLORATIONS.findIndex((x) => x.id === id);
    if (i < 0) return;
    const x = EXPLORATIONS[i];
    const token = ++run;
    teardown();
    current = x;
    dialog.style.setProperty('--x', x.color);
    dialog.style.setProperty('--xr', x.rgb);
    dialog.innerHTML = chapterHtml(x, i);
    if (!dialog.open) {
      opener = document.activeElement;
      dialog.showModal();
      root.classList.add('lab-reading');
    } else {
      dialog.classList.remove('lch-swap'); void dialog.offsetWidth; dialog.classList.add('lch-swap');
    }
    dialog.scrollTop = 0;
    dialog.querySelector('.lch-close')?.focus({ preventScroll: true });
    setHash(x.id);
    // the road follows along to that exploration's doorway, behind the chapter
    const st = document.getElementById(`lab-${x.id}`);
    if (st) scrollTo({ top: st.getBoundingClientRect().top + scrollY + st.offsetHeight / 2 - innerHeight / 2, behavior: 'instant' });
    try {
      const mod = await x.load();
      if (token !== run || !dialog.open) return;
      const host = dialog.querySelector('[data-x]');
      host.innerHTML = '';
      widget = mod.mount(host, { lang: LANG, reduceMotion, color: x.color });
    } catch (err) {
      console.warn('[lab] exploration failed to load', err);
    }
  }
  const close = () => { if (dialog.open) dialog.close(); };
  dialog.addEventListener('close', () => {
    run++;
    teardown();
    current = null;
    dialog.innerHTML = '';
    root.classList.remove('lab-reading');
    setHash(null);
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open], [data-close]');
    if (!t) return;
    if (t.hasAttribute('data-close')) close(); else open(t.dataset.open);
  });
  lab.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (t) { open(t.dataset.open); return; }
    if (e.target.closest('.lab-back')) document.querySelector('.reality-back')?.click();
  });

  const unframe = wireFrame(lab);

  // a link straight to an exploration (#lab/<id>)
  const linked = location.hash.match(/^#lab\/([\w-]+)/);
  if (linked) setTimeout(() => open(linked[1]), 60);

  return {
    open,
    /** the road is ready: from here on, scrolling walks it */
    attach(e) { world = e; measure(); onScroll(); },
    destroy() {
      run++;
      teardown();
      if (dialog.open) dialog.close();
      io?.disconnect();
      unframe();
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onResize);
      lab.remove();
      dialog.remove();
      root.classList.remove('lab-on', 'lab-reading');
      if (location.hash.startsWith('#lab/')) setHash(null);
      scrollTo(0, before);
      dispatchEvent(new Event('resize'));          // the page re-measures what it laid out while hidden
    },
  };
}
