// Headline micro-interactions. Letters are wrapped around the *real* characters (never
// copied), so the sentence reads exactly the same to screen readers, crawlers and AI agents.

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX_LABEL = 24;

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
  return el.children.length;
}

const isActivateKey = (e) => e.key === 'Enter' || e.key === ' ';

/**
 * @param {object} opts
 * @param {(rect: DOMRect) => void} [opts.onGust]  called when "experiences" is brushed by a gust
 * @param {() => void} [opts.onFlicker]            called when "experiences" is clicked (cabin lights flicker)
 */
export function initHeadline({ onGust, onFlicker } = {}) {
  const exp = document.querySelector('.headline .w-exp');
  const eng = document.querySelector('.headline .w-eng');
  const design = document.querySelector('.headline .w-design');

  // "experiences": a gust ripples through the letters, shakes a few leaves loose and stirs the trees.
  // Clicking it makes the cabin's lights flicker.
  if (exp) {
    const n = splitLetters(exp);
    let last = 0;
    const gust = () => {
      const now = performance.now();
      if (now - last < 1200) return; // one natural gust at a time
      last = now;
      exp.classList.remove('gust');
      void exp.offsetWidth; // restart the animation
      exp.classList.add('gust');
      clearTimeout(exp._t);
      exp._t = setTimeout(() => exp.classList.remove('gust'), 950 + n * 32);
      if (!reduceMotion) onGust?.(exp.getBoundingClientRect());
    };
    // one gust on its own shortly after the page loads, so visitors see the word is alive
    if (!reduceMotion) setTimeout(gust, 1600);
    exp.addEventListener('pointerenter', gust);
    exp.addEventListener('focus', gust);
    exp.addEventListener('click', () => onFlicker?.());
    exp.addEventListener('keydown', (e) => { if (isActivateKey(e)) { e.preventDefault(); onFlicker?.(); } });
  }

  // "engineering": the word re-types itself like code, caret and highlight inside its own box.
  // Clicking it cycles the word: engineering → coding → agentic AI (French: ingénierie → code → IA agentique).
  if (eng) {
    const words = (eng.dataset.cycle || eng.textContent).split('|');
    const art = eng.parentElement.querySelector('.w-eng-art'); // French article: "de l'" / "du "
    const arts = art?.dataset.art?.split('|');
    let idx = 0, n = splitLetters(eng), timer = 0, busy = false, inside = false;
    const retype = () => {
      clearTimeout(timer);
      busy = true;
      eng.classList.remove('typed', 'typing');
      void eng.offsetWidth; // restart the animation
      eng.classList.add('typing');
      const done = n * 26 + 2800; // typing + three caret blinks
      timer = setTimeout(() => {
        eng.classList.remove('typing');
        eng.classList.toggle('typed', inside); // stay highlighted only while still hovered
        busy = false;
      }, reduceMotion ? 600 : done);
    };
    const enter = () => { inside = true; if (!busy) retype(); };
    const leave = () => { inside = false; if (!busy) eng.classList.remove('typed'); };
    const next = () => {
      idx = (idx + 1) % words.length;
      eng.textContent = words[idx];
      n = splitLetters(eng);
      if (art && arts) art.textContent = arts[idx];
      retype();
    };
    eng.addEventListener('pointerenter', enter);
    eng.addEventListener('focus', enter);
    eng.addEventListener('pointerleave', leave);
    eng.addEventListener('blur', leave);
    if (words.length > 1) {
      eng.addEventListener('click', next);
      eng.addEventListener('keydown', (e) => { if (isActivateKey(e)) { e.preventDefault(); next(); } });
    }
  }

  // "AI agents": the shimmer and sparkles are CSS (:hover / :focus-visible). A tap or click
  // runs them for a moment too, so they show on touch screens.
  const ai = document.querySelector('.headline .w-ai');
  if (ai) {
    const think = () => {
      ai.classList.add('thinking');
      clearTimeout(ai._t);
      ai._t = setTimeout(() => ai.classList.remove('thinking'), 2400);
    };
    ai.addEventListener('click', think);
    ai.addEventListener('keydown', (e) => { if (isActivateKey(e)) { e.preventDefault(); think(); } });
  }

  // "design": a selection frame like a design tool's. Its label says "type here"; click it to name the layer.
  if (design) {
    const hit = design.querySelector('.sel-hit');
    const placeholder = hit?.dataset.label || '';
    let input = null;

    const finish = (keep) => {
      if (!input) return;
      const el = input;
      input = null; // first, so the blur fired by remove() doesn't finish twice
      const value = el.value.trim().slice(0, MAX_LABEL);
      if (keep) hit.dataset.label = value || placeholder;
      el.remove();
      design.classList.remove('editing');
    };
    const edit = (e) => {
      e?.stopPropagation();
      if (input || !hit) return;
      design.classList.add('editing', 'selected');
      input = document.createElement('input');
      input.className = 'sel-input';
      input.type = 'text';
      input.maxLength = MAX_LABEL;
      input.placeholder = placeholder;
      input.spellcheck = false;
      input.autocomplete = 'off';
      input.setAttribute('aria-label', document.documentElement.lang === 'fr' ? 'Nommer ce calque' : 'Name this layer');
      if (hit.dataset.label !== placeholder) input.value = hit.dataset.label;
      const size = () => { input.style.width = `${Math.max(input.value.length, placeholder.length) + 1.5}ch`; };
      size();
      input.addEventListener('input', size);
      input.addEventListener('keydown', (ev) => {
        ev.stopPropagation(); // typing a space mustn't scroll or re-trigger anything
        if (ev.key === 'Enter') { finish(true); design.focus(); }
        if (ev.key === 'Escape') { finish(false); design.focus(); }
      });
      input.addEventListener('blur', () => finish(true));
      input.addEventListener('click', (ev) => ev.stopPropagation());
      design.appendChild(input);
      input.focus();
      input.select();
    };

    hit?.addEventListener('click', edit);
    // tap/click the word to select it (shows the frame on touch screens), Enter to name it
    design.addEventListener('click', () => design.classList.toggle('selected'));
    design.addEventListener('keydown', (e) => { if (e.target === design && e.key === 'Enter') { e.preventDefault(); edit(); } });
    document.addEventListener('click', (e) => { if (!design.contains(e.target)) design.classList.remove('selected'); });
  }
}
