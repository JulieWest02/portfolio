// Original GLSL for the other side. One palette everywhere, so the world reads as authored rather
// than a rainbow: deep indigo ground, ultraviolet and magenta light, cyan and acid green accents,
// fluorescent orange as a rare warm note.

export const PALETTE = /* glsl */ `
  const vec3 C_INDIGO = vec3(0.043, 0.024, 0.149);
  const vec3 C_UV     = vec3(0.482, 0.173, 1.000);
  const vec3 C_MAG    = vec3(1.000, 0.169, 0.839);
  const vec3 C_CYAN   = vec3(0.180, 0.949, 1.000);
  const vec3 C_ACID   = vec3(0.714, 1.000, 0.180);
  const vec3 C_ORANGE = vec3(1.000, 0.478, 0.102);
  // walk the palette in a fixed order (ultraviolet > magenta > orange > acid > cyan > ultraviolet)
  vec3 pal(float h) {
    h = fract(h) * 5.0;
    if (h < 1.0) return mix(C_UV, C_MAG, smoothstep(0.0, 1.0, h));
    if (h < 2.0) return mix(C_MAG, C_ORANGE, smoothstep(1.0, 2.0, h));
    if (h < 3.0) return mix(C_ORANGE, C_ACID, smoothstep(2.0, 3.0, h));
    if (h < 4.0) return mix(C_ACID, C_CYAN, smoothstep(3.0, 4.0, h));
    return mix(C_CYAN, C_UV, smoothstep(4.0, 5.0, h));
  }
`;

export const NOISE = /* glsl */ `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), u.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
`;

// ---------- the sky: a slow, domain-warped nebula. uDepth (0..1) pushes it from indigo toward magenta ----------
export const skyVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;
export const skyFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uDepth, uAspect;
  ${PALETTE}
  ${NOISE}
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.2;
    float t = uTime * 0.025;
    vec2 q = vec2(fbm(p + t), fbm(p - t + 3.1));
    vec2 r = vec2(fbm(p + 2.4 * q + vec2(1.7, 9.2) + t * 1.3), fbm(p + 2.4 * q + vec2(8.3, 2.8) - t));
    float n = fbm(p + 3.0 * r);
    vec3 col = C_INDIGO;
    col = mix(col, C_UV * 0.42, smoothstep(0.35, 0.95, n));
    col = mix(col, C_MAG * 0.5, smoothstep(0.55, 1.05, r.x) * (0.25 + 0.75 * uDepth));
    col += C_CYAN * 0.10 * smoothstep(0.7, 1.0, q.y) * (0.4 + uDepth);
    float v = smoothstep(1.55, 0.25, length((vUv - 0.5) * vec2(uAspect, 1.0)));
    gl_FragColor = vec4(col * (0.55 + 0.45 * v), 1.0);
  }
`;

// ---------- iridescent thin film: colour slides with the viewing angle ----------
export const iriVert = /* glsl */ `
  varying vec3 vN; varying vec3 vV; varying vec3 vW;
  uniform float uTime, uBend;
  void main() {
    vec3 p = position;
    // the architecture bends as you go deeper (uBend)
    p.x += sin(p.y * 0.6 + uTime * 0.4) * 0.18 * uBend;
    p.z += cos(p.x * 0.5 + uTime * 0.3) * 0.25 * uBend;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const iriFrag = /* glsl */ `
  precision highp float;
  varying vec3 vN; varying vec3 vV; varying vec3 vW;
  uniform float uTime, uHue, uGlow;
  ${PALETTE}
  void main() {
    vec3 n = normalize(vN);
    float f = pow(1.0 - abs(dot(n, vV)), 2.2);
    vec3 film = pal(uHue + f * 0.9 + vW.y * 0.04 + uTime * 0.02);
    vec3 body = mix(C_INDIGO * 1.6, C_UV * 0.35, n.y * 0.5 + 0.5);
    vec3 col = body + film * (0.18 + f * 1.25) * uGlow;
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------- living plants: instanced stalks and caps that sway, breathe and lean toward you ----------
// Shared bend: a stalk of height h, swaying with its phase and leaning toward the pointer.
const BEND = /* glsl */ `
  uniform float uTime, uDepth;
  uniform vec3 uPointer;   // pointer on the plants' plane (z = 0); w-less: .z holds 0..1 presence
  attribute vec3 aBase;
  attribute float aHeight, aHue, aPhase, aWidth;
  vec3 bend(float t) {      // t: 0 at the root, 1 at the tip (local units)
    vec2 toP = uPointer.xy - aBase.xy;
    float near = exp(-dot(toP, toP) / 9.0) * uPointer.z;
    vec2 dir = normalize(toP + 1e-4);
    float sway = sin(uTime * 0.7 + aPhase) * 0.22 + sin(uTime * 1.3 + aPhase * 2.1) * 0.06;
    float lean = near * 1.15;                     // plants bend toward the visitor
    vec3 off = vec3(sway + dir.x * lean, 0.0, cos(uTime * 0.5 + aPhase) * 0.12 + dir.y * lean * 0.3);
    return aBase + vec3(0.0, t * aHeight, 0.0) + off * t * t * aHeight * 0.45;
  }
`;
export const stalkVert = /* glsl */ `
  ${BEND}
  varying float vT; varying float vHue;
  void main() {
    float t = position.y;                       // geometry is a unit-height tube from 0 to 1
    vec3 c = bend(t);
    vec3 c2 = bend(min(1.0, t + 0.02));
    vec3 tang = normalize(c2 - c + vec3(0.0, 1e-4, 0.0));
    vec3 side = normalize(cross(tang, vec3(0.0, 0.0, 1.0)));
    vec3 fwd = cross(side, tang);
    float r = aWidth * mix(1.0, 0.35, t) * (1.0 + 0.06 * sin(uTime * 1.6 + aPhase * 3.0));
    vec3 p = c + (side * position.x + fwd * position.z) * r;
    vT = t; vHue = aHue;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
export const stalkFrag = /* glsl */ `
  precision highp float;
  varying float vT; varying float vHue;
  uniform float uDepth;
  ${PALETTE}
  void main() {
    vec3 glow = pal(vHue);
    vec3 col = mix(C_INDIGO * 1.4, glow * 0.85, smoothstep(0.15, 1.0, vT));
    col += glow * 0.25 * uDepth * vT;
    gl_FragColor = vec4(col, 1.0);
  }
`;
export const capVert = /* glsl */ `
  ${BEND}
  attribute vec2 aCap;                            // cap size: x = width, y = height (mushroom vs bulb)
  varying vec3 vN; varying vec3 vV; varying float vHue; varying float vY;
  void main() {
    vec3 top = bend(1.0);
    float breathe = 1.0 + 0.09 * sin(uTime * 1.1 + aPhase * 1.7);
    vec3 p = top + vec3(position.x * aCap.x, position.y * aCap.y, position.z * aCap.x) * breathe;
    vN = normalize(vec3(normal.x / aCap.x, normal.y / aCap.y, normal.z / aCap.x));
    vV = normalize(cameraPosition - p);
    vHue = aHue; vY = position.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
export const capFrag = /* glsl */ `
  precision highp float;
  varying vec3 vN; varying vec3 vV; varying float vHue; varying float vY;
  uniform float uTime, uDepth;
  ${PALETTE}
  void main() {
    vec3 n = normalize(vN);
    float f = pow(1.0 - abs(dot(n, vV)), 2.0);
    vec3 glow = pal(vHue);
    vec3 film = pal(vHue + 0.25 + f * 0.6);
    float pulse = 0.75 + 0.25 * sin(uTime * 1.1 + vHue * 30.0);
    vec3 col = glow * (0.55 + 0.35 * pulse) + film * f * 0.9;
    col *= mix(0.55, 1.0, smoothstep(-0.2, 0.6, vY));     // gills underneath are darker
    col *= 0.85 + 0.35 * uDepth;
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------- drifting spores ----------
export const sporeVert = /* glsl */ `
  attribute float aHue, aSize, aPhase;
  uniform float uTime, uPixel;
  varying float vHue; varying float vA;
  void main() {
    vec3 p = position;
    float t = uTime * (0.05 + aPhase * 0.04) + aPhase * 10.0;
    p.y = mod(p.y + t * 1.2 + 6.0, 12.0) - 6.0;
    p.x += sin(t * 2.0 + aPhase * 7.0) * 0.35;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_PointSize = aSize * uPixel / -mv.z;
    vHue = aHue; vA = smoothstep(-6.0, -4.5, p.y) * smoothstep(6.0, 4.0, p.y);
    gl_Position = projectionMatrix * mv;
  }
`;
export const sporeFrag = /* glsl */ `
  precision highp float;
  varying float vHue; varying float vA;
  ${PALETTE}
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(pal(vHue) * a * a * vA, 1.0);
  }
`;

// ---------- the portal: a ragged aperture opening onto a tunnel ----------
export const portalVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
export const portalFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uOpen, uZoom, uFlash, uAspect;
  uniform vec2 uCenter;
  ${NOISE}
  // the road world's colours: teal fog, the beacon's cyan, a trace of lamp amber
  const vec3 P_DEEP  = vec3(0.020, 0.075, 0.110);
  const vec3 P_TEAL  = vec3(0.060, 0.330, 0.400);
  const vec3 P_CYAN  = vec3(0.450, 0.880, 1.000);
  const vec3 P_ICE   = vec3(0.900, 0.975, 1.000);
  const vec3 P_AMBER = vec3(1.000, 0.700, 0.330);
  vec3 tunnel(vec2 p) {
    float r = length(p);
    float a = atan(p.y, p.x) / 6.28318;
    float z = 0.42 / (r + 0.03) + uTime * (0.5 + uZoom * 3.2);
    float w = fbm(vec2(a * 6.0 + z * 0.15, z * 0.35));
    float spiral = a + z * 0.06 + w * 0.35;
    float bands = 0.5 + 0.5 * sin(z * 5.0 + w * 6.0);
    float ribs = smoothstep(0.78, 1.0, sin(spiral * 6.28318 * 7.0));
    // dark teal walls, cyan ribs, and a lamp's amber only as the odd spark
    vec3 col = mix(P_DEEP, P_TEAL, 0.5 + 0.5 * sin(z * 0.9 + w * 3.0));
    col *= 0.45 + 0.9 * bands;
    col = mix(col, P_CYAN * 0.9, ribs * 0.7);
    col += P_AMBER * smoothstep(0.93, 1.0, sin(z * 2.3 + spiral * 6.28318 * 3.0)) * 0.4;
    col *= smoothstep(0.0, 0.25, r) * 0.7 + 0.3;        // the far end is a glow, not a hole
    return col;
  }
  void main() {
    vec2 p = (vUv - uCenter) * vec2(uAspect, 1.0);
    float r = length(p);
    float a = atan(p.y, p.x);
    // a ragged, breathing aperture rather than a clean circle
    float edge = uOpen * 1.15 * (1.0 + 0.22 * (fbm(vec2(a * 2.5, uTime * 0.6)) - 0.5) + 0.06 * sin(a * 9.0 + uTime * 3.0));
    float inside = smoothstep(edge, edge - 0.03, r);
    vec3 col = tunnel(p);
    col += P_ICE * exp(-r * 7.0) * (0.25 + uZoom);                              // light at the end
    float rim = exp(-abs(r - edge) * 55.0) * step(0.001, uOpen);
    col += mix(P_CYAN, P_ICE, 0.5 + 0.5 * sin(a * 3.0 + uTime * 0.8)) * rim * 1.2;
    col = mix(col, vec3(0.80, 0.96, 1.0), uFlash);
    float alpha = clamp(inside + rim + uFlash, 0.0, 1.0);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// ---------- the mirror in the footer: cracked glass that shows somewhere else (js/mirror.js) ----------
// Not a reflection of the forest: the road world's teal fog and beacon light, far off and dim, drifting behind the
// glass. Each shard of the crack map (B channel) shifts it a little, like broken glass. uGlow lights the fractures
// (R lines, G halo), which move like slow lightning: they writhe, light runs outward along them, and one more bolt
// wanders around the glass. It never flashes: brightness only swells and fades. uRipple sends rings out from uRippleAt; uDive (the click) swirls it into the portal's tunnel.
export const mirrorVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const mirrorFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uGlow, uRipple, uDive;
  uniform vec2 uRippleAt;
  uniform sampler2D uCracks;
  ${NOISE}
  const vec3 P_DEEP  = vec3(0.020, 0.075, 0.110);
  const vec3 P_TEAL  = vec3(0.060, 0.330, 0.400);
  const vec3 P_CYAN  = vec3(0.450, 0.880, 1.000);
  const vec3 P_ICE   = vec3(0.900, 0.975, 1.000);
  const vec3 P_AMBER = vec3(1.000, 0.700, 0.330);
  vec3 elsewhere(vec2 p, float t, float zoom) {   // the portal's tunnel (portalFrag), seen from far away
    float r = length(p);
    float a = atan(p.y, p.x) / 6.28318;
    float z = 0.42 / (r + 0.03) + t * (0.5 + zoom * 3.2);
    float w = fbm(vec2(a * 6.0 + z * 0.15, z * 0.35));
    float spiral = a + z * 0.06 + w * 0.35;
    float bands = 0.5 + 0.5 * sin(z * 5.0 + w * 6.0);
    float ribs = smoothstep(0.78, 1.0, sin(spiral * 6.28318 * 7.0));
    vec3 col = mix(P_DEEP, P_TEAL, 0.5 + 0.5 * sin(z * 0.9 + w * 3.0));
    col *= 0.45 + 0.9 * bands;
    col = mix(col, P_CYAN * 0.9, ribs * 0.7);
    col += P_AMBER * smoothstep(0.93, 1.0, sin(z * 2.3 + spiral * 6.28318 * 3.0)) * 0.4;
    col *= smoothstep(0.0, 0.25, r) * 0.7 + 0.3;
    return col;
  }
  const vec2 STRUCK = vec2(0.36, 0.40);           // where the glass was hit: every crack starts here
  // a bolt from there to the rim: how close a point is to it, its path bent by noise that keeps changing
  float bolt(vec2 q, float ang, float seed) {
    vec2 dir = vec2(cos(ang), sin(ang));
    float along = dot(q, dir), side = dot(q, vec2(-dir.y, dir.x));
    float bend = (fbm(vec2(along * 7.0 - uTime * 0.7, seed + uTime * 0.35)) - 0.48) * 0.34 * smoothstep(0.0, 0.16, along);
    float jag = (vnoise(vec2(along * 46.0, seed * 3.0 + uTime * 1.6)) - 0.5) * 0.022;
    float d = abs(side - bend - jag);
    return (exp(-d * 240.0) + 0.22 * exp(-d * 38.0)) * smoothstep(-0.01, 0.02, along) * smoothstep(0.62, 0.2, along);
  }
  void main() {
    vec2 c = vUv - 0.5;
    float rim = length(c * 2.0);                         // 0 at the centre, 1 at the frame
    vec2 q = vUv - STRUCK;
    float far = length(q);
    // the cracks writhe, more the further they are from where the glass was hit
    vec2 sway = vec2(fbm(vUv * 5.0 + vec2(uTime * 0.42, 3.1)), fbm(vUv * 5.0 + vec2(7.7, -uTime * 0.38))) - 0.48;
    sway += (vec2(vnoise(vUv * 24.0 + uTime * 1.3), vnoise(vUv * 24.0 + 40.0 - uTime * 1.2)) - 0.5) * 0.16;
    sway *= smoothstep(0.02, 0.32, far) * (0.10 + 0.07 * uGlow);
    vec4 ck = vec4(texture2D(uCracks, vUv + sway).rg, texture2D(uCracks, vUv).b, 1.0);   // the shards themselves stay put
    // light running outward, and branches that swell and fade in turn
    float a0 = atan(q.y, q.x);
    float run = pow(0.5 + 0.5 * sin(far * 19.0 - uTime * 2.6 + sin(a0 * 3.0) * 1.7), 3.0);
    float turn = smoothstep(0.25, 0.7, vnoise(vec2(a0 * 1.7 + 9.0, uTime * 0.5)));
    float live = 0.42 + 0.45 * turn + 0.75 * run;
    // rings spreading from the finger or cursor
    vec2 d = vUv - uRippleAt;
    float dist = length(d);
    float wave = sin(dist * 70.0 - uTime * 7.0) * exp(-dist * 5.0) * uRipple;
    vec2 uv = c + normalize(d + 1e-5) * wave * 0.014;
    // the dive: everything starts to turn around the centre and fall inward
    float ang = uDive * uDive * 2.2 * (1.0 - rim * 0.6);
    uv = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * uv;
    // broken glass: every shard shows the other place a little off
    uv += (ck.b - 0.5) * vec2(0.035, 0.025) * (1.0 - uDive);
    vec2 p = uv * vec2(1.4, 2.0) * (1.25 - uDive * 0.9);
    float t = uTime * (0.06 + uDive * 0.9);
    vec3 col = elsewhere(p, t, uDive);
    col *= mix(0.28 + 0.1 * uGlow, 1.0, uDive);          // far off and dim at rest
    col += P_TEAL * 0.08 * fbm(uv * 5.0 + uTime * 0.05);  // a breath of mist on the glass
    col *= mix(smoothstep(1.08, 0.45, rim) * 0.85 + 0.15, 1.0, uDive);   // darker toward the old silvering at the rim
    // the fractures: thin lines of cold light, with a soft halo that swells when it wakes
    float g = uGlow * (1.0 - uDive * 0.5);
    col = mix(col, col * 0.55, ck.r * 0.6);
    col += P_CYAN * (ck.r * (0.55 + 1.6 * g) + ck.g * (0.10 + 0.55 * g)) * live;
    col += P_ICE * ck.r * g * (0.2 + 0.5 * run);
    float b = bolt(q, uTime * 0.23, 2.0) * (0.55 + 0.45 * sin(uTime * 0.9)) + bolt(q, 2.6 - uTime * 0.17, 17.0) * (0.55 + 0.45 * sin(uTime * 0.7 + 2.0));
    col += (P_CYAN * 0.8 + P_ICE * 0.3) * b * (0.35 + 0.9 * g) * (1.0 - uDive);
    col += P_ICE * exp(-length(p) * 3.5) * uDive * uDive * 0.6;
    gl_FragColor = vec4(col, 1.0);
  }
`;
