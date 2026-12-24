// Through the mirror: a ~3.4 s cinematic, orchestrated by one GSAP timeline, in the road world's colours.
//   1. the world darkens and we lean in: the floor grows around the mirror and the mirror slides to the centre
//   2. the reflection starts to turn and fall inward, the cracks flare
//   3. the glass fills the screen and becomes the portal's tunnel (the same colours), and we push into it
//   4. a flash, held still while the road is built behind it, then we're out
// The floor itself (plate, live glass, leaves) is what moves: it's lifted into the portal layer for the trip and put
// back after. The heavy work (building the world) happens behind the flash, never in the middle of motion.
// Skip (button or Esc) jumps to the end. Reduced motion gets a short colour cross-fade instead.
// Nothing here can strand the visitor: any failure still lands them on the other side.
import { portalVert, portalFrag } from './shaders.js';
import { LANG } from '../i18n.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLASH = '#ccf5ff';   // pale beacon cyan: where the portal's flash ends up (vec3(0.80, 0.96, 1.0) in the shader)

/** mirror: the object js/mirror.js hands over (art, center(), size(), dive, wake). goOther: switch reality. */
export async function enterMirror(mirror, goOther) {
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
  status.textContent = LANG === 'fr' ? 'Passage de l’autre côté du miroir.' : 'Stepping through the mirror.';
  document.body.appendChild(status);

  // the floor, lifted out of the footer into the layer for the trip (a placeholder keeps the page from jumping)
  const art = mirror.art;
  const home = art.parentElement, holder = document.createComment('mirror-art');
  let lifted = false;
  const lift = () => {
    const r = art.getBoundingClientRect();
    home.replaceChild(holder, art);
    Object.assign(art.style, { position: 'absolute', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, willChange: 'transform' });
    layer.appendChild(art);
    lifted = true;
    return r;
  };
  const putBack = () => {
    if (!lifted) return;
    lifted = false;
    art.removeAttribute('style');
    holder.replaceWith(art);
  };
  const cleanup = () => {
    putBack();
    mirror.dive = 0;
    layer.remove(); status.remove();
    document.documentElement.classList.remove('portal-active', 'portal-arriving');
  };

  // ---------- reduced motion: a short colour cross-fade ----------
  if (reduceMotion) {
    layer.classList.add('portal-fade');
    await new Promise((r) => setTimeout(r, 250));
    await arrive();
    layer.classList.add('out');
    setTimeout(cleanup, 450);
    return;
  }

  mirror.wake(true);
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
    return;
  }
  const [{ gsap }, THREE] = libs;

  const w = innerWidth, h = innerHeight;
  const c = mirror.center(), g = mirror.size();

  // ---------- the dark the world falls into while we lean in ----------
  const dim = document.createElement('div');
  dim.className = 'portal-dim';
  layer.appendChild(dim);
  const r = lift();
  // grow around the glass's centre until the glass covers the screen, sliding it to the middle on the way
  gsap.set(art, { transformOrigin: `${c.x - r.left}px ${c.y - r.top}px` });
  const fill = 1.35 * Math.max(w / Math.max(1, g.w), h / Math.max(1, g.h));

  // ---------- the portal shader, over the floor once the glass fills the screen ----------
  const canvas = document.createElement('canvas');
  canvas.className = 'portal-canvas';
  canvas.style.opacity = '0';
  layer.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  const uniforms = {
    uTime: { value: 0 }, uOpen: { value: 2.4 }, uZoom: { value: 0 }, uFlash: { value: 0 },
    uAspect: { value: w / h }, uCenter: { value: new THREE.Vector2(0.5, 0.5) },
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
  renderer.render(scene, cam);                                  // compile the shader now, before anything moves
  const draw = () => { raf = requestAnimationFrame(draw); uniforms.uTime.value = (performance.now() - t0) / 1000; renderer.render(scene, cam); };
  let released = false;
  const releaseGL = () => {
    if (released) return;
    released = true;
    cancelAnimationFrame(raf);
    quadGeo.dispose(); quadMat.dispose(); renderer.dispose(); renderer.forceContextLoss();
  };

  // ---------- skip ----------
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'portal-skip';
  skip.textContent = LANG === 'fr' ? 'Passer' : 'Skip';
  document.body.appendChild(skip);
  skip.focus({ preventScroll: true });

  const dive = { v: 0 };
  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
  tl.to(dim, { opacity: 0.92, duration: 1.0, ease: 'power1.inOut' }, 0)
    // 0-2 s: leaning in. Slow at first, then the mirror pulls
    .to(art, { x: w / 2 - c.x, y: h / 2 - c.y, duration: 1.6, ease: 'power2.inOut', force3D: true }, 0)
    .to(art, { scale: fill, duration: 2.1, ease: 'power3.in', force3D: true }, 0.1)
    .to(dive, { v: 1, duration: 2.0, ease: 'power2.in', onUpdate: () => { mirror.dive = dive.v; } }, 0.15)
    // 1.5 s: the glass is the whole screen; it becomes the tunnel (sharp, full size) and we push into it
    .add(() => { draw(); document.documentElement.classList.add('portal-active'); }, 1.45)
    .to(canvas, { opacity: 1, duration: 0.55, ease: 'power1.in' }, 1.5)
    .to(uniforms.uZoom, { value: 1, duration: 1.2, ease: 'power2.in' }, 1.7)
    .add(() => { art.style.visibility = 'hidden'; }, 2.1)
    // 2.75 s: a flash. The screen turns one solid colour, the timeline holds, and the road is built (and its first
    // frames drawn, and the portal's own GL context let go) behind it; only then does the flash fade out.
    .to(uniforms.uFlash, { value: 1, duration: 0.25, ease: 'power2.in' }, 2.7)
    .add(() => {
      tl.pause();
      layer.style.background = FLASH;                       // the same colour the shader just reached
      canvas.style.visibility = 'hidden';
      putBack();                                            // the floor goes home, out of sight under the flash
      document.documentElement.classList.add('portal-arriving');
      const done = () => settle().then(() => { releaseGL(); document.documentElement.classList.remove('portal-active'); return settle(2); }).then(() => tl.resume(), () => tl.resume());
      arrive().then(done, done);
    }, 2.95)
    .to(layer, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 3.0);

  const onKey = (e) => { if (e.key === 'Escape') tl.progress(1); };
  skip.addEventListener('click', () => tl.progress(1));
  addEventListener('keydown', onKey);

  await new Promise((resolve) => { tl.eventCallback('onComplete', resolve); });
  await arrive();
  removeEventListener('keydown', onKey);
  releaseGL();
  gsap.set(art, { clearProps: 'all' });
  skip.remove();
  cleanup();
  mirror.wake(false);
  const h1 = document.querySelector('h1');
  if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); } // keyboard users start at the top of the other side
}
