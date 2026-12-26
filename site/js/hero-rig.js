// The object in the homepage headline (js/hero.js): full stop -> phone -> </> -> character. Every stroke is the same thing in every state: three cubic segments (10 points) with a
// width at its root, middle and tip. States only move those numbers, so any in-between is a clean shape.
// Strokes are drawn as filled ribbons, so their weight can follow the typeface beside them.
export const KEYS = ['TL', 'BL', 'TR', 'BR', 'I1', 'I2', 'I3', 'I4'];
const rad = Math.PI / 180;
const mix = (a, b, t) => a + (b - a) * t;

const line = (x0, y0, x1, y1) => Array.from({ length: 10 }, (_, i) => [mix(x0, x1, i / 9), mix(y0, y1, i / 9)]);
const chain = (...segs) => segs.reduce((all, [a, c1, c2, b], i) => all.concat(i ? [c1, c2, b] : [a, c1, c2, b]), []);
const straight = (a, b) => [a, [mix(a[0], b[0], 1 / 3), mix(a[1], b[1], 1 / 3)], [mix(a[0], b[0], 2 / 3), mix(a[1], b[1], 2 / 3)], b];
function circle(cx, cy, r) {
  const k = r * 0.5523;
  return [[cx, cy - r], [cx + k, cy - r], [cx + r, cy - k], [cx + r, cy], [cx + r, cy + k], [cx + k, cy + r], [cx, cy + r],
    [cx - k, cy + r], [cx - r, cy + k], [cx - r, cy], [cx - r, cy - k], [cx - k, cy - r], [cx, cy - r]];
}
// a soft rectangle with the same 13 points as the circle
function softRect(cx, cy, w, h, q = 0.94) {
  const x = w / 2, y = h / 2;
  return [[cx, cy - y], [cx + x * q, cy - y], [cx + x, cy - y * q], [cx + x, cy], [cx + x, cy + y * q], [cx + x * q, cy + y], [cx, cy + y],
    [cx - x * q, cy + y], [cx - x, cy + y * q], [cx - x, cy], [cx - x, cy - y * q], [cx - x * q, cy - y], [cx, cy - y]];
}

// a rounded block that narrows towards the top, like the cabin; again the same 13 points
function cabin(cx, top, bottom, wt, wb, q = 1.04) {
  const my = (top + bottom) / 2, wm = (wt + wb) / 4, side = (m) => {
    const T = [cx, top], R = [cx + m * wm, my], B = [cx, bottom], tc = [cx + m * wt / 2, top], bc = [cx + m * wb / 2, bottom];
    const to = (a, c) => [mix(a[0], c[0], q), mix(a[1], c[1], q)];
    return [T, to(T, tc), to(R, tc), R, to(R, bc), to(B, bc), B];
  };
  return [...side(1), ...side(-1).reverse().slice(1)];
}

const place = (pts, f) => pts.flatMap(([u, v]) => [f.cx + (u - 50) * f.s, f.cy + (v - 50) * f.s]);
const W = (f, ...w) => w.map((v) => v * f.s);

export function phone(f) {
  const o = W(f, 4.6, 4.6, 4.6);
  const side = (m) => {
    const x = (u) => (m ? 100 - u : u);
    return [
      chain(straight([50, 8], [x(39), 8]), [[x(39), 8], [x(32), 8], [x(27), 13], [x(27), 20]], straight([x(27), 20], [x(27), 50])),
      chain(straight([x(27), 50], [x(27), 80]), [[x(27), 80], [x(27), 87], [x(32), 92], [x(39), 92]], straight([x(39), 92], [50, 92])),
    ];
  };
  const [TL, BL] = side(false), [TR, BR] = side(true);
  const s = (p, w, a = 1) => ({ p: place(p, f), w, a });
  return {
    s: {
      TL: s(TL, o), BL: s(BL, o), TR: s(TR, o), BR: s(BR, o),
      I1: s(line(38, 32, 57, 32), W(f, 6.4, 6.4, 6.4)),
      I2: s(line(38, 45, 62, 45), W(f, 3.4, 3.4, 3.4), 0.72),
      I3: s(line(38, 55, 54, 55), W(f, 3.4, 3.4, 3.4), 0.72),
      I4: s(line(42, 75, 58, 75), W(f, 11, 11, 11)),
    },
    body: place(softRect(50, 50, 44, 82), f), bodyA: 0.2,
    eyes: [f.cx - 1.6 * f.s, f.cy - 33 * f.s, f.cx + 1.6 * f.s, f.cy - 33 * f.s], er: 1.7 * f.s,
    pivot: [f.cx, f.cy + 42 * f.s],
  };
}

// L, S and R are separate frames, so the brackets can sit either side of a word
export function brackets(L, S, R, weight = 5) {
  const w = (f) => W(f, weight, weight, weight);
  const s = (p, f, a = 1) => ({ p: place(p, f), w: w(f), a });
  const cut = (t) => [mix(61, 39, t), mix(12, 88, t)];
  const piece = (a, b) => line(...cut(a), ...cut(b));
  return {
    s: {
      TL: s(line(65, 20, 35, 50), L), BL: s(line(35, 50, 65, 80), L),
      TR: s(line(35, 20, 65, 50), R), BR: s(line(65, 50, 35, 80), R),
      I1: s(piece(0, 0.36), S), I2: s(piece(0.33, 0.69), S), I3: s(piece(0.66, 1), S), I4: s(piece(0.45, 0.55), S),
    },
    body: place(circle(50, 50, 1), S), bodyA: 0,
    eyes: [S.cx, S.cy, S.cx, S.cy], er: 0,
    pivot: [S.cx, S.cy],
  };
}

// The agent: a small block shaped like the cabin and lit from inside like its window, on two sturdy feet.
// dir 1: the word is to its right; -1: to its left.
// k 0 is the same creature with its feet drawn in. FOOT is where it stands in its own 100-unit box.
export const FOOT = 83;
export function creature(f, dir = 1, k = 1) {
  const m = (u) => 50 - (u - 50) * dir; // drawn for dir -1, mirrored for 1
  const foot = (u, end) => line(m(u), 62, m(u), mix(62.5, end, k));
  const hid = (u, v) => line(m(u), v, m(u) + 0.1, v);
  const s = (pts, ...w) => ({ p: place(pts, f), w: W(f, ...w), a: 1 });
  return {
    s: {
      TL: s(hid(45, 46), 11, 11, 11), TR: s(hid(38, 58), 9, 9, 9), I4: s(hid(55, 46), 11, 11, 11),
      BL: s(foot(36.5, FOOT - 6), 12, 12, 12), BR: s(foot(63.5, FOOT - 6), 12, 12, 12), I3: s(hid(50, 60), 11, 11, 11),
      I1: s(hid(47, 38), 11, 11, 11), I2: s(hid(53, 38), 11, 11, 11),
    },
    body: place(cabin(50, 28, 72, 31, 57), f), bodyA: 1,
    eyes: [f.cx - 8 * f.s, f.cy + 1 * f.s, f.cx + 8 * f.s, f.cy + 1 * f.s], er: 3.6 * f.s,
    pivot: [f.cx, f.cy + (FOOT - 50) * f.s],
  };
}
// its one arm, kept inside until it is needed: from the side of the body to a point in px
export function reach(f, dir, x) {
  const from = f.cx + dir * 16 * f.s, y = f.cy + 12 * f.s;
  return Array.from({ length: 10 }, (_, i) => { const t = i / 9; return [mix(from, x, t), y - Math.sin(t * Math.PI) * 5 * f.s - t * 3 * f.s]; }).flat();
}
// the phone before it has grown: the same drawing, tiny and nearly solid, so it opens cleanly
export function bud(f, k = 0.2) {
  const p = phone({ ...f, s: f.s * k });
  for (const key of KEYS) { p.s[key].w = W(f, 7, 7, 7); p.s[key].a = 1; }
  return { ...p, bodyA: 1, er: 0 };
}

export function dot(f, r = 6) {
  const s = {};
  for (const key of KEYS) s[key] = { p: place(line(50, 50, 50.01, 50), f), w: W(f, r, r, r), a: 1 };
  return { s, body: place(circle(50, 50, r), f), bodyA: 1, eyes: [f.cx, f.cy, f.cx, f.cy], er: 0, pivot: [f.cx, f.cy + r * f.s] };
}

export function live(pose, color) {
  const s = {};
  for (const k of KEYS) s[k] = { p: [...pose.s[k].p], w: [...pose.s[k].w], a: pose.s[k].a, lift: 0 };
  return {
    s, body: [...pose.body], bodyA: pose.bodyA, eyes: [...pose.eyes], er: pose.er, open: 1, ex: 0, ey: 0, gx: 0, gy: 0,
    pivot: [...pose.pivot], sx: 1, sy: 1, rot: 0, yaw: 0, dx: 0, dy: 0, press: 0, glow: 0, gr: 1, color: [...color], eye: [...color],
  };
}

// ---- drawing ---------------------------------------------------------------------------------------
const n1 = (v) => Math.round(v * 100) / 100;
export function ribbon(pts, width) {
  const n = pts.length, left = [], right = [];
  let a0 = 0, a1 = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)];
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
    if (!i) a0 = ang; if (i === n - 1) a1 = ang;
    const h = width(i / (n - 1), ang) / 2, nx = -Math.sin(ang) * h, ny = Math.cos(ang) * h;
    left.push([pts[i][0] + nx, pts[i][1] + ny]); right.push([pts[i][0] - nx, pts[i][1] - ny]);
  }
  const r0 = n1(width(0, a0) / 2), r1 = n1(width(1, a1) / 2);
  const P = (p) => `${n1(p[0])} ${n1(p[1])}`;
  return `M${left.map(P).join('L')}A${r1} ${r1} 0 0 0 ${P(right[n - 1])}L${right.reverse().slice(1).map(P).join('L')}A${r0} ${r0} 0 0 0 ${P(left[0])}Z`;
}
function sample(p, per = 7) {
  const out = [];
  for (let s = 0; s < 3; s++) {
    const o = s * 6;
    for (let i = s ? 1 : 0; i <= per; i++) {
      const t = i / per, m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
      out.push([a * p[o] + b * p[o + 2] + c * p[o + 4] + d * p[o + 6], a * p[o + 1] + b * p[o + 3] + c * p[o + 5] + d * p[o + 7]]);
    }
  }
  return out;
}

export function createRigView(svg, id = 'kh-glow') {
  const NS = 'http://www.w3.org/2000/svg';
  const add = (tag) => svg.appendChild(document.createElementNS(NS, tag));
  const body = add('path'), strokes = Object.fromEntries(KEYS.map((k) => [k, add('path')])), eyes = [add('ellipse'), add('ellipse')];
  const grad = document.createElementNS(NS, 'radialGradient');
  grad.id = id; grad.setAttribute('gradientUnits', 'userSpaceOnUse');
  const stops = [0, 1].map((o) => { const e = grad.appendChild(document.createElementNS(NS, 'stop')); e.setAttribute('offset', o); return e; });
  svg.prepend(grad);
  return {
    show(on) { svg.style.display = on ? '' : 'none'; },
    draw(R, time) {
      const [px, py] = R.pivot, cr = Math.cos(R.rot * rad), sr = Math.sin(R.rot * rad), cy = Math.cos(R.yaw * rad), sy = Math.sin(R.yaw * rad);
      const tf = ([x, y]) => {
        let u = (x - px) * R.sx, v = (y - py) * R.sy;
        if (R.yaw) { const d = 1 / (1 + (u * sy) / 260); v = (v + 0) * d; u = u * cy * d; }
        return [px + R.dx + u * cr - v * sr, py + R.dy + u * sr + v * cr];
      };
      let col = `rgb(${R.color.map(Math.round)})`;
      if (R.glow > 0.01) { // an ember is brighter at its heart
        const n = R.body.length / 2; let gx = 0, gy = 0;
        for (let i = 0; i < n - 1; i++) { gx += R.body[i * 2] / (n - 1); gy += R.body[i * 2 + 1] / (n - 1); }
        const c = tf([gx, gy]), hot = [255, 209, 138], low = [236, 116, 54];
        grad.setAttribute('cx', n1(c[0] - R.gr * 0.12)); grad.setAttribute('cy', n1(c[1] - R.gr * 0.16)); grad.setAttribute('r', n1(R.gr));
        [hot, low].forEach((t, i) => stops[i].setAttribute('stop-color', `rgb(${R.color.map((v, j) => Math.round(mix(v, t[j], R.glow)))})`));
        col = `url(#${id})`;
      }
      const bp = []; for (let i = 0; i < R.body.length; i += 2) bp.push(tf([R.body[i], R.body[i + 1]]));
      const P = (p) => `${n1(p[0])} ${n1(p[1])}`;
      body.setAttribute('d', `M${P(bp[0])}${[0, 1, 2, 3].map((i) => `C${P(bp[i * 3 + 1])} ${P(bp[i * 3 + 2])} ${P(bp[i * 3 + 3])}`).join('')}Z`);
      body.setAttribute('fill', col); body.setAttribute('fill-opacity', n1(R.bodyA));
      KEYS.forEach((k, j) => {
        const st = R.s[k];
        let pts = sample(st.p);
        if (k === 'I4' && R.press) pts = pts.map(([x, y]) => [x, y + R.press]);
        if (st.lift) pts = pts.map(([x, y]) => [x, y - st.lift]);
        const [w0, w1, w2] = st.w;
        strokes[k].setAttribute('d', ribbon(pts.map(tf), (t) => (1 - t) * (1 - t) * w0 + 2 * t * (1 - t) * w1 + t * t * w2));
        strokes[k].setAttribute('fill', col); strokes[k].setAttribute('fill-opacity', n1(st.a));
      });
      eyes.forEach((e, i) => {
        const [x, y] = tf([R.eyes[i * 2] + R.ex + R.gx, R.eyes[i * 2 + 1] + R.ey + R.gy]);
        e.setAttribute('cx', n1(x)); e.setAttribute('cy', n1(y));
        e.setAttribute('rx', n1(Math.max(0, R.er))); e.setAttribute('ry', n1(Math.max(0, R.er * 1.14 * Math.max(0.1, R.open))));
        e.setAttribute('fill', `rgb(${R.eye.map(Math.round)})`);
      });
    },
  };
}
