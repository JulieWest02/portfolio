// Falling leaves on a 2D canvas overlay. Leaves shake loose where the cursor
// moves over foliage (sway mask), plus an occasional one on its own.
import { screenToImageUv } from './wind.js';

export const MAX_LEAVES = 70;
export const MAX_FLAKES = 140;    // snowflakes on screen at full snowfall
export const SPAWN_RATE = 0.55;   // chance per pointer move over foliage (scaled by speed)
const AMBIENT_EVERY = [2.5, 5.5]; // seconds between leaves that fall on their own
const MAX_DPR = 1.5;

/** A small copy of a picture's pixels, for quick lookups. Works on the page and in a worker. */
export function grab(img, w = 400) {
  const h = Math.round(w * (img.naturalHeight || img.height) / (img.naturalWidth || img.width));
  const c = globalThis.document ? document.createElement('canvas') : new OffscreenCanvas(w, h);
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  return { w, h, px: ctx.getImageData(0, 0, w, h).data };
}
/** Lookups in the small copies of the colour and data pictures (uv 0..1, top-left). */
export function createSampler(col, dat) {
  const at = (s, u, v) => {
    const x = Math.min(s.w - 1, Math.max(0, Math.round(u * (s.w - 1))));
    const y = Math.min(s.h - 1, Math.max(0, Math.round(v * (s.h - 1))));
    return ((y * s.w) + x) * 4;
  };
  return {
    sway: (u, v) => dat.px[at(dat, u, v)] / 255,
    depth: (u, v) => dat.px[at(dat, u, v) + 1] / 255,
    color: (u, v) => { const i = at(col, u, v); return [col.px[i], col.px[i + 1], col.px[i + 2]]; },
  };
}

/** Mixed leaf sizes: mostly medium, some small and far away, the odd big one close to you. */
function sizeScale() {
  const pick = Math.random();
  if (pick < 0.12) return 1.5 + Math.random() * 0.5;   // big, close
  if (pick < 0.45) return 0.5 + Math.random() * 0.25;  // small, far
  return 0.8 + Math.random() * 0.4;                    // medium
}

/** ownWind: nothing else moves this wind along (the forest does it when it's drawn on the page). */
export function createLeaves(canvas, { wind, sampler, iw, ih, ownWind }) {
  const ctx = canvas.getContext('2d');
  const leaves = [];
  const flakes = [];
  let snow = 0; // 0..1, set from the live weather
  let dpr = 1, vw = 0, vh = 0, raf = 0, lastT = 0, nextAmbient = 3, drewLast = false, timer = 0, active = true;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, MAX_DPR);
    vw = canvas.clientWidth; vh = canvas.clientHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
  }
  resize();
  addEventListener('resize', resize);

  const toUv = (x, y) => screenToImageUv(x, y, vw, vh, iw, ih);
  function toScreen(u, v) {
    const rv = vw / vh, ri = iw / ih;
    const sx = rv > ri ? 1 : rv / ri, sy = rv > ri ? ri / rv : 1;
    return [((u - 0.5) / sx + 0.5) * vw, ((v - 0.5) / sy + 0.5) * vh];
  }

  function spawn(x, y, u, v, push = 0) {
    if (snow > 0) return; // bare winter trees while it snows: no leaves to shake loose
    if (leaves.length >= MAX_LEAVES) return;
    const depth = sampler.depth(u, v);
    let [r, g, b] = sampler.color(u, v);
    // sampled pixels are shaded canopy; a falling leaf catches more light, so
    // lean it toward the cabin's soft blue light so it stands out from the leaves behind it
    const mixGold = 0.62, gold = [168, 204, 246];
    r = r * (1 - mixGold) + gold[0] * mixGold;
    g = g * (1 - mixGold) + gold[1] * mixGold;
    b = b * (1 - mixGold) + gold[2] * mixGold;
    const lift = 1.1;
    const scale = sizeScale();
    const size = (17 - 9 * Math.min(1, depth / 0.9)) * scale;
    leaves.push({
      x, y,
      vx: wind.vel.x * 120 * push + (Math.random() - 0.5) * 20,
      vy: -8 - Math.random() * 18,
      size,
      width: 0.82 + Math.random() * 0.34,             // some leaves rounder, some slimmer
      alpha: Math.min(1, 0.62 + scale * 0.32),        // small, far leaves are a little hazier
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 3,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: 2 + Math.random() * 3,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 1.2 + Math.random() * 1.4,
      color: [Math.min(255, r * lift + 12), Math.min(255, g * lift + 6), Math.min(255, b * lift)],
      age: 0,
      life: 3.5 + Math.random() * 2.5,
    });
    start();
  }

  addEventListener('pointermove', (e) => {
    const [u, v] = toUv(e.clientX, e.clientY);
    if (u < 0 || u > 1 || v < 0 || v > 1 || sampler.sway(u, v) < 0.5) return;
    const speed = Math.hypot(wind.vel.x, wind.vel.y); // px per ms
    const p = SPAWN_RATE * Math.min(1.6, speed);
    if (Math.random() < p) spawn(e.clientX + (Math.random() - 0.5) * 30, e.clientY + (Math.random() - 0.5) * 20, u, v, 1);
    if (Math.random() < p * 0.4) spawn(e.clientX + (Math.random() - 0.5) * 50, e.clientY, u, v, 1);
  }, { passive: true });

  function ambientLeaf() {
    for (let i = 0; i < 25; i++) {
      const u = Math.random(), v = 0.05 + Math.random() * 0.6;
      if (sampler.sway(u, v) > 0.6) {
        const [x, y] = toScreen(u, v);
        if (x > 0 && x < vw && y > 0 && y < vh) { spawn(x, y, u, v, 0); return; }
      }
    }
  }

  function draw(l, alpha) {
    const s = l.size;
    const flip = Math.cos(l.flip);
    const shade = flip < 0 ? 0.72 : 1; // underside is a little darker
    const [r, g, b] = l.color;
    ctx.save();
    ctx.translate(l.x * dpr, l.y * dpr);
    ctx.rotate(l.rot);
    ctx.scale(dpr * Math.max(0.12, Math.abs(flip)) * l.width, dpr);
    alpha *= l.alpha;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgb(${r * shade | 0},${g * shade | 0},${b * shade | 0})`;
    ctx.beginPath();                    // rounded aspen leaf with a small tip
    ctx.moveTo(0, -s * 0.62);
    ctx.bezierCurveTo(s * 0.58, -s * 0.5, s * 0.55, s * 0.32, 0, s * 0.5);
    ctx.bezierCurveTo(-s * 0.55, s * 0.32, -s * 0.58, -s * 0.5, 0, -s * 0.62);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.5;      // stem
    ctx.strokeStyle = `rgb(${r * 0.5 | 0},${g * 0.45 | 0},${b * 0.4 | 0})`;
    ctx.lineWidth = Math.max(0.6, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.5);
    ctx.lineTo(0, s * 0.75);
    ctx.stroke();
    ctx.restore();
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 1 / 60;
    lastT = t;
    if (ownWind) wind.step(dt * 60, t / 1000);
    nextAmbient -= dt;
    if (nextAmbient <= 0) {
      ambientLeaf();
      nextAmbient = AMBIENT_EVERY[0] + Math.random() * (AMBIENT_EVERY[1] - AMBIENT_EVERY[0]);
    }
    // snow: keep a steady population of flakes while it snows
    const want = Math.round(MAX_FLAKES * snow);
    let spawnBudget = want > flakes.length ? Math.ceil((want - flakes.length) * dt * 2) : 0;
    while (spawnBudget-- > 0) {
      const near = Math.random();
      flakes.push({
        x: Math.random() * (vw + 200) - 100, y: -10 - Math.random() * vh * 0.3,
        r: 0.8 + near * near * 2.6,              // a few big, close flakes; most small and far
        vy: 22 + near * 38, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 1.2,
        a: 0.45 + near * 0.5,
      });
    }
    if (!leaves.length && !flakes.length) {
      if (drewLast) { ctx.clearRect(0, 0, canvas.width, canvas.height); drewLast = false; }
      if (want > 0) return;
      // nothing in the air: rest until the next leaf is due
      stop();
      timer = setTimeout(() => { nextAmbient = 0; start(); }, nextAmbient * 1000);
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const breeze = wind.wind.x * 70;
    if (flakes.length) {
      ctx.fillStyle = 'rgb(238,243,255)';
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.x += (breeze * (0.4 + f.r * 0.15) + Math.sin(t / 1000 * f.sp + f.ph) * 14) * dt;
        f.y += f.vy * dt;
        if (f.y > vh + 10 || (snow === 0 && Math.random() < dt * 0.5)) { flakes.splice(i, 1); continue; }
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x * dpr, f.y * dpr, f.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    for (let i = leaves.length - 1; i >= 0; i--) {
      const l = leaves[i];
      l.age += dt;
      const fallSpeed = 28 + l.size * 2.2; // bigger (closer) leaves fall faster, like parallax
      l.vy += (fallSpeed - l.vy) * Math.min(1, dt * 1.6);
      l.vx += (breeze - l.vx) * Math.min(1, dt * 0.9);
      l.x += (l.vx + Math.sin(l.age * l.swaySpeed + l.sway) * 22) * dt;
      l.y += l.vy * dt * (0.75 + 0.25 * Math.abs(Math.cos(l.flip))); // edge-on leaves drop faster
      l.rot += l.spin * dt;
      l.flip += l.flipSpeed * dt;
      const fadeIn = Math.min(1, l.age / 0.25);
      const fadeOut = 1 - Math.max(0, Math.min(1, (l.age - (l.life - 0.9)) / 0.9));
      if (l.age > l.life || l.y > vh + 30) { leaves.splice(i, 1); continue; }
      draw(l, fadeIn * fadeOut);
    }
    drewLast = true;
  }

  function start() {
    if (raf || !active || document.hidden) return;
    clearTimeout(timer);
    lastT = 0; raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); clearTimeout(timer); raf = 0; }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
  return {
    stop,
    count: () => leaves.length,
    /** Shake n leaves loose from a screen rectangle (e.g. a word the wind just blew through). */
    burst(rect, n = 3) {
      for (let i = 0; i < n; i++) {
        const x = rect.left + Math.random() * rect.width;
        const y = rect.top + Math.random() * rect.height * 0.6;
        const [u, v] = toUv(x, y);
        spawn(x, y, Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)), 0);
        const l = leaves[leaves.length - 1];
        if (l) { l.vx = 25 + Math.random() * 45; l.vy = -20 - Math.random() * 25; l.size = 11 * sizeScale(); }
      }
    },
    setSnow(amount) { snow = Math.max(0, Math.min(1, amount || 0)); if (snow) start(); },
    /** Pause while the forest is scrolled out of view. */
    setActive(on) { if (on === active) return; active = on; if (on) start(); else stop(); },
  };
}
