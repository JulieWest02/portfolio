import { VERT, FRAG } from './shaders.js';

// ---- tuning --------------------------------------------------------------
export const WIND_AMOUNT = 3;   // max sway in px (at 2560 px image width). 0 turns wind off.
const FLUTTER = 1.1;            // leaf flutter in px
const PARALLAX = 6;             // cursor depth parallax in px
export const GUST_RADIUS = 150; // local gust around the cursor, in screen px
const GUST_AMOUNT = 5;          // extra sway near a moving cursor, in px
const SMOKE = 0.6;              // chimney smoke opacity (0 = off)
// Sharpness, in canvas pixels per CSS pixel. It starts at BASE, and a device that draws smoothly there goes up to
// SHARP (never past the photo's own pixels). One that struggles first draws half the frames, which hardly shows in
// slow wind; only one that is still far too slow drops to SOFT. It climbs back once things are smooth again.
const BASE = 1.25, SHARP = 2, SOFT = 0.8;
const STEPS = [['soft', true], ['base', true], ['base', false], ['sharp', false]]; // [sharpness, half the frames]
const WINDOW = 45;              // frames to watch before deciding

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

function texture(gl, img) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** Screen (CSS px) -> image uv, matching the shader's cover fit. */
export function screenToImageUv(x, y, vw, vh, iw, ih) {
  const rv = vw / vh, ri = iw / ih;
  const sx = rv > ri ? 1 : rv / ri, sy = rv > ri ? ri / rv : 1;
  return [(x / vw - 0.5) * sx + 0.5, (y / vh - 0.5) * sy + 0.5];
}

// Not every browser owns up through failIfMajorPerformanceCaveat, so also go by the name of what does the drawing.
function drawnByProcessor(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/**
 * iw, ih: the size of the full render. The colour image may be a smaller copy of it; all motion is measured in
 * full-render pixels, so it looks the same with either.
 * Returns null when WebGL is unavailable, or would be drawn by the processor instead of a graphics chip
 * (the caller keeps the static image).
 */
export function createForest(canvas, { color, data, iw, ih, cabin, wind, sampler, onFlash }) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl || drawnByProcessor(gl)) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  for (const n of ['uColor', 'uData', 'uView', 'uImg', 'uTime', 'uWind', 'uFlutter', 'uParallax',
    'uHover', 'uLamp', 'uZoom', 'uCabin', 'uMouse', 'uGust', 'uGustDir', 'uGustRadius', 'uGustAmount',
    'uChimney', 'uChimneyDepth', 'uMetre', 'uSmoke', 'uSmokeWarm', 'uSmokeCool',
    'uStreak', 'uColorNext', 'uBlend', 'uRain', 'uWet', 'uFog', 'uFogCol', 'uClouds', 'uCloudCol', 'uStars', 'uFlash']) {
    U[n] = gl.getUniformLocation(prog, n);
  }
  // unit 0: current lighting, unit 1: data, unit 2: next lighting (crossfades)
  // (the next one stays a single black pixel until the light first changes)
  let texCur = texture(gl, color), texNext = texture(gl, new ImageData(1, 1));
  const bindColors = () => {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texCur);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texNext);
  };
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texture(gl, data));
  bindColors();
  gl.uniform1i(U.uColor, 0);
  gl.uniform1i(U.uData, 1);
  gl.uniform1i(U.uColorNext, 2);
  gl.uniform2f(U.uImg, iw, ih);
  gl.uniform2f(U.uCabin, cabin.cx, cabin.cy);
  const pxScale = iw / 2560 * (ih > iw ? 2560 / 1440 : 1); // keep motion similar on the portrait image

  // chimney smoke: position from scene.json, depth read from the data image
  const ch = cabin.chimney || { x: -10, y: -10 };
  gl.uniform2f(U.uChimney, ch.x, ch.y);
  // the chimney is only a few px wide, so take the depth from the cabin's glass front
  gl.uniform1f(U.uChimneyDepth, sampler ? sampler.depth(cabin.cx, cabin.cy) : 0.55);
  gl.uniform1f(U.uMetre, ((cabin.x1 - cabin.x0) * iw) / 9.5); // cabin incl. eaves is ~9.5 m wide
  gl.uniform1f(U.uGustAmount, GUST_AMOUNT * pxScale);

  // weather values ease toward their targets so changes never pop
  const FX_KEYS = ['rain', 'wet', 'fog', 'clouds', 'stars', 'smoke'];
  const FX_COLS = ['fogCol', 'cloudCol', 'smokeWarm', 'smokeCool'];
  const fx = {
    rain: 0, wet: 0, fog: 0, clouds: 0, stars: 0, smoke: SMOKE,
    fogCol: [0.34, 0.37, 0.48], cloudCol: [0.42, 0.4, 0.5],
    smokeWarm: [0.6, 0.69, 0.86], smokeCool: [0.66, 0.67, 0.74],
  };
  let fxTarget = { ...fx }, thunder = false, nextFlash = 0, flashStart = -10;
  let blend = 0, blendAnim = null;

  let hover = 0, hoverTarget = 0, zoom = 0, zoomAnim = null;
  let lampKeys = null, lampStart = 0; // a short flicker of the cabin lights (see flicker())
  let raf = 0, lastT = 0, lastFrame = 0, coverScale = 1, vw = 0, vh = 0;
  let step = 2, skip = false, seen = -30, spent = 0, good = 0, held = false; // see watch()
  const failed = [0, 0, 0, 0];

  function resize() {
    vw = canvas.clientWidth; vh = canvas.clientHeight;
    coverScale = Math.max(vw / iw, vh / ih); // screen px per image px
    const px = density(STEPS[step][0]);
    canvas.width = Math.round(vw * px);
    canvas.height = Math.round(vh * px);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uView, canvas.width, canvas.height);
    gl.uniform1f(U.uGustRadius, GUST_RADIUS / coverScale);
    gl.uniform1f(U.uStreak, px / density('base')); // raindrops keep their width at any sharpness
  }
  // canvas pixels per CSS pixel at each level
  function density(l) {
    const dpr = devicePixelRatio || 1, base = Math.min(dpr, BASE);
    if (l === 'sharp') return Math.max(base, Math.min(dpr, SHARP, 1 / coverScale));
    return l === 'soft' ? Math.min(dpr, SOFT) : base;
  }
  /** Watches how long the browser really takes between frames and moves one step up or down. */
  function watch(dt) {
    if (held || zoomAnim || blendAnim || dt >= 1000) return;
    seen++;
    if (seen <= 0) return;      // the first moments are always bumpy
    spent += dt;
    if (seen < WINDOW) return;
    const avg = spent / seen;
    seen = spent = 0;
    const go = (to) => {
      const sharper = STEPS[to][0] !== STEPS[step][0];
      step = to; good = 0; seen = -5;
      if (sharper) resize();
    };
    if (avg > (step === 1 ? 40 : 24) && step > 0) {
      failed[step]++;
      go(step - 1);
    } else if (step === 1 && good === 0 && avg > 28 && avg < 38) {
      // half the drawing and no faster: the browser itself is holding the frame rate (a phone saving its battery, say)
      go(2); held = true;
    } else if (avg < 18.5) {
      const next = step + 1;    // smooth: try the next step up, more patiently each time it didn't last
      if (++good >= 2 + 6 * failed[next] && next < STEPS.length && failed[next] < 4 && density('sharp') > (next === 3 ? density('base') * 1.05 : 0)) go(next);
    } else good = 0;
  }
  resize();
  addEventListener('resize', resize);

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (lastFrame) watch(t - lastFrame);
    lastFrame = t;
    if (STEPS[step][1] && (skip = !skip)) return;
    const dtMs = lastT ? Math.min(100, t - lastT) : 16.7;
    lastT = t;
    const dtFrames = dtMs / 16.67, time = t / 1000;

    wind.step(dtFrames, time);
    hover += (hoverTarget - hover) * (1 - Math.pow(0.88, dtFrames));
    if (zoomAnim) {
      zoom = Math.min(1, (t - zoomAnim.start) / zoomAnim.dur);
      if (zoom >= 1) { const done = zoomAnim.done; zoomAnim = null; done(); }
    }
    // ease weather (about 2 s), crossfade lighting, schedule lightning
    const ke = 1 - Math.pow(0.975, dtFrames);
    for (const k of FX_KEYS) fx[k] += (fxTarget[k] - fx[k]) * ke;
    for (const k of FX_COLS) for (let i = 0; i < 3; i++) fx[k][i] += (fxTarget[k][i] - fx[k][i]) * ke;
    if (blendAnim) {
      blend = Math.min(1, (t - blendAnim.start) / blendAnim.dur);
      if (blend >= 1) { [texCur, texNext] = [texNext, texCur]; blend = 0; blendAnim = null; bindColors(); }
    }
    let flash = 0;
    if (thunder) {
      if (time > nextFlash) {
        flashStart = time;
        nextFlash = time + 8 + Math.random() * 17;
        onFlash?.(); // thunder follows in sound.js
      }
      const s = time - flashStart; // a bright strike, then a weaker echo
      flash = (s >= 0 ? Math.exp(-s / 0.07) : 0) + (s >= 0.16 ? 0.6 * Math.exp(-(s - 0.16) / 0.12) : 0);
    }
    gl.uniform1f(U.uBlend, blend);
    gl.uniform1f(U.uRain, fx.rain);
    gl.uniform1f(U.uWet, fx.wet);
    gl.uniform1f(U.uFog, fx.fog);
    gl.uniform3fv(U.uFogCol, fx.fogCol);
    gl.uniform1f(U.uClouds, fx.clouds);
    gl.uniform3fv(U.uCloudCol, fx.cloudCol);
    gl.uniform1f(U.uStars, fx.stars);
    gl.uniform1f(U.uFlash, flash);
    gl.uniform1f(U.uSmoke, fx.smoke);
    gl.uniform3fv(U.uSmokeWarm, fx.smokeWarm);
    gl.uniform3fv(U.uSmokeCool, fx.smokeCool);

    const amt = WIND_AMOUNT * pxScale;
    const [mx, my] = screenToImageUv(wind.cursor.x, wind.cursor.y, vw, vh, iw, ih);
    gl.uniform1f(U.uTime, time % 1000); // keep noise inputs small for low-precision GPUs
    gl.uniform2f(U.uWind, wind.wind.x * amt, wind.wind.y * amt);
    gl.uniform1f(U.uFlutter, WIND_AMOUNT > 0 ? FLUTTER * pxScale : 0);
    gl.uniform2f(U.uParallax, -wind.pointer.x * PARALLAX * pxScale, -wind.pointer.y * PARALLAX * 0.5 * pxScale);
    gl.uniform2f(U.uMouse, mx, my);
    gl.uniform1f(U.uGust, wind.gust);
    gl.uniform2f(U.uGustDir, wind.gustDir.x, wind.gustDir.y);
    gl.uniform1f(U.uHover, hover);
    let lamp = 1;
    if (lampKeys) {
      const s = t - lampStart, k = lampKeys.findIndex(([at]) => at > s);
      if (k < 0) lampKeys = null;
      else if (k > 0) { const [a, va] = lampKeys[k - 1], [b, vb] = lampKeys[k]; lamp = va + (vb - va) * ((s - a) / (b - a)); }
    }
    gl.uniform1f(U.uLamp, lamp);
    gl.uniform1f(U.uZoom, zoom);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function start() { if (!raf) { lastT = lastFrame = 0; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  let active = true; // false while the page is scrolled so far that the forest is hidden
  document.addEventListener('visibilitychange', () => (document.hidden || !active ? stop() : start()));
  start();

  return {
    /** Weather targets from weather.js effects(); instant=true skips easing (first load). */
    setEffects(e, instant = false) {
      // e.smoke is a 0..1 factor on the SMOKE setting (thinner in heavy rain)
      fxTarget = { ...fxTarget, ...e, smoke: SMOKE * (e.smoke ?? 1) };
      fxTarget.fogCol = [...fxTarget.fogCol]; fxTarget.cloudCol = [...fxTarget.cloudCol];
      fxTarget.smokeWarm = [...fxTarget.smokeWarm]; fxTarget.smokeCool = [...fxTarget.smokeCool];
      thunder = !!e.thunder;
      if (thunder && !nextFlash) nextFlash = performance.now() / 1000 + 3;
      if (instant) {
        for (const k of FX_KEYS) fx[k] = fxTarget[k];
        for (const k of FX_COLS) fx[k] = [...fxTarget[k]];
      }
    },
    /** Crossfade to another lighting image (or a sharper copy of the same one). */
    setColor(img, dur = 3000) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texNext);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      blendAnim = { start: performance.now(), dur };
      if (document.hidden || dur <= 0) { [texCur, texNext] = [texNext, texCur]; blendAnim = null; blend = 0; bindColors(); }
    },
    /** Pause drawing when the forest is fully covered (saves battery and GPU). */
    setActive(on) { active = on; if (on && !document.hidden) start(); else if (!on) stop(); },
    setHover(on) { hoverTarget = on ? 1 : 0; },
    /** The cabin lights flicker softly and quickly for about a second, then settle. */
    flicker() {
      const keys = [[0, 1]];
      let at = 0;
      for (let i = 0; i < 6; i++) {
        at += 45 + Math.random() * 70;
        keys.push([at, 0.3 + Math.random() * 0.4]);
        at += 35 + Math.random() * 60;
        keys.push([at, 0.9 + Math.random() * 0.15]);
      }
      keys.push([at + 90, 1.15], [at + 320, 1]);
      lampKeys = keys;
      lampStart = performance.now();
    },
    zoomIn(dur = 1200) {
      return new Promise((done) => { zoomAnim = { start: performance.now(), dur, done }; });
    },
    /** The step it is on now, for ?debug. */
    get quality() { return { step, density: density(STEPS[step][0]), failed: failed.join('') }; },
    destroy() { stop(); removeEventListener('resize', resize); },
  };
}
