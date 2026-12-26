// The living forest, drawn away from the page. js/forest-stage.js starts it and passes everything on by message.
import { createForest } from './forest.js';
import { createWind } from './wind.js';
import { grab, createSampler } from './leaves.js';

let forest = null, wind = null;
const send = (type, value, move) => postMessage({ type, value }, move || []);

// the page has just loaded these pictures, so they come from the browser's cache
async function picture(src) {
  const r = await fetch(src, { cache: 'force-cache' });
  if (!r.ok) throw new Error(`${r.status} ${src}`);
  return createImageBitmap(await r.blob());
}

async function open({ canvas, colorSrc, dataSrc, iw, ih, cabin, size }) {
  const [color, data] = await Promise.all([picture(colorSrc), picture(dataSrc)]);
  wind = createWind(null);
  const col = grab(color), dat = grab(data);
  forest = createForest(canvas, {
    color, data, iw, ih, cabin, wind, size,
    cabinDepth: createSampler(col, dat).depth(cabin.cx, cabin.cy),
    onFlash: () => send('flash'), onQuality: (q) => send('quality', q), onProcessor: () => send('none', 'processor'),
  });
  color.close(); data.close();
  if (!forest) { send('none'); return; }       // ignored when 'processor' was sent just before
  send('ready', { color: col, data: dat }, [col.px.buffer, dat.px.buffer]);
}

let latest = 0;
onmessage = async ({ data: { type, value } }) => {
  if (type === 'open') { try { await open(value); } catch (err) { console.warn(err); send('none'); } return; }
  if (!forest) return;
  if (type === 'wind') wind[value.what](...value.args);
  else if (type === 'zoomIn') { await forest.zoomIn(...value); send('zoomed'); }
  else if (type === 'setColor') {
    const id = ++latest;
    const pic = await picture(value[0]);
    if (id === latest) forest.setColor(pic, value[1]);
    pic.close();
  } else forest[type](...value);
};
