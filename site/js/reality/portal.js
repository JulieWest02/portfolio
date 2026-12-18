// Through the crack: a ~3.3 s cinematic, orchestrated by one GSAP timeline, in the road world's colours.
//   1. the crack splits open        5. a tunnel of teal fog and beacon light shows through the gaps
//   2. pale light leaks out         6. we push into it
//   3. nearby text shudders         7. a flash, held still while the road is built behind it, then we're out
//   4. the page fractures into shards
// Kept light on purpose: the shards are clones of only what's on screen, there is no filter on the live page,
// and the heavy work (building the world) happens behind the flash, never in the middle of motion.
// Skip (button or Esc) jumps to the end. Reduced motion gets a short colour cross-fade instead.
// Nothing here can strand the visitor: any failure still lands them on the other side.
import { portalVert, portalFrag } from './shaders.js';
import { LANG } from '../i18n.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SHARDS = 6;
const FLASH = '#ccf5ff';   // pale beacon cyan: where the portal's flash ends up (vec3(0.80, 0.96, 1.0) in the shader)

/** Polygons that fan out from point (cx, cy) to the edges of a w x h box, with jittered angles. */
function shardPolygons(cx, cy, w, h, n) {
  const angles = [];
  for (let i = 0; i < n; i++) angles.push(((i + 0.5 + (Math.sin(i * 12.9898) * 0.35)) / n) * Math.PI * 2);
  const corners = [[w, h], [0, h], [0, 0], [w, 0]].map(([x, y]) => ({ x, y, a: (Math.atan2(y - cy, x - cx) + Math.PI * 2) % (Math.PI * 2) }));
  const toEdge = (a) => {
    const dx = Math.cos(a), dy = Math.sin(a);
    const tx = dx > 0 ? (w - cx) / dx : dx < 0 ? -cx / dx : Infinity;
    const ty = dy > 0 ? (h - cy) / dy : dy < 0 ? -cy / dy : Infinity;
    const t = Math.min(tx, ty);
    return { x: cx + dx * t, y: cy + dy * t };
  };
  const polys = [];
  for (let i = 0; i < n; i++) {
    const a0 = angles[i], a1 = i + 1 < n ? angles[i + 1] : angles[0] + Math.PI * 2;
    const pts = [{ x: cx, y: cy }, toEdge(a0)];
    for (const c of corners) for (const k of [0, Math.PI * 2]) if (c.a + k > a0 && c.a + k < a1) pts.push(c);
    pts.push(toEdge(a1));
    const mid = (a0 + a1) / 2;
    polys.push({ points: pts.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(','), dir: [Math.cos(mid), Math.sin(mid)] });
  }
  return polys;
}

/** A clone of `el` where the children that are off screen are emptied (they keep their height, so the rest lines up). */
function pruned(el) {
  const c = el.cloneNode(false);
  const vh = innerHeight;
  for (const kid of el.children) {
    const r = kid.getBoundingClientRect();
    let k;
    if (kid.classList.contains('projects-hall')) k = pruned(kid);   // the tall one: prune its books too
    else {
      k = kid.cloneNode(true);
      if (r.bottom < -40 || r.top > vh + 40) { k.replaceChildren(); k.style.height = `${r.height}px`; k.style.visibility = 'hidden'; }
    }
    c.appendChild(k);
  }
  return c;
}

/** A visual-only copy of what's on screen (the content and the fixed header), for the shards. The room behind is
 *  left where it is, so it is not copied into every shard. */
function snapshot() {
  const frag = document.createElement('div');
  frag.className = 'shard-snap';
  for (const sel of ['.cabin-content', '.statement', '.credits', '.case-hero', '.case-paper', '.case-close', '.crack-wrap', '.topbar']) {
    const el = document.querySelector(sel);
    if (!el) continue;
    if (sel === '.crack-wrap' && el.parentElement.closest('.cabin-content, .statement, .case-close')) continue; // already copied with its section
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    const c = sel === '.cabin-content' ? pruned(el) : el.cloneNode(true);
    c.removeAttribute('id');
    c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    c.querySelectorAll('a, button, input').forEach((x) => x.setAttribute('tabindex', '-1'));
    Object.assign(c.style, { position: 'absolute', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, margin: '0' });
    frag.appendChild(c);
  }
  return frag;
}

export async function enter(crack, goOther) {
  let arriving = null;
  const arrive = () => (arriving ||= (async () => { await goOther(); scrollTo(0, 0); })());
  // a few painted frames, so the first (slowest) frames of the new world land while the screen is still one colour;
  // capped, because a hidden tab never paints
  const settle = (n = 3) => Promise.race([
    new Promise((res) => { const step = () => (--n <= 0 ? res() : requestAnimationFrame(step)); requestAnimationFrame(step); }),
    new Promise((res) => setTimeout(res, 900)),
  ]);

  const layer = document.createElement('div');
  layer.className = 'portal-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  const status = document.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  status.textContent = LANG === 'fr' ? 'Passage de l’autre côté.' : 'Stepping through to the other side.';
  document.body.appendChild(status);
  const cleanup = () => { layer.remove(); status.remove(); document.documentElement.classList.remove('portal-active', 'portal-arriving'); };

  // ---------- reduced motion: a short colour cross-fade ----------
  if (reduceMotion) {
    layer.classList.add('portal-fade');
    await new Promise((r) => setTimeout(r, 250));
    await arrive();
    layer.classList.add('out');
    setTimeout(cleanup, 450);
    return;
  }

  // load the tools while the crack is already starting to split (CSS)
  crack.classList.add('splitting');
  let libs;
  try {
    libs = await Promise.race([
      Promise.all([import('gsap'), import('three')]),
      new Promise((_, no) => setTimeout(() => no(new Error('slow network')), 6000)),
    ]);
  } catch (err) {
    layer.classList.add('portal-fade');
    await arrive();
    layer.classList.add('out');
    setTimeout(cleanup, 450);
    crack.classList.remove('splitting');
    return;
  }
  const [{ gsap }, THREE] = libs;
  // take over from the CSS "charging" animation at whatever point it reached
  const charged = parseFloat(getComputedStyle(crack).getPropertyValue('--open')) || 0;
  crack.style.animation = 'none';
  crack.style.setProperty('--open', charged);

  const w = innerWidth, h = innerHeight;
  const cr = crack.getBoundingClientRect();
  const cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;

  // ---------- the portal shader, behind the shards ----------
  const canvas = document.createElement('canvas');
  canvas.className = 'portal-canvas';
  layer.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  const uniforms = {
    uTime: { value: 0 }, uOpen: { value: 0 }, uZoom: { value: 0 }, uFlash: { value: 0 },
    uAspect: { value: w / h }, uCenter: { value: new THREE.Vector2(cx / w, 1 - cy / h) },
  };
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMat = new THREE.ShaderMaterial({ vertexShader: portalVert, fragmentShader: portalFrag, uniforms, transparent: true });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(quadGeo, quadMat);
  quad.frustumCulled = false;
  scene.add(quad);
  const cam = new THREE.Camera();
  let raf = 0;
  const t0 = performance.now();
  renderer.render(scene, cam);                                  // compile the shader now, while nothing is moving
  const draw = () => { raf = requestAnimationFrame(draw); uniforms.uTime.value = (performance.now() - t0) / 1000; renderer.render(scene, cam); };
  const startDrawing = () => { if (!raf) draw(); };
  let released = false;
  const releaseGL = () => {
    if (released) return;
    released = true;
    cancelAnimationFrame(raf);
    quadGeo.dispose(); quadMat.dispose(); renderer.dispose(); renderer.forceContextLoss();
  };

  // ---------- light leaking out of the crack ----------
  const leak = document.createElement('div');
  leak.className = 'portal-leak';
  leak.style.setProperty('--x', `${cx}px`);
  leak.style.setProperty('--y', `${cy}px`);
  layer.appendChild(leak);

  // ---------- nearby type: a slight shudder (GSAP transforms only, no filter on the live page) ----------
  const nearText = [...document.querySelectorAll('.statement .stmt, .credits p, .about p')];

  // ---------- shards: the screen, broken along lines that radiate from the crack ----------
  const shardBox = document.createElement('div');
  shardBox.className = 'portal-shards';
  const snap = snapshot();
  const shards = shardPolygons(cx, cy, w, h, SHARDS).map(({ points, dir }) => {
    const s = document.createElement('div');
    s.className = 'shard';
    s.style.clipPath = `polygon(${points})`;
    s.appendChild(snap.cloneNode(true));
    s.dataset.dx = dir[0]; s.dataset.dy = dir[1];
    shardBox.appendChild(s);
    return s;
  });
  shardBox.style.visibility = 'hidden';
  layer.insertBefore(shardBox, leak);

  // ---------- skip ----------
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'portal-skip';
  skip.textContent = 'Skip';
  document.body.appendChild(skip);
  skip.focus({ preventScroll: true });

  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
  tl.to(crack, { '--open': 1, duration: 0.8, ease: 'power3.in' }, 0)
    .to(leak, { opacity: 1, duration: 0.8, ease: 'power2.in' }, 0.1)
    .to(nearText.length ? nearText : {}, { skewX: (i) => (i % 2 ? 1.8 : -1.8), y: (i) => (i % 2 ? 3 : -3), duration: 0.55, ease: 'sine.inOut' }, 0.2)
    // 0.8 s: the page becomes shards (already built); the portal is behind them
    .add(() => {
      shardBox.style.visibility = 'visible';
      document.documentElement.classList.add('portal-active');
      startDrawing();
    }, 0.8)
    .to(uniforms.uOpen, { value: 0.22, duration: 0.9, ease: 'power2.out' }, 0.8)
    .to(shards, {
      x: (i, el) => el.dataset.dx * (36 + (i % 3) * 26),
      y: (i, el) => el.dataset.dy * (36 + (i % 3) * 26),
      rotation: (i) => (i % 2 ? 2.2 : -1.8), scale: 1.015,
      duration: 0.9, ease: 'power2.out', stagger: 0.025, force3D: true,
    }, 0.8)
    .to(leak, { opacity: 0.4, duration: 0.5 }, 0.95)
    // 1.5 s: into the portal; the shards fly past us
    .to(shards, {
      x: (i, el) => el.dataset.dx * w * 0.9, y: (i, el) => el.dataset.dy * h * 0.9, scale: 1.5,
      rotation: (i) => (i % 2 ? 16 : -12), opacity: 0, duration: 1.0, ease: 'power3.in', stagger: 0.02, force3D: true,
    }, 1.5)
    .to(uniforms.uOpen, { value: 2.4, duration: 1.0, ease: 'power3.in' }, 1.5)
    .to(uniforms.uZoom, { value: 1, duration: 1.3, ease: 'power2.in' }, 1.45)
    .to(leak, { opacity: 0, duration: 0.4 }, 1.7)
    // 2.5 s: a flash. The screen turns one solid colour, the timeline holds, and the road is built (and its first
    // frames drawn, and the portal's own GL context let go) behind it; only then does the flash fade out.
    .to(uniforms.uFlash, { value: 1, duration: 0.25, ease: 'power2.in' }, 2.45)
    .add(() => {
      tl.pause();
      layer.style.background = FLASH;                       // the same colour the shader just reached
      canvas.style.visibility = 'hidden';
      document.documentElement.classList.add('portal-arriving');
      // the road is up and has drawn a few frames: let go of the portal's GL context and uncover the new page
      // under the flash, which then fades away over it
      const done = () => settle().then(() => { releaseGL(); document.documentElement.classList.remove('portal-active'); return settle(2); }).then(() => tl.resume(), () => tl.resume());
      arrive().then(done, done);
    }, 2.7)
    .to(layer, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 2.75);

  const onKey = (e) => { if (e.key === 'Escape') tl.progress(1); };
  skip.addEventListener('click', () => tl.progress(1));
  addEventListener('keydown', onKey);

  await new Promise((resolve) => { tl.eventCallback('onComplete', resolve); });
  await arrive();
  removeEventListener('keydown', onKey);
  releaseGL();
  if (nearText.length) gsap.set(nearText, { clearProps: 'transform' });
  crack.classList.remove('splitting');
  crack.style.removeProperty('--open');
  crack.style.animation = '';
  skip.remove();
  cleanup();
  const h1 = document.querySelector('h1');
  if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); } // keyboard users start at the top of the other side
}
