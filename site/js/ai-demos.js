// The two illustrative demos on work/ai-transformation.html (figure.aid[data-aid]).
// Every scenario is already in the HTML, so crawlers, screen readers and no-JS readers get all of it.
// This script only turns the stack into a one-at-a-time conversation: it shows the prompt buttons,
// hides all but one scenario, and "types" the assistant's answer. Reduced motion: no typing delay.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const demo of document.querySelectorAll('[data-aid]')) {
  const tablist = demo.querySelector('[role="tablist"]');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const status = demo.querySelector('[data-aid-status]');
  let typing = null;

  const show = (i, { focus = false, animate = true } = {}) => {
    clearTimeout(typing);
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      panel.hidden = !on;
      if (!on) return;
      const bot = panel.querySelector('.aid-bot');
      if (animate && !reduceMotion) {
        bot.classList.add('is-typing');
        typing = setTimeout(() => bot.classList.remove('is-typing'), 650);
      } else bot.classList.remove('is-typing');
      if (status) status.textContent = animate ? `Showing the answer to: ${t.textContent}` : '';
    });
    if (focus) tabs[i].focus();
  };

  tablist.hidden = false;
  demo.querySelectorAll('.aid-follow').forEach((f) => { f.hidden = false; });
  demo.classList.add('is-live');
  show(0, { animate: false });

  tabs.forEach((t, i) => t.addEventListener('click', () => show(i)));
  tablist.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    show(n, { focus: true });
  });

  // "Ask next" suggestions jump to another scenario, as if the person had asked it.
  for (const b of demo.querySelectorAll('[data-aid-goto]')) {
    b.addEventListener('click', () => {
      const i = tabs.findIndex((t) => t.id === b.dataset.aidGoto);
      if (i >= 0) show(i, { focus: true });
    });
  }
}
