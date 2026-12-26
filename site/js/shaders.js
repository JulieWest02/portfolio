// GLSL ES 1.0 so it runs on WebGL1 and WebGL2 alike.
export const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;            // top-left origin, matching the image + scene.json
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

export const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uData;        // R sway, G depth (sqrt), B cabin mask
uniform vec2  uView;            // canvas size (px)
uniform vec2  uImg;             // image size (px)
uniform float uTime;
uniform vec2  uWind;            // wind vector in image pixels
uniform float uFlutter;         // leaf flutter amplitude in image pixels
uniform vec2  uParallax;        // -1..1 cursor offset * strength in image pixels
uniform float uHover;           // 0..1 cabin hover
uniform float uLamp;            // cabin lights: 1 = normal, dips below 1 when they flicker
uniform float uZoom;            // 0..1 walk-into-cabin transition
uniform vec2  uCabin;           // cabin centre, image uv
uniform vec2  uMouse;           // cursor, image uv
uniform float uGust;            // 0..1 local gust strength (cursor speed)
uniform vec2  uGustDir;         // direction of cursor travel
uniform float uGustRadius;      // gust radius in image px
uniform float uGustAmount;      // max local sway in image px
uniform vec2  uChimney;         // chimney top, image uv
uniform float uChimneyDepth;    // data depth at the chimney (for occlusion)
uniform float uMetre;           // roughly 1 m at the cabin, in image px
uniform float uSmoke;           // smoke opacity, 0 = off
uniform vec3  uSmokeWarm;       // smoke colour near the chimney (lit by the cabin)
uniform vec3  uSmokeCool;       // smoke colour higher up
// lighting crossfade + live Bordeaux weather
uniform sampler2D uColorNext;   // next lighting preset (crossfade target)
uniform float uBlend;           // 0 = uColor, 1 = uColorNext
uniform float uStreak;          // width of a raindrop: 1 at the usual sharpness
uniform float uRain;            // 0..1
uniform float uWet;             // 0..1 wet grading
uniform float uFog;             // 0..1
uniform vec3  uFogCol;
uniform float uClouds;          // 0..1 cloud cover in the sky gaps
uniform vec3  uCloudCol;
uniform float uStars;           // 0..1
uniform float uFlash;           // lightning, 0..~1.5
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.07 + 5.3) + 0.15 * vnoise(p * 4.13 + 11.7);
}

// Soft chimney smoke: a widening, wind-bent plume of drifting noise.
vec4 smoke(vec2 uv, float depth) {
  vec2 q = (uv - uChimney) * uImg / uMetre;          // metres from the chimney top, y down
  float h = -q.y;                                     // height above the chimney
  if (h < -0.3 || h > 16.0 || uSmoke <= 0.0) return vec4(0.0);
  // its own slow breeze only; the cursor-driven wind doesn't touch the smoke
  float drift = 0.14 + 0.06 * sin(uTime * 0.13) + 0.03 * sin(uTime * 0.31 + 1.7);
  float lean = drift * pow(max(h, 0.0), 1.3);
  float w = 0.45 + 0.3 * h;
  float d = (q.x - lean) / w;
  float profile = exp(-d * d * 1.6);
  vec2 np = vec2((q.x - lean) * 0.55, h * 0.42 - uTime * 0.38);
  float n = fbm(np + vec2(0.0, uTime * 0.05));
  float density = smoothstep(0.2, 0.68, n) * profile;
  density *= smoothstep(-0.3, 0.8, h) * (1.0 - smoothstep(5.0, 15.0, h));
  density *= step(uChimneyDepth - 0.012, depth);      // nearer trees hide the smoke
  // warm where the cabin light catches it, cooler higher up (colours set per lighting preset)
  vec3 c = mix(uSmokeWarm, uSmokeCool, smoothstep(0.0, 4.0, h));
  return vec4(c, min(1.0, density * 1.8) * uSmoke);
}

// One layer of rain streaks in screen pixels. spacing/len in px, speed in px/s.
float rainLayer(vec2 p, float spacing, float len, float speed, float seed, float amount) {
  float col = floor(p.x / spacing);
  float r1 = hash(vec2(col, seed));
  if (r1 > amount) return 0.0;                         // only some columns carry a drop
  float r2 = hash(vec2(col, seed + 7.3));
  float dx = (fract(p.x / spacing) - 0.5) * spacing;   // px from the column centre
  float y = (p.y - uTime * speed * (0.85 + 0.3 * r2) + r2 * 977.0) / len; // y grows downward
  float f = 1.0 - fract(y);                             // bright head at the bottom, tail above
  float streak = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.08, 0.32, f));
  return streak * exp(-dx * dx / (0.9 * uStreak * uStreak));
}

vec2 cover(vec2 uv) {
  float rv = uView.x / uView.y, ri = uImg.x / uImg.y;
  vec2 s = rv > ri ? vec2(1.0, ri / rv) : vec2(rv / ri, 1.0);
  return (uv - 0.5) * s + 0.5;
}

void main() {
  vec2 uv = cover(vUv);
  // walking toward the cabin: zoom around its centre
  float z = uZoom * uZoom * (3.0 - 2.0 * uZoom);
  uv = uCabin + (uv - uCabin) * (1.0 - 0.82 * z);

  vec2 px = 1.0 / uImg;
  vec4 d = texture2D(uData, uv);
  float sway = d.r;
  float depth = d.g;

  // depth parallax: near things shift more than far ones
  uv += uParallax * px * (1.0 - depth);

  // wind: broad gusts + small, fast leaf flutter, both scaled by the sway mask
  float gust = vnoise(uv * 3.0 + vec2(uTime * 0.35, uTime * 0.11));
  vec2 cell = uv * uImg / 14.0;
  vec2 flutter = vec2(vnoise(cell + uTime * 3.1), vnoise(cell.yx + 17.0 + uTime * 2.7)) - 0.5;
  vec2 off = (uWind * (0.35 + 0.9 * gust) + flutter * uFlutter) * sway * px;

  // local gust around the cursor: leaves near it get pushed along its path
  // normalise before squaring: px distances squared overflow mediump floats (-> NaN -> black)
  vec2 dm = (uv - uMouse) * (uImg / uGustRadius);
  float q2 = dot(dm, dm);
  float near = q2 < 16.0 ? exp(-q2) * uGust : 0.0;
  float shiver = vnoise(cell * 0.7 + uTime * 6.0);
  off += (uGustDir * (0.55 + 0.45 * shiver) + flutter * 1.5) * near * uGustAmount * sway * px;

  vec3 col = mix(texture2D(uColor, uv + off).rgb, texture2D(uColorNext, uv + off).rgb, uBlend);
  float cabin = texture2D(uData, uv).b;
  float sky = smoothstep(0.965, 0.995, depth) * (1.0 - cabin);

  // clouds drifting through the sky gaps
  if (uClouds > 0.01) {
    float cl = fbm(uv * vec2(2.6, 5.0) + vec2(uTime * 0.012, 0.0));
    cl = smoothstep(0.62 - 0.32 * uClouds, 0.82, cl) * uClouds;
    col = mix(col, uCloudCol, cl * 0.85 * sky);
  }
  // stars on clear nights (in image space, so they stay put under parallax)
  if (uStars > 0.01) {
    vec2 sc = floor(uv * uImg / 2.5);
    float h = hash(sc);
    float tw = 0.55 + 0.45 * sin(uTime * (1.5 + 3.0 * fract(h * 91.0)) + h * 60.0);
    col += step(0.9965, h) * tw * uStars * sky * vec3(0.85, 0.9, 1.0);
  }

  vec4 sm = smoke(uv, depth);
  col = mix(col, sm.rgb, sm.a);

  // wet look in rain: a touch darker, more contrast, less saturated
  float l0 = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, mix(col * col * 1.25, vec3(l0), 0.18), uWet * 0.45);

  // fog: thicker with distance, swallowing far trees and the mountains first
  float fogAmt = uFog * smoothstep(0.12, 0.92, depth) * 0.9;
  col = mix(col, uFogCol, fogAmt);
  vec2 dcf = (uv - uCabin) * vec2(uImg.x / uImg.y, 1.0);
  col += uFog * 0.12 * exp(-dot(dcf, dcf) * 60.0) * vec3(0.44, 0.64, 0.89); // cabin glow blooms in fog

  // cabin glow: lift the bright window pixels, more on hover
  float cab = cabin;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float pulse = 0.92 + 0.08 * sin(uTime * 1.4);
  col += cab * smoothstep(0.25, 0.85, lum) * (0.06 + 0.32 * uHover) * pulse * vec3(0.44, 0.64, 0.89);
  // soft halo around the cabin on hover
  vec2 dc = (uv - uCabin) * vec2(uImg.x / uImg.y, 1.0);
  col += uHover * 0.10 * exp(-dot(dc, dc) * 90.0) * vec3(0.42, 0.63, 0.88);
  // lights flicker (click "experiences"): the lit windows dim and pop, the rest of the scene stays put
  float lit = cab * smoothstep(0.25, 0.85, lum);
  col *= 1.0 - 0.62 * lit * clamp(1.0 - uLamp, 0.0, 1.0);
  col += lit * max(0.0, uLamp - 1.0) * 1.3 * vec3(0.44, 0.64, 0.89);

  // rain: three depths of streaks in screen space, slanted by the wind, lit by the scene
  if (uRain > 0.01) {
    vec2 sp = vec2(vUv.x, vUv.y) * uView;
    float k = uView.y / 900.0;                          // scale with screen size
    float slant = clamp(uWind.x * 0.06, -0.35, 0.35) + 0.08;
    vec2 p = vec2(sp.x - sp.y * slant, sp.y);
    float r = rainLayer(p, 7.0 * k, 38.0 * k, 900.0 * k, 1.0, 0.55 * uRain) * 0.35
            + rainLayer(p + 31.0, 12.0 * k, 70.0 * k, 1300.0 * k, 2.0, 0.5 * uRain) * 0.6
            + rainLayer(p + 77.0, 21.0 * k, 130.0 * k, 1900.0 * k, 3.0, 0.4 * uRain);
    col += r * (0.06 + 0.5 * lum) * vec3(0.78, 0.83, 0.92) * (0.6 + 0.6 * uRain);
  }

  // lightning
  col = col * (1.0 + uFlash * 0.9) + uFlash * (0.08 + 0.25 * sky) * vec3(0.78, 0.84, 1.0);

  // warm up as we arrive
  col = mix(col, vec3(0.47, 0.66, 0.89), smoothstep(0.55, 1.0, z) * 0.85);
  gl_FragColor = vec4(col, 1.0);
}`;
