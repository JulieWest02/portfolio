// The footer: every page ends on the floor of the aspen woods, covered in fallen leaves that the cursor
// (or a finger) blows gently aside. While the live weather says it's snowing, the floor is snowy, fewer
// leaves lie on top and a little snow falls.
//
// Images (rendered in Blender by forest_floor.py) load only when the footer comes near:
//   floor-{desktop|mobile}[-snow].webp   the ground plate, fading to dark at the top
//   floor-leaves[-snow].webp             a strip of single leaves seen from above (transparent)
// Without the leaf strip it draws simple leaf shapes instead. Decoration only: aria-hidden throughout.
// The floor also holds the old mirror (mirror.py renders it in; js/mirror.js makes it the way to the other side):
// the loose leaves keep off its glass.

import { getWeather, effects, initialPlace } from './weather.js';

const foot = document.querySelector('.site-foot');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const asset = (name) => new URL(`../assets/${name}`, import.meta.url).href;
const SPRITES = 8;            // leaves in the strip, left to right
const MAX_DPR = 2;
const GROUND_TOP = 0.42;      // the ground starts this far down the band (above it: trunks fading to dark)
const COLORS = [[214, 150, 38], [196, 118, 30], [168, 88, 26], [226, 176, 60], [140, 70, 24], [205, 140, 45]];

if (foot && !foot.querySelector('.floor')) {
  const floor = document.createElement('div');
  floor.className = 'floor';
  floor.setAttribute('aria-hidden', 'true');
  floor.innerHTML = '<div class="floor-art"><img class="floor-plate" alt="" width="2560" height="720" decoding="async"><canvas class="floor-leaves"></canvas></div>';
  foot.prepend(floor);
  foot.classList.add('has-floor');

  const plate = floor.querySelector('.floor-plate');
  const canvas = floor.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, snow = 0, sprite = null, leaves = [], flakes = [], raf = 0, last = 0, visible = false, started = false;
  let avoid = null, plateLay = null, mirror = null;   // avoid: the mirror's glass, in floor pixels
  const layout = () => (innerWidth < innerHeight ? 'mobile' : 'desktop');

  // ---- leaves -------------------------------------------------------------------------------------
  const onGlass = (x, y) => avoid && x > avoid.x && x < avoid.x + avoid.w && y > avoid.y && y < avoid.y + avoid.h;
  function scatter() {
    const n = Math.round((snow > 0 ? 0.28 : 1) * (W < 700 ? 46 : 90) * Math.min(1.4, W / 1280 + 0.4));
    leaves = Array.from({ length: n }, () => {
      let x, y;
      do { x = Math.random() * W; y = H * (GROUND_TOP + 0.06 + Math.random() * (0.94 - GROUND_TOP)); } while (onGlass(x, y));
      return {
        x, y, z: 0, vx: 0, vy: 0, vz: 0,
        r: Math.random() * Math.PI * 2, vr: 0, flip: Math.random() * Math.PI * 2, vf: 0,
        k: Math.floor(Math.random() * SPRITES), c: COLORS[Math.floor(Math.random() * COLORS.length)],
      };
    }).sort((a, b) => a.y - b.y);
  }
  // nearer the bottom = nearer to you = bigger
  const depthScale = (y) => 0.45 + 0.75 * Math.max(0, (y / H - GROUND_TOP) / (1 - GROUND_TOP));

  function drawLeaf(l) {
    const s = depthScale(l.y) * (W < 700 ? 26 : 34) * (1 + l.z / 300);
    ctx.save();
    if (l.z > 0.5) { // a soft shadow left on the ground while it's in the air
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.35, 0.12 + l.z / 400)})`;
      ctx.beginPath(); ctx.ellipse(l.x, l.y, s * 0.42, s * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.translate(l.x, l.y - l.z);
    ctx.rotate(l.r);
    ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(l.flip))); // lying flat, tumbling when it flies
    if (sprite) {
      const cw = sprite.naturalWidth / SPRITES, ch = sprite.naturalHeight;
      ctx.drawImage(sprite, l.k * cw, 0, cw, ch, -s / 2, -s / 2 * ch / cw, s, s * ch / cw);
    } else { // fallback: a rounded aspen leaf with a pointed tip and a midrib
      const [r, g, b] = l.c;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.bezierCurveTo(s * 0.5, -s * 0.35, s * 0.45, s * 0.35, 0, s * 0.42);
      ctx.bezierCurveTo(-s * 0.45, s * 0.35, -s * 0.5, -s * 0.35, 0, -s * 0.5);
      ctx.fill();
      ctx.strokeStyle = `rgba(${r * 0.6 | 0}, ${g * 0.55 | 0}, ${b * 0.5 | 0}, .8)`;
      ctx.lineWidth = Math.max(0.6, s * 0.04);
      ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.lineTo(0, s * 0.5); ctx.stroke();
    }
    ctx.restore();
  }

  // ---- snow falling into the footer -----------------------------------------------------------------
  function stepFlakes(dt) {
    const want = reduceMotion ? 0 : Math.round(snow * (W < 700 ? 40 : 90));
    while (flakes.length < want) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.8, v: 18 + Math.random() * 30, ph: Math.random() * 6 });
    if (flakes.length > want) flakes.length = want;
    ctx.fillStyle = 'rgba(255, 255, 255, .8)';
    for (const f of flakes) {
      f.y += f.v * dt; f.ph += dt; f.x += Math.sin(f.ph) * 8 * dt;
      if (f.y > H) { f.y = -4; f.x = Math.random() * W; }
      ctx.globalAlpha = Math.min(1, f.y / (H * 0.3)) * 0.85;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- the loop: runs while something moves or snow falls, and only while the footer is on screen --
  function frame(t) {
    raf = 0;
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    let moving = false;
    for (const l of leaves) {
      if (l.z > 0 || l.vz > 0) { l.vz -= 520 * dt; l.z = Math.max(0, l.z + l.vz * dt); if (l.z === 0) l.vz = 0; }
      const fr = Math.exp(-(l.z > 0 ? 1.6 : 7) * dt); // air barely slows it, the ground does
      l.vx *= fr; l.vy *= fr; l.vr *= Math.exp(-4 * dt);
      l.x += l.vx * dt; l.y += l.vy * dt; l.r += l.vr * dt;
      if (l.z > 0) l.flip += 9 * dt; else { const target = Math.round(l.flip / Math.PI) * Math.PI; l.flip += (target - l.flip) * Math.min(1, 10 * dt); }
      const top = H * (GROUND_TOP + 0.04);
      if (l.x < -10) { l.x = -10; l.vx = Math.abs(l.vx) * 0.3; }
      if (l.x > W + 10) { l.x = W + 10; l.vx = -Math.abs(l.vx) * 0.3; }
      if (l.y < top) { l.y = top; l.vy = Math.abs(l.vy) * 0.3; }
      if (l.y > H - 4) { l.y = H - 4; l.vy = -Math.abs(l.vy) * 0.3; }
      if (l.z < 6 && onGlass(l.x, l.y)) {   // they slide off the mirror's glass to its nearest edge
        const a = avoid, ex = [l.x - a.x, a.x + a.w - l.x, l.y - a.y, a.y + a.h - l.y], k = ex.indexOf(Math.min(...ex));
        if (k === 0) { l.x = a.x; l.vx = -Math.abs(l.vx) * 0.4; } else if (k === 1) { l.x = a.x + a.w; l.vx = Math.abs(l.vx) * 0.4; }
        else if (k === 2) { l.y = a.y; l.vy = -Math.abs(l.vy) * 0.4; } else { l.y = a.y + a.h; l.vy = Math.abs(l.vy) * 0.4; }
      }
      if (Math.abs(l.vx) + Math.abs(l.vy) + Math.abs(l.vz) + Math.abs(l.vr) > 2 || l.z > 0) moving = true;
    }
    if (moving) leaves.sort((a, b) => a.y - b.y);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const l of leaves) drawLeaf(l);
    if (snow > 0 && !reduceMotion) { stepFlakes(dt); moving = true; }
    if (moving && visible) raf = requestAnimationFrame(frame); else last = 0;
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  const redraw = () => { if (raf) return; last = 0; frame(performance.now()); };

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const oldW = W, oldH = H;
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (!leaves.length || !oldW) scatter();
    else for (const l of leaves) { l.x *= W / oldW; l.y *= H / oldH; }
    if (plateLay && plateLay !== layout()) loadImages();   // turned the phone: the other plate (and mirror outline)
    redraw();
  }

  // ---- the cursor (or a finger) blowing across the floor ----------------------------------------
  let px = null, py = 0, pt = 0;
  floor.addEventListener('pointermove', (e) => {
    if (reduceMotion || !leaves.length) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top, now = e.timeStamp;
    if (px !== null && now - pt < 120) {
      const dt = Math.max(8, now - pt);
      const mvx = (x - px) / dt, mvy = (y - py) / dt;            // px per ms
      const speed = Math.min(1.6, Math.hypot(mvx, mvy));
      if (speed > 0.05) {
        const R = W < 700 ? 80 : 110;
        for (const l of leaves) {
          const dx = l.x - x, dy = l.y - l.z - y, d = Math.hypot(dx, dy), rr = R * depthScale(l.y);
          if (d > rr) continue;
          const f = (1 - d / rr) ** 2 * speed;
          const ax = (dx / (d || 1)) * 0.5 + (mvx / (speed || 1)) * 0.5, ay = (dy / (d || 1)) * 0.5 + (mvy / (speed || 1)) * 0.5;
          l.vx += ax * f * 120; l.vy += ay * f * 45;              // flatter push: the ground recedes
          l.vz += f * (40 + Math.random() * 40);                   // a little hop
          l.vr += (Math.random() - 0.5) * f * 10;
        }
        kick();
      }
    }
    px = x; py = y; pt = now;
  }, { passive: true });
  floor.addEventListener('pointerleave', () => { px = null; });

  // ---- images and weather -----------------------------------------------------------------------
  function loadImages() {
    const s = snow > 0 ? '-snow' : '';
    const lay = layout();
    const want = asset(`floor-${lay}${s}.webp`);
    if (plate.dataset.src !== want) {
      plate.dataset.src = want;
      plateLay = lay;
      plate.onerror = () => { if (s) plate.src = asset(`floor-${lay}.webp`); else floor.classList.add('no-plate'); };
      plate.onload = () => { floor.classList.add('plate-in'); mirror?.relayout(); };
      [plate.width, plate.height] = lay === 'mobile' ? [1290, 960] : [2560, 720];
      plate.src = want;
    }
    const img = new Image();
    img.onload = () => { sprite = img; redraw(); };
    img.onerror = () => { if (s) { img.onerror = null; img.src = asset('floor-leaves.webp'); } };
    img.src = asset(`floor-leaves${s}.webp`);
  }
  function setSnow(v) {
    v = v > 0 ? Math.max(0.35, v) : 0;
    if ((v > 0) === (snow > 0)) { snow = v; return; }
    snow = v; flakes = [];
    floor.classList.toggle('is-snow', v > 0);
    if (started) { scatter(); loadImages(); redraw(); kick(); }
  }
  addEventListener('weatherchange', (e) => setSnow(e.detail?.snow || 0)); // the homepage announces its weather
  if (!document.getElementById('forest-img')) {                            // other pages ask for it themselves
    getWeather(initialPlace()).then((w) => setSnow(effects(w).snow)).catch(() => {});
  }

  new IntersectionObserver((entries) => {
    for (const e of entries) {
      visible = e.isIntersecting;
      if (visible && !started) {
        started = true; loadImages(); resize();
        import('./mirror.js').then((m) => m.start({
          floor, foot, getLayout: () => plateLay || layout(),
          setAvoid: (r) => {
            const had = avoid; avoid = r;
            if (!had && leaves.length) leaves = leaves.filter((l) => !onGlass(l.x, l.y));
            redraw();
          },
        })).then((m) => { mirror = m; }).catch((err) => console.warn('[footer] no mirror', err));
      }
      if (visible) kick();
    }
  }, { rootMargin: '150% 0px' }).observe(floor);
  new ResizeObserver(() => { if (started) resize(); }).observe(canvas);

  // the cabin behind the page fades out as the floor rises into view: gone by the time the floor's top is about 60%
  // down the screen (the lowest it sits once you reach the end of the page), so the floor never meets a ghost of the
  // house. --foot goes only on the fixed backdrops (css/style.css), not on <html>, so the page isn't restyled each frame.
  const backs = [...document.querySelectorAll('.scene, .room, .case-backdrop')];
  if (backs.length) {
    let queued = false, last = -1;
    const fade = () => {
      queued = false;
      const vh = innerHeight, top = floor.getBoundingClientRect().top;
      const f = Math.round(Math.min(1, Math.max(0, (vh - top) / (vh * 0.38))) * 1000) / 1000;
      if (f === last) return;
      last = f;
      for (const b of backs) b.style.setProperty('--foot', f);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(fade); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    queue();
  }
}
