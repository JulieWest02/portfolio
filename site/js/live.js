// Shared UI for the live pill on every page: sound button, Bordeaux/Aspen toggle, weather text.
import { localClock } from './weather.js';
import { t } from './i18n.js';

const SOUND_KEY = 'forest-sound';

/** Wire the speaker button to a sound engine. Sound always starts silent (browser rule). */
export function setupSoundButton(sound, btn = document.getElementById('sound')) {
  const setUi = (on, armed = false) => {
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('armed', armed);
    btn.title = on ? t('soundOn') : t('soundOff');
  };
  const remember = (on) => { try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* ignore */ } };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (sound.isOn()) { sound.disable(); setUi(false); remember(false); }
    else { sound.enable(); setUi(true); remember(true); }
  });
  // Remembered "on": browsers still need a gesture, so start on the visitor's first click/tap/key.
  let wasOn = false;
  try { wasOn = localStorage.getItem(SOUND_KEY) === 'on'; } catch { /* ignore */ }
  if (!wasOn) { setUi(false); return; }
  setUi(true, true);
  const startOnGesture = (e) => {
    removeEventListener('pointerdown', startOnGesture, true);
    removeEventListener('keydown', startOnGesture, true);
    btn.classList.remove('armed');
    // a tap on the button itself is handled by its click (it will turn sound on)
    if (e.target.closest?.('#sound')) { setUi(false); return; }
    if (btn.getAttribute('aria-pressed') === 'true') sound.enable();
  };
  addEventListener('pointerdown', startOnGesture, true);
  addEventListener('keydown', startOnGesture, true);
}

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
