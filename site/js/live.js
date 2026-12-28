// Shared UI for the live pill on every page: Bordeaux/Aspen toggle, weather text.
import { localClock } from './weather.js';
import { t } from './i18n.js';

/** The live label: weather text + place radio group. onSelect(key) fires when a place is picked. */
export function createLiveLabel(onSelect) {
  const root = document.getElementById('live');
  const text = document.getElementById('live-text');
  const buttons = [...root.querySelectorAll('.places [data-place]')];
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => onSelect(b.dataset.place));
    b.addEventListener('keydown', (e) => { // radio group: arrows move and select
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const nb = buttons[(i + step + buttons.length) % buttons.length];
      nb.focus();
      onSelect(nb.dataset.place);
    });
  });
  return {
    show(w) {
      const parts = w.preview ? [t('preview')] : [];
      if (w.temp != null) parts.push(`${w.temp}°`);
      parts.push(w.live ? w.text : t('weatherUnavailable'));
      if (!w.preview) parts.push(localClock(w.tz));
      text.textContent = parts.join(' · ');
      root.hidden = false;
    },
    mark(key) {
      for (const b of buttons) {
        const on = b.dataset.place === key;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      }
    },
    loading(on) { root.classList.toggle('loading', on); },
  };
}
