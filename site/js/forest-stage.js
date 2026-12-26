// Runs the living forest. Setting up the graphics chip and the pictures can hold a page still for a second, so
// it all happens in a worker (js/forest-worker.js), away from the page: the headline, scrolling and clicks never
// wait for it. Browsers that can't draw from a worker run the same forest (js/forest.js) on the page instead.
import { createWind } from './wind.js';
import { grab, createSampler } from './leaves.js';

const size = (canvas) => ({ w: canvas.clientWidth, h: canvas.clientHeight, dpr: devicePixelRatio || 1 });

/**
 * color: the <img> on show; dataSrc: the sway/depth picture; iw, ih: the size of the full render.
 * Resolves to { forest, wind, sampler, canvas }, or null when only the still picture makes sense.
 */
export async function openForest(canvas, opts) {
  let stage = null;
  if (canvas.transferControlToOffscreen && window.Worker) {
    stage = await inWorker(canvas, opts);
    if (stage === null) return null;           // drawn by the processor: keep the still
    if (!stage) {                              // this browser can't after all; the canvas is spent, so take a new one
      const fresh = canvas.cloneNode(false);
      canvas.replaceWith(fresh);
      canvas = fresh;
    }
  }
  stage ||= await onPage(canvas, opts);
  if (!stage) return null;

  // the parts both ways share: window size, and drawing only while the forest can be seen
  const { forest } = stage;
  let wanted = true;
  const sync = () => forest.setActive(wanted && !document.hidden);
  document.addEventListener('visibilitychange', sync);
  addEventListener('resize', () => forest.resize(size(canvas)));
  sync();
  return { ...stage, canvas, forest: { ...forest, setActive(on) { if (on !== wanted) { wanted = on; sync(); } }, quality: forest.quality } };
}

/** The usual way. Resolves to null for "keep the still", or undefined for "try on the page". */
function inWorker(canvas, { color, dataSrc, iw, ih, cabin, onFlash }) {
  return new Promise((ok) => {
    let worker;
    try { worker = new Worker(new URL('./forest-worker.js', import.meta.url), { type: 'module' }); } catch { ok(undefined); return; }
    const wind = createWind();
    const send = (type, value, move) => worker.postMessage({ type, value }, move || []);
    let zoomed = null, quality = null, open = false;
    const giveUp = (answer) => { worker.terminate(); wind.stop(); ok(answer); };
    worker.onerror = (e) => { if (!open) { e.preventDefault(); giveUp(undefined); } };
    worker.onmessage = ({ data: { type, value } }) => {
      if (type === 'none') giveUp(value === 'processor' ? null : undefined);
      else if (type === 'flash') onFlash?.();
      else if (type === 'zoomed') zoomed?.();
      else if (type === 'quality') quality = value;
      else if (type === 'ready') {
        open = true;
        wind.relay = (what, args) => send('wind', { what, args }); // the cursor's wind blows in the worker too
        ok({
          wind, sampler: createSampler(value.color, value.data), ownWind: true,
          forest: {
            setEffects: (e, instant) => send('setEffects', [e, instant]),
            setColor: (img, dur) => send('setColor', [img.src, dur]),
            setActive: (on) => send('setActive', [on]),
            setHover: (on) => send('setHover', [on]),
            resize: (s) => send('resize', [s]),
            flicker: () => send('flicker', []),
            zoomIn: (dur) => new Promise((done) => { zoomed = done; send('zoomIn', [dur]); }),
            quality: () => quality,
          },
        });
      }
    };
    const off = canvas.transferControlToOffscreen();
    send('open', { canvas: off, colorSrc: color.src, dataSrc, iw, ih, cabin, size: size(canvas) }, [off]);
  });
}

async function onPage(canvas, { color, dataSrc, iw, ih, cabin, onFlash }) {
  const { createForest } = await import('./forest.js');
  const data = new Image();
  data.src = dataSrc;
  await data.decode();
  const wind = createWind();
  const sampler = createSampler(grab(color), grab(data));
  const forest = createForest(canvas, { color, data, iw, ih, cabin, wind, onFlash, size: size(canvas), cabinDepth: sampler.depth(cabin.cx, cabin.cy) });
  if (!forest) { wind.stop(); return null; }
  return { forest, wind, sampler, ownWind: false };
}
