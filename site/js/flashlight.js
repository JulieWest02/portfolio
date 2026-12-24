// Homepage flashlight: a soft, warm pool of light follows the cursor, over the forest and on down the page.
// The cursor itself is a soft white dot (js/cursor.js). Mouse, trackpad and pen only (touch has no hover to follow), switched on by the
// first real mouse movement. Decoration only: the light ignores the pointer.

export function initFlashlight() {
  if (!document.querySelector('.scene')) return;

  const beam = document.createElement('div');
  beam.className = 'flashlight-beam';
  beam.setAttribute('aria-hidden', 'true');
  document.body.append(beam);

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tx = innerWidth * 0.62, ty = innerHeight * 0.55;   // start near the cabin
  let x = tx, y = ty, raf = 0;

  const draw = () => {
    // the pool of light lags a little, like a hand-held beam catching up
    const k = reduceMotion ? 1 : 0.18;
    x += (tx - x) * k;
    y += (ty - y) * k;
    beam.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; // moved, never repainted
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(draw) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    document.documentElement.classList.add('flashlight');
    tx = e.clientX; ty = e.clientY;
    // brighter over anything you can click
    beam.classList.toggle('hot', !!e.target.closest?.('a, button, [tabindex], label'));
    beam.classList.add('on');
    kick();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => beam.classList.remove('on'));
}
