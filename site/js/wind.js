// Cursor → wind. Moving the cursor pushes the wind that way; it eases back
// to a light ambient breeze when the cursor rests. Also tracks where the
// cursor is and how fast it moves, for the local gust and falling leaves.
const AMBIENT = 0.22;   // share of full strength when idle
const RESPONSE = 0.045; // how fast the wind follows the cursor (per frame @60fps)
const DECAY = 0.985;    // how fast a push fades

export function createWind(target = window) {
  const state = {
    wind: { x: AMBIENT, y: 0 },   // current, smoothed (-1..1)
    push: { x: 0, y: 0 },         // from recent cursor movement
    pointer: { x: 0, y: 0 },      // -1..1 from screen centre, smoothed
    pointerTarget: { x: 0, y: 0 },
    cursor: { x: -1e4, y: -1e4 }, // CSS px, raw (off-screen until the first move)
    vel: { x: 0, y: 0 },          // CSS px per ms, raw from the last move
    gust: 0,                      // 0..1, smoothed cursor speed (local gust strength)
    gustDir: { x: 1, y: 0 },      // unit direction of travel
  };
  let last = null;
  let speedTarget = 0;

  target.addEventListener('pointermove', (e) => {
    const t = performance.now();
    state.pointerTarget.x = (e.clientX / innerWidth) * 2 - 1;
    state.pointerTarget.y = (e.clientY / innerHeight) * 2 - 1;
    state.cursor.x = e.clientX;
    state.cursor.y = e.clientY;
    if (last) {
      const dt = Math.max(8, t - last.t);
      const vx = (e.clientX - last.x) / dt;   // px per ms
      const vy = (e.clientY - last.y) / dt;
      state.vel.x = vx;
      state.vel.y = vy;
      const sp = Math.hypot(vx, vy);
      if (sp > 0.02) { state.gustDir.x = vx / sp; state.gustDir.y = vy / sp; }
      speedTarget = Math.min(1, sp / 1.5);
      state.push.x += vx * 0.35;
      state.push.y += vy * 0.12;               // mostly sideways, like real wind
      const m = Math.hypot(state.push.x, state.push.y);
      if (m > 1) { state.push.x /= m; state.push.y /= m; }
    }
    last = { x: e.clientX, y: e.clientY, t };
  }, { passive: true });
  target.addEventListener('pointerleave', () => { speedTarget = 0; }, { passive: true });

  // optional: gentle tilt on phones that allow it without a permission prompt
  target.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    state.pointerTarget.x = Math.max(-1, Math.min(1, e.gamma / 30));
    state.pointerTarget.y = Math.max(-1, Math.min(1, (e.beta - 45) / 40));
  }, { passive: true });

  /** A gust from outside the pointer (e.g. the headline): stirs the trees in direction dirX. */
  state.puff = (dirX = 1, strength = 0.8) => {
    state.push.x = Math.max(-1, Math.min(1, state.push.x + dirX * strength));
    state.gustDir.x = Math.sign(dirX) || 1;
    state.gustDir.y = -0.15;
    speedTarget = Math.max(speedTarget, strength);
  };

  state.step = (dtFrames, time) => {
    const k = 1 - Math.pow(1 - RESPONSE, dtFrames);
    state.push.x *= Math.pow(DECAY, dtFrames);
    state.push.y *= Math.pow(DECAY, dtFrames);
    // idle breeze drifts slowly so it never looks frozen
    const ax = AMBIENT * (0.8 + 0.2 * Math.sin(time * 0.13));
    const ay = AMBIENT * 0.15 * Math.sin(time * 0.07);
    state.wind.x += (ax + state.push.x - state.wind.x) * k;
    state.wind.y += (ay + state.push.y - state.wind.y) * k;
    const kp = 1 - Math.pow(1 - 0.05, dtFrames);
    state.pointer.x += (state.pointerTarget.x - state.pointer.x) * kp;
    state.pointer.y += (state.pointerTarget.y - state.pointer.y) * kp;
    // gust rises quickly with speed, then settles over about a second
    speedTarget *= Math.pow(0.9, dtFrames);
    const kg = speedTarget > state.gust ? 0.25 : 0.04;
    state.gust += (speedTarget - state.gust) * (1 - Math.pow(1 - kg, dtFrames));
  };
  return state;
}
