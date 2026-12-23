// 01 · From pixels to production. The same product lifecycle drawn two ways: the handoff model, where design
// lets go at the spec, and the designer-as-builder model, where design carries the work to production.
// "Send a UI fix" walks a token through whichever model is showing and counts the handoffs on the way.
// An illustrative model, not measured data.

const T = {
  en: {
    modes: { handoff: 'Handoff model', builder: 'Designer as builder' },
    modeLabel: 'Lifecycle model',
    stages: ['Frame', 'Design', 'Spec', 'Build', 'Review', 'Ship', 'Learn'],
    lanes: ['Design', 'Product', 'Engineering'],
    wall: 'Handoff',
    loop: 'Change request',
    notes: { ai: 'AI-assisted', platform: 'Platform', review: 'Review', guard: 'Guardrails', folded: 'Folded into build' },
    send: 'Send a UI fix',
    again: 'Send another',
    handoffs: 'Handoffs', loops: 'Loops back', reviews: 'Reviews',
    caps: {
      handoff: 'Design owns the idea, then lets go. Every fix after the handoff becomes a ticket in someone else’s queue.',
      builder: 'Design owns the experience all the way to production. Engineering owns the platform, the guardrails and the review.',
    },
    done: {
      handoff: 'Four handoffs and one loop back before the fix reaches anyone.',
      builder: 'No handoffs. One review. The person who designed the fix ships it.',
    },
    own: 'Owns', assist: 'Supports',
  },
  fr: {
    modes: { handoff: 'Modèle de passation', builder: 'Designer qui construit' },
    modeLabel: 'Modèle de cycle produit',
    stages: ['Cadrer', 'Concevoir', 'Spécifier', 'Construire', 'Revoir', 'Livrer', 'Apprendre'],
    lanes: ['Design', 'Produit', 'Ingénierie'],
    wall: 'Passation',
    loop: 'Demande de modif',
    notes: { ai: 'Assisté par l’IA', platform: 'Plateforme', review: 'Revue', guard: 'Garde-fous', folded: 'Intégré à la construction' },
    send: 'Envoyer une correction',
    again: 'Recommencer',
    handoffs: 'Passations', loops: 'Retours en arrière', reviews: 'Revues',
    caps: {
      handoff: 'Le design porte l’idée, puis lâche prise. Chaque correction après la passation devient un ticket dans la file de quelqu’un d’autre.',
      builder: 'Le design porte l’expérience jusqu’à la production. L’ingénierie porte la plateforme, les garde-fous et la revue.',
    },
    done: {
      handoff: 'Quatre passations et un retour en arrière avant que la correction n’arrive à quiconque.',
      builder: 'Aucune passation. Une revue. La personne qui a conçu la correction la livre.',
    },
    own: 'Porte', assist: 'Contribue',
  },
};

// who owns each stage, per model: lane -> 'own' | 'assist' (+ a note). Lanes: D design, P product, E engineering.
const MODEL = {
  handoff: [
    { P: 'own', D: 'assist' },
    { D: 'own', P: 'assist' },
    { D: 'own', E: 'assist' },
    { E: 'own' },
    { E: 'own', D: 'assist' },
    { E: 'own' },
    { P: 'own', D: 'assist' },
  ],
  builder: [
    { P: 'own', D: 'own' },
    { D: 'own', P: 'assist' },
    { skip: true },
    { D: 'own', E: 'assist', note: { D: 'ai', E: 'platform' } },
    { D: 'own', E: 'assist', note: { E: 'review' } },
    { D: 'own', E: 'assist', note: { E: 'guard' } },
    { D: 'own', P: 'own' },
  ],
};
// the fix's journey: [stage, lane]. A change of lane is a handoff; 'loop' marks the change request.
const PATH = {
  handoff: [[1, 'D'], [2, 'D'], [3, 'E'], [4, 'E'], [1, 'D', 'loop'], [2, 'D'], [3, 'E'], [4, 'E'], [5, 'E'], [6, 'P']],
  builder: [[1, 'D'], [3, 'D'], [4, 'D', 'review'], [5, 'D'], [6, 'D']],
};
const LANES = ['D', 'P', 'E'];

export function mount(el, { lang = 'en', reduceMotion = false } = {}) {
  const t = T[lang] || T.en;
  let mode = 'handoff', runId = 0;
  const cells = [];
  const wrap = document.createElement('div');
  wrap.className = 'xp';
  wrap.innerHTML = `
    <div class="x-switch" role="radiogroup" aria-label="${t.modeLabel}">
      ${Object.entries(t.modes).map(([k, v]) => `<button type="button" role="radio" data-mode="${k}" aria-checked="${k === mode}">${v}</button>`).join('')}
    </div>
    <div class="xp-grid" data-mode="${mode}">
      <span class="xp-corner" style="--c:1;--r:1"></span>
      ${t.stages.map((s, i) => `<span class="xp-stage" data-s="${i}" style="--c:${i + 2};--r:1">${s}${i === 4 ? `<em class="xp-loop">↺ ${t.loop}</em>` : ''}</span>`).join('')}
      ${t.lanes.map((l, j) => `<span class="xp-lane xp-lane-${LANES[j]}" style="--c:1;--r:${j + 2}">${l}</span>`).join('')}
      ${LANES.map((ln, j) => t.stages.map((_, i) => `<span class="xp-cell" data-s="${i}" data-l="${ln}" style="--c:${i + 2};--r:${j + 2}"><i class="xp-bar"></i><em class="xp-note"></em></span>`).join('')).join('')}
      <span class="xp-wall" aria-hidden="true"><em>${t.wall}</em></span>
      <span class="xp-token" aria-hidden="true"></span>
    </div>
    <div class="xp-run">
      <button type="button" class="x-btn xp-send">${t.send}</button>
      <p class="xp-read" aria-live="polite"><span>${t.handoffs} <b data-k="h">0</b></span><span data-only="handoff">${t.loops} <b data-k="l">0</b></span><span data-only="builder">${t.reviews} <b data-k="r">0</b></span></p>
    </div>
    <p class="x-cap xp-cap" aria-live="polite"></p>
    <ul class="x-legend"><li><i class="xl-own"></i>${t.own}</li><li><i class="xl-assist"></i>${t.assist}</li></ul>`;
  el.appendChild(wrap);
  const grid = wrap.querySelector('.xp-grid');
  const token = wrap.querySelector('.xp-token');
  const cap = wrap.querySelector('.xp-cap');
  const send = wrap.querySelector('.xp-send');
  wrap.querySelectorAll('.xp-cell').forEach((c) => cells.push(c));
  const cell = (s, l) => cells.find((c) => +c.dataset.s === s && c.dataset.l === l);
  const counts = { h: 0, l: 0, r: 0 };
  const setCount = (k, v) => {
    counts[k] = v;
    const b = wrap.querySelector(`[data-k="${k}"]`);
    b.textContent = v;
    if (v) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  };

  const paint = () => {
    grid.dataset.mode = mode;
    MODEL[mode].forEach((stage, s) => {
      wrap.querySelector(`.xp-stage[data-s="${s}"]`).classList.toggle('skip', !!stage.skip);
      for (const l of LANES) {
        const c = cell(s, l);
        c.classList.toggle('own', stage[l] === 'own');
        c.classList.toggle('assist', stage[l] === 'assist');
        c.classList.toggle('skip', !!stage.skip);
        const n = stage.note?.[l] || (stage.skip && l === 'D' ? 'folded' : '');
        c.querySelector('.xp-note').textContent = n ? t.notes[n] : '';
      }
    });
    wrap.querySelectorAll('.x-switch button').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.mode === mode)); b.tabIndex = b.dataset.mode === mode ? 0 : -1; });
    cap.textContent = t.caps[mode];
  };

  const place = (s, l) => {
    const c = cell(s, l), g = grid.getBoundingClientRect(), r = c.getBoundingClientRect();
    token.style.transform = `translate(${r.left - g.left + r.width / 2}px, ${r.top - g.top + r.height / 2}px)`;
  };
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const reset = () => {
    runId++;
    for (const k of ['h', 'l', 'r']) setCount(k, 0);
    token.classList.remove('on', 'hand', 'rev');
    grid.classList.remove('running');
    cells.forEach((c) => c.classList.remove('visited'));
    send.textContent = t.send;
    send.disabled = false;
  };

  async function go() {
    reset();
    const id = runId;
    const path = PATH[mode];
    const step = reduceMotion ? 380 : 640;
    send.disabled = true;
    grid.classList.add('running');
    token.style.transition = 'none';
    place(path[0][0], path[0][1]);
    void token.offsetWidth;
    token.style.transition = '';
    token.classList.add('on');
    let prev = path[0][1];
    for (let i = 0; i < path.length; i++) {
      const [s, l, flag] = path[i];
      if (i) {
        place(s, l);
        await wait(step * 0.5);
        if (id !== runId) return;
        if (l !== prev) { setCount('h', counts.h + 1); token.classList.remove('hand'); void token.offsetWidth; token.classList.add('hand'); }
        if (flag === 'loop') setCount('l', counts.l + 1);
        if (flag === 'review') { setCount('r', counts.r + 1); token.classList.remove('rev'); void token.offsetWidth; token.classList.add('rev'); }
        prev = l;
      }
      cell(s, l).classList.add('visited');
      await wait(step * (i ? 0.5 : 0.6));
      if (id !== runId) return;
    }
    cap.textContent = t.done[mode];
    send.textContent = t.again;
    send.disabled = false;
  }

  const onSwitch = (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b || b.dataset.mode === mode) return;
    mode = b.dataset.mode;
    reset();
    paint();
  };
  const onKey = (e) => {   // arrow keys move between the two radio buttons
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    mode = mode === 'handoff' ? 'builder' : 'handoff';
    reset(); paint();
    wrap.querySelector(`.x-switch [data-mode="${mode}"]`).focus();
  };
  const sw = wrap.querySelector('.x-switch');
  sw.addEventListener('click', onSwitch);
  sw.addEventListener('keydown', onKey);
  send.addEventListener('click', go);
  const onResize = () => { if (token.classList.contains('on')) token.classList.remove('on'); };
  addEventListener('resize', onResize);
  paint();

  return () => { runId++; removeEventListener('resize', onResize); wrap.remove(); };
}
