// The cursor: a small white dot with a soft, feathered glow, on every page.
// Mouse, trackpad and pen only: it switches on with the first real mouse movement, so touch screens keep
// their normal behaviour, and the system cursor comes back over text fields and inside modal dialogs
// (a <dialog> sits in the browser's top layer, above anything a page can draw).
// It grows over anything clickable and dips when pressed. Decoration only: it ignores the pointer.

const fine = matchMedia('(hover: hover) and (pointer: fine)');

if (fine.matches && !window.__dotCursor) {
  window.__dotCursor = true;

  const css = document.createElement('style');
  css.textContent = `
    html.dot-cursor:not(.dot-off), html.dot-cursor:not(.dot-off) * { cursor: none !important; }
    html.dot-cursor input, html.dot-cursor textarea, html.dot-cursor [contenteditable="true"] { cursor: text !important; }
    .dot-cursor-el {
      position: fixed; left: 0; top: 0; z-index: 2147483647; width: 10px; height: 10px; margin: -5px 0 0 -5px;
      border-radius: 50%; pointer-events: none; opacity: 0;
      background: radial-gradient(circle, #fff 0 38%, rgba(255, 255, 255, .85) 52%, rgba(255, 255, 255, 0) 72%);
      box-shadow: 0 0 8px 2px rgba(255, 255, 255, .45), 0 0 22px 8px rgba(255, 255, 255, .16), 0 0 44px 18px rgba(200, 225, 255, .07);
      transition: opacity .25s ease, scale .3s cubic-bezier(.2, .8, .2, 1), box-shadow .3s ease;
    }
    .dot-cursor-el.on { opacity: 1; }
    .dot-cursor-el.hot { scale: 2.1; box-shadow: 0 0 10px 2px rgba(255, 255, 255, .35), 0 0 26px 8px rgba(255, 255, 255, .12), 0 0 48px 18px rgba(200, 225, 255, .06); }
    .dot-cursor-el.down { scale: .7; }
    .dot-cursor-el.hot.down { scale: 1.6; }
    html.dot-off .dot-cursor-el { opacity: 0; }
    @media (prefers-reduced-motion: reduce) { .dot-cursor-el { transition: opacity .2s ease; } }
  `;
  document.head.append(css);

  const dot = document.createElement('div');
  dot.className = 'dot-cursor-el';
  dot.setAttribute('aria-hidden', 'true');
  document.body.append(dot);

  const root = document.documentElement;
  const CLICKABLE = 'a, button, [role="button"], [tabindex]:not([tabindex="-1"]), label, summary, select';
  let x = -100, y = -100, queued = false;

  // moved with `translate`, not `transform`: CSS applies the `scale` used for .hot/.down inside `translate` (around
  // the dot's own centre) but outside `transform`, where it would scale the position too and fling the dot away
  const draw = () => { queued = false; dot.style.translate = `${x}px ${y}px`; };

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    root.classList.add('dot-cursor');
    root.classList.toggle('dot-off', !!e.target.closest?.('dialog[open]'));
    x = e.clientX; y = e.clientY;
    dot.classList.add('on');
    dot.classList.toggle('hot', !!e.target.closest?.(CLICKABLE) || /pointer|grab/.test(root.style.cursor)); // the road's 3D objects set it on <html>
    if (!queued) { queued = true; requestAnimationFrame(draw); }
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') dot.classList.add('down'); }, { passive: true });
  addEventListener('pointerup', () => dot.classList.remove('down'), { passive: true });
  root.addEventListener('pointerleave', () => dot.classList.remove('on'));
  addEventListener('blur', () => dot.classList.remove('on'));
}
