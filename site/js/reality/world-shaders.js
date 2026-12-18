// GLSL for the other side: a wet neon alley opening onto a misty valley under a glowing beacon.
// Colours are authored as sRGB-ish palette values and converted to linear (toLin), so bloom, tone
// mapping and the OutputPass treat them correctly.
import { PALETTE, NOISE } from './shaders.js';

const COMMON = /* glsl */ `
  ${PALETTE}
  ${NOISE}
  vec3 toLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
  float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  vec3 neonCol(float hue) { return hue > 0.985 ? vec3(0.9, 0.95, 1.0) : pal(hue); }
  uniform vec3 uFogA;       // mist colour near the ground (cold teal)
  uniform vec3 uFogB;       // higher up (night blue)
  uniform float uFogDensity;
  // aerial perspective: distance desaturates and lifts toward the mist; a low layer hugs the ground
  vec3 fogged(vec3 col, vec3 w, float dist) {
    float h = clamp(w.y / 160.0, 0.0, 1.0);
    vec3 fc = toLin(mix(uFogA, uFogB, h));
    float f = 1.0 - exp(-dist * uFogDensity * mix(1.8, 0.45, h));
    float mist = exp(-max(w.y, 0.0) / 9.0) * (1.0 - exp(-dist * 0.012)) * 0.6;
    float grey = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(col, vec3(grey), clamp(f * 0.6, 0.0, 0.6));
    return mix(col, fc, clamp(f + mist, 0.0, 0.97));
  }
`;

// Light that lands: the beacon as key light, a sky/ground fill, and the nearest lamp/neon pools.
const LIGHTS = /* glsl */ `
  #define MAX_LIGHTS 8
  uniform vec4 uLightPos[MAX_LIGHTS];   // xyz, radius (negative: a road light, shining down)
  uniform vec3 uLightCol[MAX_LIGHTS];   // linear colour * intensity
  uniform int uLightCount;
  uniform vec3 uBeacon;                 // the beacon's position: the world's key light
  uniform vec3 uBeaconCol;
  vec3 pools(vec3 p, vec3 n, vec3 v, float gloss, inout vec3 spec) {
    vec3 diff = vec3(0.0);
    for (int i = 0; i < MAX_LIGHTS; i++) {
      if (i >= uLightCount) break;
      vec3 L = uLightPos[i].xyz - p;
      float d = length(L);
      float att = clamp(1.0 - d / abs(uLightPos[i].w), 0.0, 1.0);
      if (att <= 0.0) continue;
      att = att * att / (1.0 + d * d * 0.012);
      L /= d;
      if (uLightPos[i].w < 0.0) att *= smoothstep(0.3, 0.8, L.y);       // an oval pool under the head, dark beside it
      diff += uLightCol[i] * max(dot(n, L), 0.0) * att;
      spec += uLightCol[i] * pow(max(dot(n, normalize(L + v)), 0.0), gloss) * att;
    }
    return diff;
  }
  // the beacon lights everything it can see; surfaces turned toward it glow at their edges
  vec3 keyAndFill(vec3 n, vec3 w, vec3 v, float rimAmt) {
    vec3 L = normalize(uBeacon - w);
    float wrap = max((dot(n, L) + 0.2) / 1.2, 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * max(dot(n, L), 0.0) * rimAmt;
    vec3 key = uBeaconCol * (0.55 * wrap + rim * 2.4);
    vec3 ground = toLin(vec3(0.1, 0.2, 0.26)) * (0.25 + 0.5 * smoothstep(60.0, 0.0, w.y));
    vec3 sky = toLin(vec3(0.08, 0.13, 0.24)) * 0.5;
    return key + mix(ground, sky, n.y * 0.5 + 0.5);
  }
`;

// Baked texture sets (world_textures.py): _c = colour (sRGB-ish) + roughness in alpha, _n = tangent normal +
// cavity AO in alpha. Projected in world space, so nothing needs UVs; T and B are the world directions of +u, +v.
const SURF = /* glsl */ `
  struct Surf { vec3 albedo; float rough; vec3 n; float ao; };
  Surf sampleSet(sampler2D tc, sampler2D tn, vec2 uv, vec3 T, vec3 B, vec3 n, float bump) {
    vec4 c = texture2D(tc, uv), m = texture2D(tn, uv);
    vec3 t = m.xyz * 2.0 - 1.0;
    Surf s;
    s.albedo = toLin(c.rgb); s.rough = c.a; s.ao = m.a;
    s.n = normalize(T * t.x * bump + B * t.y * bump + n * t.z);
    return s;
  }
  // one projection, along whichever axis the surface faces most (walls and floors here are axis-aligned)
  Surf planar(sampler2D tc, sampler2D tn, vec3 w, vec3 n, float scale, float bump) {
    vec3 a = abs(n);
    if (a.y > a.x && a.y > a.z) return sampleSet(tc, tn, vec2(w.x, -w.z) / scale, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), n, bump);
    if (a.x > a.z) { float sx = n.x >= 0.0 ? 1.0 : -1.0; return sampleSet(tc, tn, vec2(-sx * w.z, w.y) / scale, vec3(0.0, 0.0, -sx), vec3(0.0, 1.0, 0.0), n, bump); }
    float sz = n.z >= 0.0 ? 1.0 : -1.0;
    return sampleSet(tc, tn, vec2(sz * w.x, w.y) / scale, vec3(sz, 0.0, 0.0), vec3(0.0, 1.0, 0.0), n, bump);
  }
  // three projections blended by the normal, for terrain and boulders
  Surf triplanar(sampler2D tc, sampler2D tn, vec3 w, vec3 n, float scale, float bump) {
    vec3 bw = pow(abs(n), vec3(4.0)); bw /= bw.x + bw.y + bw.z;
    float sx = n.x >= 0.0 ? 1.0 : -1.0, sz = n.z >= 0.0 ? 1.0 : -1.0;
    Surf a = sampleSet(tc, tn, vec2(-sx * w.z, w.y) / scale, vec3(0.0, 0.0, -sx), vec3(0.0, 1.0, 0.0), n, bump);
    Surf b = sampleSet(tc, tn, vec2(w.x, -w.z) / scale, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), n, bump);
    Surf c = sampleSet(tc, tn, vec2(sz * w.x, w.y) / scale, vec3(sz, 0.0, 0.0), vec3(0.0, 1.0, 0.0), n, bump);
    Surf s;
    s.albedo = a.albedo * bw.x + b.albedo * bw.y + c.albedo * bw.z;
    s.rough = a.rough * bw.x + b.rough * bw.y + c.rough * bw.z;
    s.ao = a.ao * bw.x + b.ao * bw.y + c.ao * bw.z;
    s.n = normalize(a.n * bw.x + b.n * bw.y + c.n * bw.z);
    return s;
  }
`;

// ---------- everything modelled in Blender: surface type comes from the vertex colour ----------
export const worldVert = /* glsl */ `
  attribute vec4 aCol;
  attribute float aSeed;
  attribute float aTint;               // per-instance colour (hue + 1); 0 = keep the modelled hue
  attribute float aGlow;               // per-instance brightness of a lamp (flicker, dead); unused elsewhere
  varying vec4 vCol; varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vSeed;
  varying float vTint; varying float vGlow;
  void main() {
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vec4 w = m * vec4(position, 1.0);
    vW = w.xyz; vL = position;
    vN = normalize(mat3(m) * normal);
    vCol = aCol; vSeed = aSeed; vTint = aTint; vGlow = aGlow;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const worldFrag = /* glsl */ `
  precision highp float;
  varying vec4 vCol; varying vec3 vW; varying vec3 vN; varying vec3 vL; varying float vSeed;
  varying float vTint; varying float vGlow;
  uniform float uTime, uStrange;
  uniform sampler2D tConcC, tConcN, tRockC, tRockN, tMetalC, tMetalN;
  ${COMMON}
  ${LIGHTS}
  ${SURF}

  void main() {
    float kind = vCol.r, inten = vCol.g, hue = vCol.b;
    float dist = length(cameraPosition - vW);
    float fh = clamp(vW.y / 160.0, 0.0, 1.0);
    float fogF = 1.0 - exp(-dist * uFogDensity * mix(1.8, 0.45, fh));
    bool isNeon = kind > 0.44 && kind < 0.56;
    bool isLens = kind > 0.69 && kind < 0.81;
    if (fogF > 0.95 && !isNeon && !isLens) { gl_FragColor = vec4(fogged(vec3(0.0), vW, dist), 1.0); return; }

    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    vec3 albedo = toLin(vec3(0.36, 0.37, 0.42));
    float rough = 0.7, rimAmt = 0.25, tao = 1.0, specScale = 1.0;
    float wet = 0.3 + 0.35 * max(n.y, 0.0) + 0.3 * smoothstep(2.5, 0.0, vW.y);   // it's raining: everything is damp, tops most
    float macro = 0.72 + 0.56 * vnoise(vW.xz * 0.045 + vW.y * 0.03 + vSeed);
    bool figure = kind < 0.06 && inten > 0.9;

    if (kind > 0.31 && kind < 0.44) {
      // rock: stratified, fractured slate, catching the beacon on its edges; flatter ledges hold a little frost
      Surf s;                                                             // three projections up close; one where the fog softens it
      if (dist < 180.0) s = triplanar(tRockC, tRockN, vW, n, 9.0, 1.4); else s = planar(tRockC, tRockN, vW, n, 9.0, 1.4);
      float big = texture2D(tRockC, vW.xz / 53.0 + 0.31).g;               // a second, much larger scale
      albedo = s.albedo * (0.55 + 0.9 * big) * macro; n = s.n; tao = s.ao; rough = s.rough;
      albedo = mix(albedo, toLin(vec3(0.55, 0.62, 0.7)), smoothstep(0.8, 0.95, n.y) * smoothstep(60.0, 180.0, vW.y) * 0.5);
      rimAmt = 1.0; specScale = 0.2; wet *= 0.4;
    } else if (kind < 0.06 && !figure) {
      // lamp poles, arms and heads, door frames: galvanised steel, weathered, wet
      Surf s = planar(tMetalC, tMetalN, vW, n, 1.8, 0.5);
      albedo = mix(s.albedo, vec3(dot(s.albedo, vec3(0.3, 0.5, 0.2))), 0.75) * 0.75 * macro;
      n = s.n; tao = s.ao; rough = mix(0.35, 0.7, s.rough);
    } else if (kind > 0.81 && kind < 0.94) {
      // cast concrete: the lamps' footings, the doorways' plinths
      Surf s = planar(tConcC, tConcN, vW, n, 1.4, 1.0);
      albedo = s.albedo * 0.8 * macro; n = s.n; tao = s.ao; rough = s.rough;
    }
    rough = clamp(rough * (1.0 - wet * 0.7), 0.05, 1.0);
    float gloss = mix(110.0, 10.0, rough), specK = mix(0.55, 0.04, rough) * specScale;
    vec3 spec = vec3(0.0);
    vec3 light = keyAndFill(n, vW, v, rimAmt) + (dist < 220.0 ? pools(vW, n, v, gloss, spec) : vec3(0.0));
    float ao = mix(0.45, 1.0, smoothstep(0.0, 6.0, vW.y)) * (n.y < -0.5 ? 0.45 : 1.0) * tao;
    vec3 col = albedo * (1.0 - wet * 0.35) * light * ao + spec * specK * tao;
    if (figure) col += uBeaconCol * pow(1.0 - abs(dot(n, v)), 2.0) * 1.4;   // the figures, rim-lit by the beacon

    if (isNeon) {
      float h2 = vTint > 0.5 ? vTint - 1.0 : hue;
      float buzz = 1.0 - 0.75 * step(0.993 - uStrange * 0.03, hash11(floor(uTime * 14.0) + vSeed * 31.0 + floor(vL.y)));
      h2 += uStrange * 0.3 * sin(uTime * 0.25 + vW.z * 0.01);
      col = toLin(neonCol(h2)) * (0.3 + inten * 3.4) * buzz;
    } else if (isLens) {
      // a road light's emitter: white-hot in the middle, the lamp's colour toward the edge of the lens
      float h2 = (vTint > 0.5 ? vTint - 1.0 : hue) + uStrange * 0.3 * sin(uTime * 0.25 + vW.z * 0.01);
      vec2 q = vec2((vL.x - 2.49) / 0.37, vL.z / 0.135);
      float core = smoothstep(1.1, 0.15, length(q));
      vec3 c = toLin(neonCol(h2));
      col = (c * 2.2 + vec3(5.0) * core * core) * vGlow + c * 0.02;
    } else if (kind > 0.94) {
      vec2 q = vec2(vL.x + vL.z, vL.y) * 0.25;
      float bands = step(0.5, fract(q.y * 1.5 - uTime * 0.4)) * 0.6 + 0.4 * step(0.6, vnoise(floor(q * 6.0) + floor(uTime * 2.0)));
      col = toLin(pal(hue + floor(uTime * 0.2) * 0.17)) * (0.6 + bands * 1.4);
    }
    gl_FragColor = vec4(fogged(col, vW, dist), 1.0);
  }
`;

// ---------- the ground: a wet road through a dark plain ----------
export const groundVert = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 vUvR; varying vec3 vW;
  void main() {
    vUvR = textureMatrix * vec4(position, 1.0);
    vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const groundFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D tDiffuse;
  uniform vec3 color;
  uniform float uTime, uHasMirror;
  uniform sampler2D tAsphC, tAsphN, tRockC, tRockN;
  varying vec4 vUvR; varying vec3 vW;
  ${COMMON}
  ${LIGHTS}
  ${SURF}
  // the lamps on wet asphalt: each one smeared into a long streak running toward you, as in any photo of a
  // wet road at night (glossy across, rough along the view)
  vec3 streaks(vec3 p, vec3 v, float rough) {
    vec3 acc = vec3(0.0);
    vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), vec3(v.x, 0.0, v.z) + 1e-4));
    for (int i = 0; i < MAX_LIGHTS; i++) {
      if (i >= uLightCount) break;
      vec3 L = uLightPos[i].xyz - p;
      float d = length(L);
      if (d > 140.0) continue;
      L /= d;
      vec3 dd = L - r;
      float across = dot(dd, side);
      float along = dot(dd, normalize(cross(side, r)));
      float sA = 0.014 + rough * 0.016, sL = 0.07 + rough * 0.45;
      acc += uLightCol[i] * exp(-across * across / (sA * sA) - along * along / (sL * sL)) / (1.0 + d * 0.04);
    }
    return acc;
  }
  void main() {
    vec2 p = vW.xz;
    float road = smoothstep(7.5, 6.0, abs(vW.x));
    float puddle = smoothstep(0.45, 0.66, fbm(p * 0.06)) * mix(0.3, 1.0, road);
    vec2 rip = vec2(vnoise(p * 1.7 + uTime * 1.3), vnoise(p * 1.7 - uTime * 1.1)) - 0.5;
    // cracked asphalt on the road, stony dirt either side
    vec3 up = vec3(0.0, 1.0, 0.0);
    float wR = road, wD = 1.0 - road;
    vec3 albedo = vec3(0.0), tn = vec3(0.0); float rough = 0.0, tao = 0.0;
    float dist = length(cameraPosition - vW);
    if (dist > 320.0) { albedo = toLin(vec3(0.1, 0.11, 0.12)); tn = up; rough = 0.6; tao = 1.0; wR = 0.0; wD = 0.0; }   // deep in the fog
    if (wR > 0.001) { Surf s = planar(tAsphC, tAsphN, vW, up, 4.0, 1.0); albedo += s.albedo * wR; tn += s.n * wR; rough += s.rough * wR; tao += s.ao * wR; }
    if (wD > 0.001) { Surf s = planar(tRockC, tRockN, vW, up, 5.0, 1.2); albedo += s.albedo * 0.2 * wD; tn += s.n * wD; rough += s.rough * wD; tao += s.ao * wD; }
    albedo *= 0.7 + 0.6 * fbm(p * 0.05);
    // rain rings spreading wherever water stands
    vec2 rc = floor(p * 1.4), rf = fract(p * 1.4) - 0.5;
    float ph = fract(uTime * 1.1 + hash21(rc));
    vec2 ro = rf - (vec2(hash21(rc + 1.3), hash21(rc + 7.1)) - 0.5) * 0.5;
    float ring = smoothstep(0.05, 0.0, abs(length(ro) - ph * 0.45)) * (1.0 - ph) * (0.25 + 0.75 * puddle) * smoothstep(60.0, 10.0, dist);
    vec2 ringN = normalize(ro + 1e-4) * ring * 0.6;
    // puddles: water fills the relief, so the surface goes flat, dark and mirror-smooth
    vec3 n = normalize(mix(tn, up, puddle * 0.85) + vec3(rip.x + ringN.x, 0.0, rip.y + ringN.y) * mix(0.05, 0.14, puddle) + vec3(ringN.x, 0.0, ringN.y));
    float roughDry = rough;
    rough = mix(rough * 0.55, 0.04, puddle);                                // wet all over, mirror in the puddles
    albedo *= 1.0 - (0.3 + puddle * 0.3);
    vec3 v = normalize(cameraPosition - vW);
    vec3 refl = vec3(0.0);
    if (uHasMirror > 0.5) {
      // the mirror image, smeared vertically: more on rough asphalt, barely in a puddle
      vec4 uv = vUvR;
      uv.xy += (rip * (0.3 + (1.0 - puddle)) + tn.xz * (1.0 - puddle)) * uv.w * 0.02;
      float spread = mix(0.04, 0.008, puddle) * uv.w;
      for (int k = 0; k < 6; k++) {
        vec4 u2 = uv;
        u2.y += (float(k) / 5.0 - 0.35) * spread;
        refl += texture2DProj(tDiffuse, u2).rgb;
      }
      refl /= 6.0;
      refl /= 1.0 + 0.18 * refl;                                         // soft knee: the lamp heads don't punch through
    }
    vec3 spec = vec3(0.0);
    vec3 light = keyAndFill(n, vW, v, 0.0) * 0.3 + pools(vW + vec3(0.0, 0.3, 0.0), n, v, mix(110.0, 10.0, rough), spec);
    vec3 streak = dist < 200.0 ? streaks(vW, v, roughDry * (1.0 - puddle)) : vec3(0.0);
    float lane = step(abs(fract(p.y * 0.05) - 0.5), 0.22) * step(abs(vW.x), 0.1);
    vec3 col = albedo * (1.0 + light * 5.0) * tao + spec * mix(0.9, 0.05, rough) * 0.8
             + streak * (uHasMirror > 0.5 ? 0.12 : 0.24)
             + toLin(vec3(0.6, 0.65, 0.7)) * lane * (0.04 + light * 0.3) + refl * mix(0.78, 0.28, rough);
    gl_FragColor = vec4(fogged(col, vW, dist), 1.0);
  }
`;

// ---------- lamp glow: a small hot core where you can see the emitter, and light scattering in the wet air ----------
export const haloVert = /* glsl */ `
  attribute vec3 aPos; attribute float aHue; attribute float aSize; attribute float aGlow;
  varying vec2 vUv; varying float vHue; varying float vFade; varying float vCore; varying float vCoreR;
  void main() {
    vUv = position.xy;
    vHue = aHue;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 toCam = cameraPosition - aPos;
    float d = length(toCam);
    vec3 p = aPos + (right * position.x + up * position.y) * aSize;
    vFade = smoothstep(1.5, 8.0, d) * (1.0 - smoothstep(500.0, 900.0, d) * 0.7) * aGlow;
    vCore = 0.55 + 0.45 * smoothstep(0.0, 0.45, -toCam.y / d);            // the lens faces down: brightest seen from below
    vCoreR = max(0.22, d * 0.0035) / aSize;                               // never smaller than a few pixels: far lamps stay points
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
export const haloFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv; varying float vHue; varying float vFade; varying float vCore; varying float vCoreR;
  ${PALETTE}
  vec3 toLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
  void main() {
    float r = length(vUv);
    float rc = r / vCoreR;
    float core = exp(-rc * rc) * 3.0 * vCore;
    float glow = exp(-r * r * 40.0) * 0.22 + exp(-r * 6.0) * 0.08;
    vec3 c = toLin(vHue > 0.985 ? vec3(0.9, 0.95, 1.0) : pal(vHue));
    vec3 col = mix(c, vec3(1.0), clamp(core * 0.3, 0.0, 0.85)) * core + c * glow;
    gl_FragColor = vec4(col * vFade * smoothstep(1.0, 0.7, r), 1.0);
  }
`;

// ---------- the beacon: glowing tubes ----------
export const beaconVert = /* glsl */ `
  varying vec3 vN; varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const beaconFrag = /* glsl */ `
  precision highp float;
  varying vec3 vN; varying vec3 vW;
  uniform vec3 uBeaconCol; uniform float uPulse;
  void main() {
    vec3 v = normalize(cameraPosition - vW);
    float core = pow(abs(dot(normalize(vN), v)), 0.6);
    gl_FragColor = vec4(uBeaconCol * (2.2 + core * 3.5) * uPulse, 1.0);
  }
`;
export const beaconGlowFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uBeaconCol; uniform float uPulse;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float a = exp(-r * 2.6) * 0.5 + exp(-r * 9.0) * 0.5;
    gl_FragColor = vec4(uBeaconCol * a * 0.9 * uPulse * smoothstep(1.0, 0.7, r), 1.0);
  }
`;
export const quadVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// ---------- the sky: deep night blue overhead, teal toward the horizon and the beacon, and stars ----------
export const skyVert = /* glsl */ `
  varying vec3 vD;
  void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const skyFrag = /* glsl */ `
  precision highp float;
  varying vec3 vD;
  uniform vec3 uBeaconDir; uniform float uTime;
  ${COMMON}
  void main() {
    vec3 d = normalize(vD);
    float h = d.y;
    vec3 col = mix(vec3(0.12, 0.3, 0.38), vec3(0.015, 0.035, 0.08), smoothstep(-0.02, 0.55, h));
    float toward = max(dot(d, normalize(uBeaconDir)), 0.0);
    col += vec3(0.1, 0.32, 0.4) * pow(toward, 6.0) * 0.8;                  // the sky brightens around the beacon
    // stars: hashed cells on the sky, twinkling slightly, fading near the horizon
    vec2 sp = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * 260.0;
    vec2 c = floor(sp); vec2 f = fract(sp) - 0.5;
    float s = hash21(c);
    float star = step(0.985, s) * smoothstep(0.12, 0.0, length(f)) * (0.6 + 0.4 * sin(uTime * 1.3 + s * 40.0));
    col += vec3(0.85, 0.92, 1.0) * star * smoothstep(0.02, 0.25, h) * 1.6;
    gl_FragColor = vec4(toLin(col), 1.0);
  }
`;

// ---------- hologram screens in the doorways ----------
export const holoFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform float uTime, uHover, uHue;
  varying vec3 vW;
  ${COMMON}
  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    float g = uHover * step(0.6, hash11(floor(uTime * 18.0) + floor(uv.y * 30.0)));
    uv.x += g * (hash11(floor(uv.y * 30.0) + floor(uTime * 18.0)) - 0.5) * 0.12;
    float split = 0.003 + uHover * 0.012;
    vec3 t = vec3(texture2D(uTex, uv + vec2(split, 0.0)).r, texture2D(uTex, uv).g, texture2D(uTex, uv - vec2(split, 0.0)).b);
    float scan = 0.82 + 0.18 * sin(uv.y * 700.0 + uTime * 8.0);
    float roll = smoothstep(0.0, 0.04, abs(fract(uv.y * 0.5 - uTime * 0.12) - 0.5));
    vec3 col = mix(toLin(pal(uHue)) * 0.05, t, 0.94) * scan * (0.75 + 0.25 * roll) * (1.4 + uHover * 1.2);
    float dist = length(cameraPosition - vW);
    gl_FragColor = vec4(fogged(col, vW, dist), 1.0);
  }
`;
export const holoVert = /* glsl */ `
  varying vec2 vUv; varying vec3 vW;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;

// ---------- rain: thin streaks around the camera, nearly invisible in the dark, sparkling where light comes
// through them (from behind most of all), the way rain shows up in a photograph ----------
export const rainVert = /* glsl */ `
  attribute vec3 aOff; attribute float aSpeed;
  uniform float uTime, uBox, uPx; uniform vec3 uCam; uniform vec2 uWind;
  varying float vA; varying vec3 vLit; varying vec2 vUv;
  ${COMMON}
  ${LIGHTS}
  void main() {
    vec3 vel = vec3(uWind.x, -aSpeed, uWind.y);
    vec3 p = aOff + vel * uTime;
    p = uCam + mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
    p.y = mod(aOff.y - aSpeed * uTime, 22.0) - 1.0;                        // from the ground up to 21 m
    vec3 tail = p - vel * 0.022;                                          // what a 1/30 s exposure smears it into
    vec4 ca = projectionMatrix * viewMatrix * vec4(p, 1.0);
    vec4 cb = projectionMatrix * viewMatrix * vec4(tail, 1.0);
    float t = position.y + 0.5;
    vec4 c = mix(ca, cb, t);
    vec2 dir = cb.xy / max(cb.w, 1e-3) - ca.xy / max(ca.w, 1e-3);
    vec2 perp = normalize(vec2(-dir.y, dir.x) + 1e-6);
    c.xy += perp * position.x * uPx * c.w;                                // about a pixel wide, at any distance
    gl_Position = c;
    vUv = position.xy;
    // light: each lamp, far stronger when it's behind the drop (forward scattering), and the beacon the same way
    vec3 V = normalize(uCam - p);
    vec3 lit = vec3(0.0);
    for (int i = 0; i < MAX_LIGHTS; i++) {
      if (i >= uLightCount) break;
      vec3 L = uLightPos[i].xyz - p;
      float d = length(L);
      float att = clamp(1.0 - d / (abs(uLightPos[i].w) * 0.8), 0.0, 1.0);
      if (att <= 0.0) continue;
      L /= d;
      if (uLightPos[i].w < 0.0) att *= smoothstep(0.2, 0.7, L.y);
      lit += uLightCol[i] * att * att * (0.12 + 2.2 * pow(max(dot(-V, L), 0.0), 6.0));
    }
    lit += uBeaconCol * 0.1 * pow(max(dot(-V, normalize(uBeacon - p)), 0.0), 24.0);
    vLit = lit + toLin(vec3(0.3, 0.38, 0.45)) * 0.012;
    float dist = length(uCam - p);
    vA = smoothstep(2.0, 6.0, dist) * (1.0 - smoothstep(uBox * 0.36, uBox * 0.5, dist)) * (0.5 + 0.4 * fract(aSpeed * 7.13)) * (1.0 - 0.35 * smoothstep(8.0, 16.0, dist));
  }
`;
export const rainFrag = /* glsl */ `
  precision highp float;
  varying float vA; varying vec3 vLit; varying vec2 vUv;
  uniform float uRain;
  void main() {
    float t = vUv.y + 0.5;                                          // 0 at the head of the drop, 1 at its tail
    float a = exp(-vUv.x * vUv.x * 5.0) * smoothstep(0.0, 0.18, t) * pow(1.0 - t, 1.4) * 1.9;
    gl_FragColor = vec4(vLit * a * vA * uRain, 1.0);
  }
`;

// ---------- splashes: tiny crowns flicking up off the road around you, lit like the rain ----------
export const splashVert = /* glsl */ `
  attribute float aId;
  uniform float uTime, uPx; uniform vec3 uCam;
  varying float vA; varying vec3 vLit; varying float vT;
  ${COMMON}
  ${LIGHTS}
  void main() {
    float cyc = uTime * 2.6 + hash11(aId * 3.7);
    float k = floor(cyc);
    vT = fract(cyc);
    vec2 r = vec2(hash11(aId * 17.1 + k * 3.3), hash11(aId * 5.9 + k * 7.7)) - 0.5;
    vec3 p = vec3(uCam.x + r.x * 22.0, 0.03, uCam.z + r.y * 22.0 - 6.0);
    vec3 spec = vec3(0.0);
    vec3 V = normalize(uCam - p);
    vLit = pools(p + vec3(0.0, 0.05, 0.0), vec3(0.0, 1.0, 0.0), V, 8.0, spec) * 0.9 + spec * 0.5 + toLin(vec3(0.3, 0.38, 0.45)) * 0.02;
    float dist = length(uCam - p);
    vA = smoothstep(1.5, 4.0, dist) * (1.0 - smoothstep(9.0, 12.0, dist)) * smoothstep(0.35, 0.0, vT);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_PointSize = 0.14 / max(-mv.z, 0.5) * uPx;
    gl_Position = projectionMatrix * mv;
  }
`;
export const splashFrag = /* glsl */ `
  precision highp float;
  varying float vA; varying vec3 vLit; varying float vT;
  void main() {
    vec2 q = gl_PointCoord - vec2(0.5, 0.8);
    float crown = smoothstep(0.08, 0.0, abs(length(q * vec2(1.0, 2.2)) - (0.12 + vT * 0.9)));   // a ring seen low, spreading
    crown *= step(q.y, 0.02);
    gl_FragColor = vec4(vLit * crown * vA, 1.0);
  }
`;

// ---------- mist sheets ----------
export const mistVert = /* glsl */ `
  varying vec2 vUv; varying vec3 vW;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
export const mistFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv; varying vec3 vW;
  uniform float uTime, uSeed, uAlpha;
  ${COMMON}
  void main() {
    vec2 p = vUv * vec2(6.0, 1.4) + vec2(uTime * 0.012 + uSeed, uSeed * 0.3);
    float d = fbm(p + vnoise(p * 1.7 - uTime * 0.01));
    float a = smoothstep(0.38, 0.85, d) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
    a *= smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    a *= smoothstep(15.0, 90.0, abs(cameraPosition.z - vW.z));
    vec3 c = toLin(mix(vec3(0.2, 0.36, 0.42), vec3(0.08, 0.14, 0.24), vUv.y)) * (0.6 + 0.6 * d);
    gl_FragColor = vec4(c, a * uAlpha);
  }
`;

// ---------- the final lens ----------
export const LensShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAberr: { value: 0.0012 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse; uniform float uTime, uAberr;
    varying vec2 vUv;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main() {
      vec2 d = (vUv - 0.5);
      float r2 = dot(d, d);
      vec2 o = d * uAberr * (1.0 + r2 * 6.0);
      vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
      c *= 1.0 - r2 * 0.95;
      c += (h(vUv * 917.0) - 0.5) * 0.02;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

// ---------- light shafts: the beacon's light streaming through the fog (screen-space radial blur) ----------
export const GodRayShader = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: null }, uOn: { value: 0 }, uStrength: { value: 0.3 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uOn, uStrength;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      // (drawn at quarter resolution into its own target; RaysPass adds it to the frame)
      if (uOn < 0.01) { gl_FragColor = vec4(0.0); return; }
      vec2 d = (uSun - vUv) / 20.0;
      vec2 uv = vUv + d * hash(vUv * 731.0);                 // jitter hides the banding of so few steps
      float decay = 1.0, sum = 0.0;
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 20; i++) {
        uv += d;
        vec3 c = texture2D(tDiffuse, uv).rgb;
        acc += max(c - 0.7, 0.0) * decay;                      // only the brightest things cast shafts
        sum += decay;
        decay *= 0.95;
      }
      float fall = 1.0 - smoothstep(0.0, 1.1, length((vUv - uSun) * vec2(1.6, 1.0)));
      gl_FragColor = vec4(acc / sum * uStrength * uOn * (0.35 + fall), 1.0);
    }
  `,
};

// ---------- lamp light falling through the wet air: a wide bell under each head, rain streaking through it ----------
export const coneVert = /* glsl */ `
  attribute vec3 aPos; attribute float aHue; attribute float aGlow;
  varying float vHue; varying float vY; varying float vEdge; varying vec3 vW; varying float vFade; varying vec3 vP;
  void main() {
    vHue = aHue;
    vY = -position.y / 8.4;                                   // 0 at the head, 1 at the ground
    vP = position;
    vec3 w = aPos + position;
    vW = w;
    vec3 n = normalize(normal);
    vec3 v = normalize(cameraPosition - w);
    vEdge = abs(dot(n, v));                                     // looking through the middle of the bell
    float d = length(cameraPosition - aPos);
    vFade = smoothstep(3.0, 14.0, d) * (1.0 - smoothstep(260.0, 520.0, d)) * aGlow;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;
export const coneFrag = /* glsl */ `
  precision highp float;
  varying float vHue; varying float vY; varying float vEdge; varying vec3 vW; varying float vFade; varying vec3 vP;
  uniform float uTime;
  ${COMMON}
  void main() {
    float az = atan(vP.x, vP.z);
    float colm = floor(az * 70.0);
    float fall = fract(vW.y * 0.12 + uTime * (1.3 + hash11(colm) * 0.4) + hash11(colm * 3.1));
    float rain = smoothstep(0.86, 1.0, fall) * step(0.45, hash11(colm + 9.0));           // drops crossing the light
    float drift = 0.6 + 0.4 * vnoise(vec2(az * 3.0, vW.y * 0.3 - uTime * 0.25));
    float a = pow(smoothstep(0.0, 0.85, vEdge), 2.5) * smoothstep(0.0, 0.1, vY) * (1.0 - vY * 0.6) * (drift + rain * 1.6);
    gl_FragColor = vec4(toLin(neonCol(vHue)) * a * 0.07 * vFade, 1.0);
  }
`;
