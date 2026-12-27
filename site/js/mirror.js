// The way to the other side: an antique mirror lying in the leaves of the footer floor (mirror.py renders it into the
// floor plates). This module makes it alive and findable:
//   · a real <button> over the glass (outside the aria-hidden floor), shaped like it
//   · the glass itself, live: mirror.glb's window drawn with the camera of the plate (mirror.json), so it lands exactly
//     on the baked mirror; the frame and the leaves over it hide it where they should. The shader (mirrorFrag in
//     reality/shaders.js) shows somewhere else in the glass and lights the cracks from mirror-cracks.webp, which move like slow lightning
//   · a slow pulse, a cold glow on the leaves around it, and, when you come close (hover, focus, or on touch screens
//     when it's in the middle of the screen), a brighter glow, ripples and a whisper
// Started by footer.js when the footer comes near. js/reality/boot.js wires the click (portal.enterMirror).
// Without WebGL the baked mirror stays and the button still works. Only when the other side is on (.reality-lab).
import { LANG } from './i18n.js';

const TEXT = {
  en: { label: 'An old mirror in the leaves. Step through to the other side.', whisper: 'The world of design is transforming.', go: 'Step through' },
  fr: { label: 'Un vieux miroir dans les feuilles. Passez de l’autre côté.', whisper: 'Le monde du design se transforme.', go: 'Passez de l’autre côté' },
}[LANG];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const asset = (name) => new URL(`../assets/${name}`, import.meta.url).href;
const PULSE = 4.2;   // seconds per breath

export async function start({ floor, foot, getLayout, setAvoid }) {
  if (!document.documentElement.classList.contains('reality-lab') || foot.querySelector('.mirror-ui')) return null;
  const data = await fetch(asset('mirror.json')).then((r) => r.json());
  const art = floor.querySelector('.floor-art');

  // ---- the parts on the page ------------------------------------------------------------------
  const ui = document.createElement('div');
  ui.className = 'mirror-ui';
  ui.innerHTML = `<button type="button" class="mirror" aria-label="${TEXT.label}"></button>`
    + `<span class="mirror-whisper" aria-hidden="true"><b>${TEXT.whisper}</b><i>${TEXT.go}</i></span>`;
  floor.after(ui);
  const button = ui.querySelector('.mirror');
  const whisper = ui.querySelector('.mirror-whisper');
  const glowEl = document.createElement('div');          // the cracks' light on the leaves (screen-blended)
  glowEl.className = 'mirror-glow';
  art.appendChild(glowEl);

  let box = null;          // the glass in floor pixels: { x, y, w, h, cx, cy }
  let gl = null;           // the live glass, once three.js is in
  let awake = false, glow = 0.35, ripple = 0, dive = 0, visible = false, raf = 0, t0 = performance.now();
  const rippleAt = { x: 0.5, y: 0.5 };

  // ---- where the mirror is: the plate is object-fit: cover, anchored at the bottom centre ---------
  function cover() {
    const L = data.layouts[getLayout()] || data.layouts.desktop;
    const [W, H] = L.plate;
    const cw = floor.clientWidth, ch = floor.clientHeight;
    const s = Math.max(cw / W, ch / H), dw = W * s, dh = H * s;
    return { L, W, H, cw, ch, dw, dh, ox: (dw - cw) / 2, oy: dh - ch };
  }
  function layout() {
    const c = cover();
    if (!c.cw) return;
    const pts = c.L.outline.map(([u, v]) => [u * c.dw - c.ox, v * c.dh - c.oy]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
    box = { x, y, w, h, cx: c.L.center[0] * c.dw - c.ox, cy: c.L.center[1] * c.dh - c.oy };
    Object.assign(button.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
      clipPath: `polygon(${pts.map(([px, py]) => `${(((px - x) / w) * 100).toFixed(2)}% ${(((py - y) / h) * 100).toFixed(2)}%`).join(',')})` });
    ui.style.setProperty('--ring', `${y - 5}px ${c.cw - x - w - 5}px ${c.ch - y - h - 5}px ${x - 5}px`);
    // the whisper: beside the mirror, on the side with more room
    const left = box.cx > c.cw / 2;
    Object.assign(whisper.style, { top: `${box.cy}px`, left: left ? 'auto' : `${x + w + 18}px`, right: left ? `${c.cw - x + 18}px` : 'auto' });
    whisper.classList.toggle('on-left', left);
    Object.assign(glowEl.style, { left: `${box.cx}px`, top: `${box.cy + h * 0.25}px`, width: `${w * 3.4}px`, height: `${h * 1.9}px` });
    setAvoid({ x: x - 4, y: y - 4, w: w + 8, h: h + 8 });
    if (gl) gl.resize(c);
    draw();
  }

  // ---- the live glass -------------------------------------------------------------------------
  async function liveGlass() {
    const [THREE, { GLTFLoader }, { mirrorVert, mirrorFrag }] = await Promise.all([
      import('three'), import('three/addons/loaders/GLTFLoader.js'), import('./reality/shaders.js')]);
    const canvas = document.createElement('canvas');
    canvas.className = 'floor-glass';
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    const [gltf, cracks] = await Promise.all([
      new GLTFLoader().loadAsync(asset('mirror.glb')),
      new THREE.TextureLoader().loadAsync(asset('mirror-cracks.webp')),
    ]);
    cracks.flipY = false;                                  // glTF UVs: v runs top-down
    cracks.colorSpace = THREE.NoColorSpace;
    const scene = new THREE.Scene();
    const uniforms = {
      uTime: { value: 0 }, uGlow: { value: glow }, uRipple: { value: 0 }, uDive: { value: 0 },
      uRippleAt: { value: new THREE.Vector2(0.5, 0.5) }, uCracks: { value: cracks },
    };
    let glass = null;
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (/Occluder/.test(o.name) || /Occluder/.test(o.parent?.name || '')) {
        o.material = new THREE.MeshBasicMaterial({ colorWrite: false });   // the frame and leaves: depth only
        o.renderOrder = 0;
      } else {
        glass = o;
        o.material = new THREE.ShaderMaterial({ vertexShader: mirrorVert, fragmentShader: mirrorFrag, uniforms });
        o.renderOrder = 1;
      }
    });
    scene.add(gltf.scene);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    camera.matrixAutoUpdate = false;
    const ray = new THREE.Raycaster();
    art.insertBefore(canvas, art.querySelector('.floor-leaves'));
    const api = {
      resize(c) {
        camera.matrix.fromArray(c.L.camera);
        camera.updateMatrixWorld(true);
        camera.aspect = c.W / c.H;
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(c.L.hfov) / 2) / camera.aspect));
        camera.setViewOffset(c.dw, c.dh, c.ox, c.oy, c.cw, c.ch);   // the same crop as the plate
        renderer.setSize(c.cw, c.ch, false);
      },
      render(t) {
        uniforms.uTime.value = t; uniforms.uGlow.value = glow; uniforms.uRipple.value = ripple; uniforms.uDive.value = dive;
        uniforms.uRippleAt.value.set(rippleAt.x, rippleAt.y);
        renderer.render(scene, camera);
      },
      uvAt(clientX, clientY) {                             // where on the glass a pointer is
        const r = canvas.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
        const hit = glass && ray.intersectObject(glass)[0];
        return hit?.uv || null;
      },
      canvas,
    };
    return api;
  }

  // ---- the loop: only while it's on screen; reduced motion draws single frames ---------------------
  function step(now) {
    raf = 0;
    const t = reduceMotion ? 6 : (now - t0) / 1000;   // one still moment of the glass with reduced motion
    const breath = reduceMotion ? 0 : 0.5 + 0.5 * Math.sin((t / PULSE) * Math.PI * 2);
    const target = Math.max(dive, awake ? 0.85 + 0.15 * breath : 0.22 + 0.2 * breath);
    glow += (target - glow) * (reduceMotion ? 1 : 0.06);
    ripple += ((awake && !reduceMotion ? 1 : 0) - ripple) * 0.04;
    glowEl.style.opacity = (0.18 + 0.62 * glow).toFixed(3);
    gl?.render(t);
    if (visible && !reduceMotion) raf = requestAnimationFrame(step);
  }
  const draw = () => { if (!raf) step(performance.now()); };
  const loop = () => { if (!raf && visible && !reduceMotion) raf = requestAnimationFrame(step); };

  // ---- waking up --------------------------------------------------------------------------------
  const wake = (on) => { awake = on; ui.classList.toggle('awake', on); draw(); };
  button.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') wake(true); });
  button.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') wake(false); });
  button.addEventListener('focus', () => wake(true));
  button.addEventListener('blur', () => wake(false));
  button.addEventListener('pointermove', (e) => {
    const uv = gl?.uvAt(e.clientX, e.clientY);
    if (uv) { rippleAt.x += (uv.x - rippleAt.x) * 0.3; rippleAt.y += (uv.y - rippleAt.y) * 0.3; }
  }, { passive: true });
  if (coarse) {   // no hover on touch screens: it wakes once it's well in view (the footer ends the page, so never mid-screen)
    new IntersectionObserver(([e]) => wake(e.isIntersecting), { rootMargin: '-12% 0px -8% 0px', threshold: 1 }).observe(button);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { rootMargin: '80px 0px' }).observe(floor);
  new ResizeObserver(() => layout()).observe(floor);
  layout();

  // the glass comes alive once three.js and the model are in (the baked mirror is there until then)
  liveGlass().then((g) => { gl = g; layout(); ui.classList.add('is-live'); }).catch((err) => console.warn('[mirror] live glass unavailable', err));

  // what the portal needs (js/reality/portal.js)
  const mirror = {
    button, art,
    center() { const r = floor.getBoundingClientRect(); return { x: r.left + box.cx, y: r.top + box.cy }; },
    size() { return { w: box.w, h: box.h }; },
    set dive(v) { dive = v; draw(); },
    get dive() { return dive; },
    wake,
    relayout: layout,
  };
  window.__mirror = mirror;
  dispatchEvent(new CustomEvent('mirror:ready', { detail: mirror }));
  return mirror;
}
