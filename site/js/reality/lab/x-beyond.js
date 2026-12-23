// 02 · Designing beyond the human. One capability (reschedule a delivery) seen by three users at once:
// a person using an interface, a developer calling an API, an AI agent acting on someone's behalf.
// Choosing a day in the person's view rewrites the other two; the shared fields light up together;
// "Something goes wrong" shows the same failure, and its recovery, designed for each.

const DAYS = [
  { iso: '2027-01-11', en: ['Mon 11', 'Monday'], fr: ['lun. 11', 'lundi'] },
  { iso: '2027-01-12', en: ['Tue 12', 'Tuesday'], fr: ['mar. 12', 'mardi'] },
  { iso: '2027-01-13', en: ['Wed 13', 'Wednesday'], fr: ['mer. 13', 'mercredi'] },
];
const NEXT = { iso: '2027-01-14', en: ['Thu 14', 'Thursday'], fr: ['jeu. 14', 'jeudi'] };   // the next free slot when a day is full

const T = {
  en: {
    task: 'One capability: reschedule a delivery.',
    viewAs: 'View as',
    tabs: { person: 'Person', dev: 'Developer', agent: 'AI agent' },
    heads: { person: 'A person sees', dev: 'A developer calls', agent: 'An agent reasons' },
    fail: 'Something goes wrong',
    fields: { order: 'Order', date: 'New day', reason: 'Reason' },
    highlight: 'Highlight a field',
    card: 'Your delivery', order: 'Order', choose: 'Choose a new day', why: 'Why?',
    reasons: { not_home: 'I won’t be home', travelling: 'I’m travelling' },
    confirm: 'Confirm new day',
    ok: (d) => `Done. Arriving ${d}, 9:00–12:00.`,
    full: (d, n) => `${d} is full. The next free slot is ${n} morning.`,
    take: (n) => `Take ${n}`,
    intent: (d, r) => `“Move my delivery to ${d}, ${r === 'travelling' ? 'I’m away' : 'I won’t be home'}.”`,
    user: 'User',
    from: { order: '← open orders', date: (d) => `← “${d}”`, reason: '← inferred' },
    desc: 'Moves a delivery to another day. If that day is full, offer the next free slot and ask before booking it.',
    says: 'Agent replies',
    agentOk: (d) => `“Done. It now arrives ${d} morning.”`,
    agentFull: (d, n) => `“${d} is full. ${n} morning is free. Shall I book it?”`,
    message: (iso) => `No delivery slots left on ${iso}.`,
    cap: 'One experience, three surfaces. The intent, the context and the recovery are the same design problem.',
  },
  fr: {
    task: 'Une seule fonctionnalité : décaler une livraison.',
    viewAs: 'Voir en tant que',
    tabs: { person: 'Personne', dev: 'Développeur', agent: 'Agent IA' },
    heads: { person: 'Une personne voit', dev: 'Un développeur appelle', agent: 'Un agent raisonne' },
    fail: 'Quelque chose échoue',
    fields: { order: 'Commande', date: 'Nouveau jour', reason: 'Motif' },
    highlight: 'Mettre un champ en évidence',
    card: 'Votre livraison', order: 'Commande', choose: 'Choisir un nouveau jour', why: 'Pourquoi ?',
    reasons: { not_home: 'Je ne serai pas là', travelling: 'Je serai en voyage' },
    confirm: 'Confirmer le jour',
    ok: (d) => `C’est fait. Livraison ${d}, 9 h – 12 h.`,
    full: (d, n) => `${cap1(d)} est complet. Le prochain créneau libre est ${n} matin.`,
    take: (n) => `Prendre ${n}`,
    intent: (d, r) => `« Décale ma livraison à ${d}, ${r === 'travelling' ? 'je serai en voyage' : 'je ne serai pas là'}. »`,
    user: 'Utilisateur',
    from: { order: '← commandes en cours', date: (d) => `← « ${d} »`, reason: '← déduit' },
    desc: 'Moves a delivery to another day. If that day is full, offer the next free slot and ask before booking it.',
    says: 'L’agent répond',
    agentOk: (d) => `« C’est fait. Elle arrive ${d} matin. »`,
    agentFull: (d, n) => `« ${cap1(d)} est complet. ${cap1(n)} matin est libre. Je le réserve ? »`,
    message: (iso) => `No delivery slots left on ${iso}.`,
    cap: 'Une expérience, trois surfaces. L’intention, le contexte et la reprise après erreur sont le même problème de design.',
  },
};
function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

const f = (k, v) => `<span class="xb-f" data-f="${k}">${v}</span>`;
const str = (s) => `<span class="xb-s">"${s}"</span>`;

export function mount(el, { lang = 'en' } = {}) {
  const t = T[lang] || T.en;
  const L = lang === 'fr' ? 'fr' : 'en';
  const state = { day: 1, reason: 'not_home', fail: false, view: 'person', confirmed: false };
  const wrap = document.createElement('div');
  wrap.className = 'xb';
  wrap.innerHTML = `
    <div class="xb-bar">
      <p class="xb-task">${t.task}</p>
      <button type="button" class="x-btn xb-fail" aria-pressed="false"><span class="xb-fail-dot" aria-hidden="true"></span>${t.fail}</button>
    </div>
    <div class="x-switch xb-views" role="radiogroup" aria-label="${t.viewAs}">
      ${Object.entries(t.tabs).map(([k, v]) => `<button type="button" role="radio" data-view="${k}" aria-checked="${k === state.view}" tabindex="${k === state.view ? 0 : -1}">${v}</button>`).join('')}
    </div>
    <div class="xb-cols" data-view="${state.view}">
      <section class="xb-col xb-person" data-col="person"><h4 class="xb-h">${t.heads.person}</h4><div class="xb-body"></div></section>
      <section class="xb-col xb-dev" data-col="dev"><h4 class="xb-h">${t.heads.dev}</h4><pre class="xb-code"><code></code></pre></section>
      <section class="xb-col xb-agent" data-col="agent"><h4 class="xb-h">${t.heads.agent}</h4><div class="xb-agentbody"></div></section>
    </div>
    <div class="xb-legend" role="group" aria-label="${t.highlight}">
      ${Object.entries(t.fields).map(([k, v]) => `<button type="button" class="xb-key" data-key="${k}" aria-pressed="false"><i data-f="${k}"></i>${v}</button>`).join('')}
    </div>
    <p class="x-cap">${t.cap}</p>`;
  el.appendChild(wrap);
  const cols = wrap.querySelector('.xb-cols');
  const person = wrap.querySelector('.xb-person .xb-body');
  const code = wrap.querySelector('.xb-dev code');
  const agent = wrap.querySelector('.xb-agentbody');
  const failBtn = wrap.querySelector('.xb-fail');

  const day = () => (state.day === 3 ? NEXT : DAYS[state.day]);
  function render() {
    const d = day(), full = state.fail && state.day !== 3;
    const short = d[L][0], long = d[L][1];
    // a person: a small, real interface
    person.innerHTML = `
      <div class="xb-ui">
        <p class="xb-ui-k">${t.card}</p>
        <p class="xb-ui-order">${t.order} ${f('order', '#A-2048')}</p>
        <p class="xb-ui-k">${t.choose}</p>
        <div class="xb-days" data-f="date">${[...DAYS, ...(state.day === 3 ? [NEXT] : [])].map((x, i) => `<button type="button" class="xb-day" data-day="${i}" aria-pressed="${i === state.day}">${x[L][0]}</button>`).join('')}</div>
        <label class="xb-ui-k" for="xb-reason">${t.why}</label>
        <select id="xb-reason" class="xb-select" data-f="reason">${Object.entries(t.reasons).map(([k, v]) => `<option value="${k}"${k === state.reason ? ' selected' : ''}>${v}</option>`).join('')}</select>
        ${full
          ? `<p class="xb-msg xb-msg-bad" role="status">${t.full(cap1(long), NEXT[L][1])}</p><button type="button" class="xb-confirm" data-take>${t.take(NEXT[L][1])}</button>`
          : state.confirmed
            ? `<p class="xb-msg xb-msg-ok" role="status">${t.ok(long)}</p>`
            : `<button type="button" class="xb-confirm" data-confirm>${t.confirm}</button>`}
      </div>`;
    // a developer: the request and what comes back
    code.innerHTML = [
      `<span class="xb-m">POST</span> /deliveries/${f('order', 'A-2048')}/reschedule`,
      '{',
      `  "date": ${f('date', str(d.iso))},`,
      `  "reason": ${f('reason', str(state.reason))}`,
      '}',
      '',
      full ? '<span class="xb-st xb-st-bad">← 409 Conflict</span>' : '<span class="xb-st xb-st-ok">← 200 OK</span>',
      ...(full ? [
        '{ "error": {',
        `    "code": ${str('slot_unavailable')},`,
        `    "message": ${str(t.message(d.iso))},`,
        `    "next_available": ${str(`${NEXT.iso}T09:00`)}`,
        '} }',
      ] : [
        '{',
        `  "status": ${str('rescheduled')},`,
        `  "date": ${f('date', str(d.iso))},`,
        `  "window": ${str('09:00-12:00')}`,
        '}',
      ]),
    ].join('\n');
    // an agent: the intent, the tool it picks, what it fills in and why, and how it recovers
    agent.innerHTML = `
      <p class="xb-intent"><span class="xb-who">${t.user}</span>${t.intent(long, state.reason)}</p>
      <pre class="xb-code"><code><span class="xb-m">tool</span> reschedule_delivery
  order_id: ${f('order', str('A-2048'))}  <span class="xb-why">${t.from.order}</span>
  date:     ${f('date', str(d.iso))}  <span class="xb-why">${t.from.date(long)}</span>
  reason:   ${f('reason', str(state.reason))}  <span class="xb-why">${t.from.reason}</span>
<span class="xb-c"># ${t.desc}</span>${full ? `

<span class="xb-st xb-st-bad">← unavailable</span>
  next_available: ${str(`${NEXT.iso}T09:00`)}
  action: ${str('ask_user')}` : ''}</code></pre>
      <p class="xb-says"><span class="xb-who">${t.says}</span>${full ? t.agentFull(long, NEXT[L][1]) : t.agentOk(long)}</p>`;
  }

  const onClick = (e) => {
    const v = e.target.closest('[data-view]');
    if (v) { setView(v.dataset.view); return; }
    const dbtn = e.target.closest('[data-day]');
    if (dbtn) { state.day = +dbtn.dataset.day; state.confirmed = false; render(); focusDay(); return; }
    if (e.target.closest('[data-confirm]')) { state.confirmed = true; render(); return; }
    if (e.target.closest('[data-take]')) { state.day = 3; state.confirmed = true; render(); return; }
    if (e.target.closest('.xb-fail')) {
      state.fail = !state.fail; state.confirmed = false;
      if (state.day === 3) state.day = 1;
      failBtn.setAttribute('aria-pressed', String(state.fail));
      wrap.classList.toggle('failing', state.fail);
      render();
      return;
    }
    const key = e.target.closest('[data-key]');
    if (key) {
      const on = key.getAttribute('aria-pressed') !== 'true';
      wrap.querySelectorAll('[data-key]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      key.setAttribute('aria-pressed', String(on));
      pinned = on ? key.dataset.key : '';
      setHl(pinned);
    }
  };
  const focusDay = () => wrap.querySelector('.xb-day[aria-pressed="true"]')?.focus({ preventScroll: true });
  const onChange = (e) => { if (e.target.matches('.xb-select')) { state.reason = e.target.value; state.confirmed = false; render(); wrap.querySelector('.xb-select').focus(); } };
  function setView(view) {
    state.view = view;
    cols.dataset.view = view;
    wrap.querySelectorAll('[data-view]').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.view === view)); b.tabIndex = b.dataset.view === view ? 0 : -1; });
  }
  const views = Object.keys(t.tabs);
  const onKey = (e) => {
    if (!e.target.closest('.xb-views') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const i = (views.indexOf(state.view) + (e.key === 'ArrowRight' ? 1 : views.length - 1)) % views.length;
    setView(views[i]);
    wrap.querySelector(`[data-view="${views[i]}"]`).focus();
  };
  // the same field, lit in all three views at once
  let pinned = '';
  const setHl = (k) => { if (k) wrap.dataset.hl = k; else delete wrap.dataset.hl; };
  const onOver = (e) => { const x = e.target.closest('[data-f]'); setHl(x ? x.dataset.f : pinned); };
  const onOut = () => setHl(pinned);
  wrap.addEventListener('click', onClick);
  wrap.addEventListener('change', onChange);
  wrap.addEventListener('keydown', onKey);
  cols.addEventListener('pointerover', onOver);
  cols.addEventListener('pointerleave', onOut);
  render();

  return () => wrap.remove();
}
