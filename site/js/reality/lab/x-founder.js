// 03 · The designer as founder. A framework: six things designers already practise, each tied to the business
// decision it informs and placed where it sits between desirable, feasible and viable.

const T = {
  en: {
    lenses: { D: 'Desirable', F: 'Feasible', V: 'Viable' },
    lensSub: { D: 'People want it', F: 'We can build it', V: 'It can sustain itself' },
    pick: 'Design competencies',
    informs: 'The decision it informs',
    sits: 'Sits between',
    and: ' + ',
    items: [
      ['Finding problems worth solving', 'DV', 'Is this worth building a company around?', 'Designers are trained to question the brief. Founders have to question the idea before they fall in love with it.'],
      ['Understanding unmet needs', 'D', 'Who is this really for, and what will they pay for?', 'Research turns guesses about customers into evidence before the money is spent.'],
      ['Navigating ambiguity', 'DF', 'What do we do when there is no clear answer yet?', 'Design moves forward by making things concrete enough to react to, long before anything is certain.'],
      ['Connecting desirable, feasible and viable', 'DFV', 'Can we build it, will people want it, and will it pay?', 'A product that wins on one lens is not a business. Design practice is built on holding all three at once.'],
      ['Building and learning with little', 'FV', 'What is the smallest test that tells us something real?', 'Prototyping buys learning cheaply, which is exactly what an early company can afford.'],
      ['Turning ideas into lasting businesses', 'V', 'Keep going, change course or stop?', 'Iteration doesn’t stop at the product. Pricing, operations and growth can be designed too.'],
    ],
  },
  fr: {
    lenses: { D: 'Désirable', F: 'Faisable', V: 'Viable' },
    lensSub: { D: 'Les gens le veulent', F: 'On sait le construire', V: 'Ça tient dans la durée' },
    pick: 'Compétences de design',
    informs: 'La décision qu’elle éclaire',
    sits: 'Se situe entre',
    and: ' + ',
    items: [
      ['Trouver les problèmes qui valent la peine', 'DV', 'Est-ce que ça vaut la peine d’y bâtir une entreprise ?', 'Les designers apprennent à questionner le brief. Les fondateurs doivent questionner l’idée avant d’en tomber amoureux.'],
      ['Comprendre les besoins non satisfaits', 'D', 'Pour qui est-ce vraiment, et pour quoi paieront-ils ?', 'La recherche transforme des suppositions sur les clients en preuves, avant de dépenser l’argent.'],
      ['Avancer dans l’ambiguïté', 'DF', 'Que faire quand il n’y a pas encore de réponse claire ?', 'Le design avance en rendant les choses assez concrètes pour réagir, bien avant que quoi que ce soit soit certain.'],
      ['Relier désirable, faisable et viable', 'DFV', 'Peut-on le construire, les gens le voudront-ils, et est-ce rentable ?', 'Un produit qui ne gagne que sur un axe n’est pas une entreprise. La pratique du design consiste à tenir les trois à la fois.'],
      ['Construire et apprendre avec peu', 'FV', 'Quel est le plus petit test qui nous apprendra quelque chose de vrai ?', 'Le prototypage permet d’apprendre à moindre coût, exactement ce qu’une jeune entreprise peut se permettre.'],
      ['Transformer des idées en entreprises durables', 'V', 'Continuer, changer de cap ou s’arrêter ?', 'L’itération ne s’arrête pas au produit. Les prix, les opérations et la croissance se conçoivent aussi.'],
    ],
  },
};

// the three circles (viewBox 0 0 320 300) and the centre of each region
const C = { D: [122, 112], F: [198, 112], V: [160, 178] };
const R = 92;
const SPOT = { D: [86, 86], F: [234, 86], V: [160, 236], DF: [160, 84], DV: [118, 166], FV: [202, 166], DFV: [160, 134] };

export function mount(el, { lang = 'en' } = {}) {
  const t = T[lang] || T.en;
  let sel = 0;
  const wrap = document.createElement('div');
  wrap.className = 'xf';
  wrap.innerHTML = `
    <div class="xf-venn">
      <svg viewBox="0 0 320 300" role="img" aria-labelledby="xf-venn-t">
        <title id="xf-venn-t">${t.lenses.D}, ${t.lenses.F}, ${t.lenses.V}</title>
        ${Object.entries(C).map(([k, [x, y]]) => `<circle class="xf-c" data-lens="${k}" cx="${x}" cy="${y}" r="${R}"/>`).join('')}
        <g class="xf-spot"><circle r="15" class="xf-spot-halo"/><circle r="5.5" class="xf-spot-dot"/></g>
        <text class="xf-lt" data-lens="D" x="40" y="22">${t.lenses.D}</text>
        <text class="xf-lt" data-lens="F" x="280" y="22" text-anchor="end">${t.lenses.F}</text>
        <text class="xf-lt" data-lens="V" x="160" y="294" text-anchor="middle">${t.lenses.V}</text>
      </svg>
      <ul class="xf-key">${Object.keys(C).map((k) => `<li data-lens="${k}"><b>${t.lenses[k]}</b> ${t.lensSub[k]}</li>`).join('')}</ul>
    </div>
    <div class="xf-side">
      <div class="xf-chips" role="group" aria-label="${t.pick}">
        ${t.items.map(([name], i) => `<button type="button" class="xf-chip" data-i="${i}" aria-pressed="${i === sel}"><span class="xf-chip-n">${String(i + 1).padStart(2, '0')}</span>${name}</button>`).join('')}
      </div>
      <div class="xf-card" aria-live="polite">
        <p class="xf-k">${t.informs}</p>
        <p class="xf-q"></p>
        <p class="xf-a"></p>
        <p class="xf-sits"><span>${t.sits}</span> <b></b></p>
      </div>
    </div>`;
  el.appendChild(wrap);
  const spot = wrap.querySelector('.xf-spot');
  const card = wrap.querySelector('.xf-card');

  function show(i) {
    sel = i;
    const [, lenses, q, a] = t.items[i];
    wrap.querySelectorAll('.xf-chip').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.i === i)));
    wrap.querySelectorAll('[data-lens]').forEach((n) => n.classList.toggle('lit', lenses.includes(n.dataset.lens)));
    const [x, y] = SPOT[lenses];
    spot.style.transform = `translate(${x}px, ${y}px)`;
    card.querySelector('.xf-q').textContent = q;
    card.querySelector('.xf-a').textContent = a;
    card.querySelector('.xf-sits b').textContent = [...lenses].map((k) => t.lenses[k]).join(t.and);
    card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap');
  }
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('.xf-chip');
    if (!b) return;
    show(+b.dataset.i);
    b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });   // phones: keep the chosen one in the row's view
  });
  show(0);
  return () => wrap.remove();
}
