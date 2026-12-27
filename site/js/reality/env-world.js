// The other side: a long, empty road in the rain, its tall road lights running through the whole spectrum
// toward a vast glowing shape in a misty valley, a shape that keeps changing its mind about what it is.
// Geometry is modelled in Blender (world_build.py -> site/assets/world/*.glb + world.json); here it's lit
// by original shaders, given weather, and filmed by a camera that walks an authored path at eye height
// (driven by scroll on the work page).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import {
  worldVert, worldFrag, groundVert, groundFrag, haloVert, haloFrag, beaconVert, beaconFrag, beaconGlowFrag,
  quadVert, skyVert, skyFrag, holoVert, holoFrag, rainVert, rainFrag, mistVert, mistFrag, LensShader,
  GodRayShader, coneVert, coneFrag, splashVert, splashFrag,
} from './world-shaders.js';
import { asset } from '../i18n.js';

const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/';
const HEAD = new THREE.Vector3(2.49, 8.5, 0);   // a road light's emitter, in the lamp's own space (world_build.py)

/** The shader palette (shaders.js pal()), in JS: light pools take the colour of the lamp that casts them. */
const PAL = [[0.482, 0.173, 1.0], [1.0, 0.169, 0.839], [1.0, 0.478, 0.102], [0.714, 1.0, 0.18], [0.18, 0.949, 1.0]];
function palette(h) {
  if (h > 0.985) return [0.9, 0.95, 1.0];
  const x = (((h % 1) + 1) % 1) * 5, i = Math.floor(x), t = x - i, s = t * t * (3 - 2 * t);
  const a = PAL[i % 5], b = PAL[(i + 1) % 5];
  return a.map((v, k) => v + (b[k] - v) * s);
}
const css = (h) => `rgb(${palette(h).map((v) => Math.round(v * 255)).join(',')})`;

/** A portrait hologram for a doorway: the project's real title, set large. */
function doorTexture(title, sub, hue, cta = 'STEP THROUGH') {
  const c = document.createElement('canvas');
  c.width = 576; c.height = 1024;
  const g = c.getContext('2d');
  const tint = css(hue);
  g.fillStyle = '#03070c'; g.fillRect(0, 0, c.width, c.height);
  const grad = g.createLinearGradient(0, c.height, 0, 0);
  grad.addColorStop(0, tint.replace('rgb', 'rgba').replace(')', ',.28)')); grad.addColorStop(0.6, 'rgba(3,7,12,0)');
  g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = tint; g.font = '500 24px Manrope, system-ui, sans-serif';
  g.fillText(sub.toUpperCase(), 48, 96);
  g.fillRect(48, 116, 60, 3);
  g.fillStyle = '#ffffff'; g.font = '360 78px Manrope, system-ui, sans-serif';
  const words = title.split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (g.measureText(t).width > c.width - 96 && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line);
  lines.slice(0, 5).forEach((l, i) => g.fillText(l, 48, 230 + i * 88));
  g.fillStyle = tint; g.font = '500 24px Manrope, system-ui, sans-serif';
  g.fillText(`${cta}  →`, 48, c.height - 72);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Light shafts: traced at a quarter of the resolution (they're soft anyway), then added onto the frame. */
class RaysPass extends Pass {
  constructor() {
    super();
    this.uniforms = THREE.UniformsUtils.clone(GodRayShader.uniforms);
    this.uniforms.uSun.value = new THREE.Vector2(0.5, 0.5);
    this.target = new THREE.WebGLRenderTarget(1, 1);
    this.trace = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: GodRayShader.vertexShader, fragmentShader: GodRayShader.fragmentShader }));
    this.add = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tBase: { value: null }, tRays: { value: this.target.texture } },
      vertexShader: GodRayShader.vertexShader,
      fragmentShader: 'uniform sampler2D tBase, tRays; varying vec2 vUv; void main() { vec4 b = texture2D(tBase, vUv); gl_FragColor = vec4(b.rgb + texture2D(tRays, vUv).rgb, b.a); }',
    }));
  }
  setSize(w, h) { this.target.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); }
  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.target);
    this.trace.render(renderer);
    this.add.material.uniforms.tBase.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.add.render(renderer);
  }
  dispose() { this.target.dispose(); this.trace.dispose(); this.add.dispose(); this.trace.material.dispose(); this.add.material.dispose(); }
}

/** Edge lists of the shapes the beacon moves between (unit radius). */
function solids() {
  const phi = (1 + Math.sqrt(5)) / 2;
  const sets = {
    cube: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
    octahedron: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    dodecahedron: [
      ...[[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
      ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[0, a / phi, b * phi], [a / phi, b * phi, 0], [a * phi, 0, b / phi]])),
    ],
    tetrahedron: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  };
  const order = ['cube', 'octahedron', 'dodecahedron', 'tetrahedron'];
  return order.map((name) => {
    const v = sets[name].map((p) => new THREE.Vector3(...p).normalize());
    let min = Infinity;
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) min = Math.min(min, v[i].distanceTo(v[j]));
    const edges = [];
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (v[i].distanceTo(v[j]) < min * 1.01) edges.push([v[i], v[j]]);
    return { name, edges };
  });
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {{ mobile: boolean, lowEnd: boolean, startAt?: number, projects: {title:string, sub:string, href:string, cta?:string}[], onOpen: (href:string)=>void, onDiscover: (id:string)=>void }} opts
 */
export async function createWorld(renderer, { mobile, lowEnd, startAt = 0, projects = [], onOpen, onDiscover }) {
  const base = asset('world/');
  const loader = new GLTFLoader();
  const draco = new DRACOLoader(); draco.setDecoderPath(DRACO); loader.setDRACOLoader(draco);
  // surface textures (world_textures.py): colour + roughness, normal + AO; phones get the 512 px set
  const texLoader = new THREE.TextureLoader();
  const aniso = mobile ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loadTex = (file) => texLoader.loadAsync(`${base}tex/${file}${mobile ? '-m' : ''}.webp`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;   // values stay raw (NoColorSpace): the shader linearises the colour itself
    return t;
  });
  const SETS = { Conc: 'concrete', Rock: 'rock', Metal: 'metal', Asph: 'asphalt' };
  const texU = {};
  const [layout, gV, gP] = await Promise.all([
    fetch(`${base}world.json`).then((r) => r.json()),
    loader.loadAsync(`${base}valley.glb`), loader.loadAsync(`${base}props.glb`),
    ...Object.entries(SETS).flatMap(([k, f]) => ['c', 'n'].map((m) => loadTex(`${f}_${m}`).then((t) => { texU[`t${k}${m.toUpperCase()}`] = { value: t }; }))),
  ]).finally(() => draco.dispose());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 70 : 55, 1, 0.1, 4000);
  const disposables = [];
  const track = (x) => { disposables.push(x); return x; };
  for (const u of Object.values(texU)) track(u.value);

  // ---- shared uniforms: mist, light pools, the beacon as key light ----
  const B = layout.beacon;
  const beaconPos = new THREE.Vector3(B.x, B.y, B.z);
  const beaconCol = new THREE.Vector3(...[0.45, 0.88, 1.0].map((v) => Math.pow(v, 2.2) * 1.3));
  const fogU = {
    uFogA: { value: new THREE.Color(0.16, 0.3, 0.36) },
    uFogB: { value: new THREE.Color(0.04, 0.08, 0.16) },
    uFogDensity: { value: 0.0019 },
  };
  const MAX_LIGHTS = 8;   // must match MAX_LIGHTS in world-shaders.js
  const lightU = {
    uLightPos: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) },
    uLightCol: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
    uLightCount: { value: 0 },
    uBeacon: { value: beaconPos },
    uBeaconCol: { value: beaconCol },
  };
  // [x, y, z, hue, radius (< 0: a road light shining down), flicker]. Road lights come first, in the order of the
  // lamps that aren't dead, so each can follow its lamp's brightness (glow).
  const lit = layout.lamps.map((l, i) => i).filter((i) => layout.lamps[i].state !== 2);
  const lights = layout.lights.map(([x, y, z, hue, r], i) => ({
    p: new THREE.Vector3(x, y, z), c: new THREE.Vector3(...palette(hue).map((v) => Math.pow(v, 2.2) * (r < 0 ? 7.5 : 4.5))), r, d: 0,
    lamp: r < 0 ? lit[i] : -1,
  }));
  const lampGlow = new Float32Array(layout.lamps.length).fill(1);   // each lamp's brightness this frame
  const shared = { uTime: { value: 0 }, uStrange: { value: 0 }, ...fogU, ...lightU, ...texU };
  const worldMat = track(new THREE.ShaderMaterial({ vertexShader: worldVert, fragmentShader: worldFrag, uniforms: shared }));

  const meshes = {};
  for (const g of [gV, gP]) {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry;
      if (geo.getAttribute('color')) geo.setAttribute('aCol', geo.getAttribute('color'));
      meshes[o.name] = geo;
      track(geo);
    });
  }
  const add = (name, y = 0) => {
    const m = new THREE.Mesh(meshes[name], worldMat);
    m.position.y = y;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  add('Valley', -0.15);                       // a hair below the road, so the wet ground covers the flat corridor
  const figures = add('Figures');
  figures.position.set(layout.figures.x, 0, layout.figures.z);
  // modelled facing Blender +Y, which glTF turns into -Z: already looking toward the beacon

  // ---- instanced props with a colour each (aTint = hue + 1) ----
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const tinted = (name, items, extra = {}) => {
    const g = meshes[name].clone(); track(g);
    for (const [k, a] of Object.entries(extra)) g.setAttribute(k, a);
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(items.map((it) => it.hue + 1)), 1));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(items.map((_, i) => i * 7.31)), 1));
    const im = new THREE.InstancedMesh(g, worldMat, items.length);
    items.forEach((it, i) => {
      e.set(0, THREE.MathUtils.degToRad(it.ry || 0), THREE.MathUtils.degToRad(it.tilt || 0), 'YXZ'); q.setFromEuler(e);   // turned, then leaning a touch
      m4.compose(new THREE.Vector3(it.x, 0, it.z), q, one);
      im.setMatrixAt(i, m4);
    });
    im.frustumCulled = false;
    scene.add(im);
    return im;
  };
  const glowAttr = new THREE.InstancedBufferAttribute(lampGlow, 1).setUsage(THREE.DynamicDrawUsage);
  const lampMesh = tinted('Lamp', layout.lamps, { aGlow: glowAttr });
  // where each lamp's emitter actually is (after its turn and lean): the halos and light cones hang from it
  const heads = layout.lamps.map((_, i) => { lampMesh.getMatrixAt(i, m4); return HEAD.clone().applyMatrix4(m4); });
  tinted('Door', layout.doors);   // modelled facing Blender -Y = web +Z: toward the approaching camera
  // ---- the glow of each road light in the wet air ----
  const halos = (() => {
    const items = layout.lamps.map((l, i) => [heads[i].x, heads[i].y - 0.05, heads[i].z, l.hue, 9.0]);   // (doors glow on their own)
    const g = track(new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.slice(0, 3))), 3));
    g.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(items.map((i) => i[3])), 1));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(items.map((i) => i[4])), 1));
    g.setAttribute('aGlow', glowAttr);
    g.instanceCount = items.length;
    const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({
      vertexShader: haloVert, fragmentShader: haloFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  })();

  // ---- light falling from each head through the wet air: a wide bell, rain streaking through it ----
  const cones = (() => {
    const bell = new THREE.CylinderGeometry(0.4, 5.0, 8.4, 32, 1, true);
    bell.translate(0, -4.2, 0);                                   // top at the head, the wide end on the road
    const g = track(new THREE.InstancedBufferGeometry().copy(bell));
    bell.dispose();
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(heads.flatMap((h) => [h.x, h.y, h.z])), 3));
    g.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(layout.lamps.map((l) => l.hue)), 1));
    g.setAttribute('aGlow', glowAttr);
    g.instanceCount = layout.lamps.length;
    const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({
      vertexShader: coneVert, fragmentShader: coneFrag, uniforms: { uTime: shared.uTime, ...fogU },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  })();

  // ---- the doorways: holograms of the Lab's explorations ----
  const pickables = [];
  const screens = layout.doors.map((d, k) => {
    const p = projects[k] || { title: ['Signal', 'Static', 'Afterglow'][k], sub: 'Doorway', href: '' };
    const mat = track(new THREE.ShaderMaterial({
      vertexShader: holoVert, fragmentShader: holoFrag,
      uniforms: { uTex: { value: track(doorTexture(p.title, p.sub, d.hue, p.cta)) }, uTime: shared.uTime, uHover: { value: 0 }, uHue: { value: d.hue }, ...fogU },
    }));
    const s = new THREE.Mesh(meshes.DoorScreen, mat);
    s.position.set(d.x, 0, d.z);
    s.rotation.y = THREE.MathUtils.degToRad(d.ry);
    s.userData = { kind: 'door', href: p.href, target: 0 };
    scene.add(s);
    pickables.push(s);
    return s;
  });

  // ---- the beacon: glowing tubes re-routing between solids ----
  const shapes = solids();
  const EDGES = 30;
  const tube = track(new THREE.CylinderGeometry(1, 1, 1, 8, 1, false));
  const beaconU = { uBeaconCol: { value: beaconCol }, uPulse: { value: 1 } };
  const beaconMat = track(new THREE.ShaderMaterial({ vertexShader: beaconVert, fragmentShader: beaconFrag, uniforms: beaconU }));
  const beacon = new THREE.Group();
  beacon.position.copy(beaconPos);
  const outer = new THREE.InstancedMesh(tube, beaconMat, EDGES);
  const inner = new THREE.InstancedMesh(tube, beaconMat, EDGES);
  outer.frustumCulled = inner.frustumCulled = false;
  beacon.add(outer, inner);
  scene.add(beacon);
  const glow = new THREE.Mesh(track(new THREE.PlaneGeometry(B.r * 7, B.r * 7)), track(new THREE.ShaderMaterial({
    vertexShader: quadVert, fragmentShader: beaconGlowFrag, uniforms: beaconU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  glow.position.copy(beaconPos);
  scene.add(glow);
  outer.userData = { kind: 'beacon' };
  pickables.push(outer, figures);
  figures.userData = { kind: 'find', id: 'figures' };
  let shapeA = 0, shapeB = 1, morph = 0, morphClock = 0;
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), dir = new THREE.Vector3(), mid = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const placeEdges = (im, radius, thick, tA, tB, mt) => {
    const A = shapes[tA].edges, Bs = shapes[tB].edges;
    for (let i = 0; i < EDGES; i++) {
      const ea = A[i % A.length], eb = Bs[i % Bs.length];
      pa.copy(ea[0]).lerp(eb[0], mt).multiplyScalar(radius);
      pb.copy(ea[1]).lerp(eb[1], mt).multiplyScalar(radius);
      dir.subVectors(pb, pa);
      const len = Math.max(dir.length(), 0.001);
      q.setFromUnitVectors(up, dir.normalize());
      mid.addVectors(pa, pb).multiplyScalar(0.5);
      m4.compose(mid, q, new THREE.Vector3(thick, len, thick));
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  const nextShape = () => { shapeA = shapeB; shapeB = (shapeB + 1) % shapes.length; morph = 0; morphClock = 0; };

  // ---- sky ----
  const skyU = { uBeaconDir: { value: new THREE.Vector3() }, uTime: shared.uTime };
  const dome = new THREE.Mesh(track(new THREE.SphereGeometry(3000, 32, 16)), track(new THREE.ShaderMaterial({
    vertexShader: skyVert, fragmentShader: skyFrag, uniforms: { ...skyU, ...fogU }, side: THREE.BackSide, depthWrite: false,
  })));
  dome.renderOrder = -20;
  scene.add(dome);

  // ---- the ground: Reflector-wet where the hardware allows ----
  const mirror = !mobile && !lowEnd;
  const groundGeo = track(new THREE.PlaneGeometry(420, 1900));
  const groundShader = {
    name: 'WetGround',
    uniforms: {
      color: { value: new THREE.Color(1, 1, 1) }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() },
      uTime: shared.uTime, uHasMirror: { value: mirror ? 1 : 0 }, ...fogU, ...lightU,
    },
    vertexShader: groundVert, fragmentShader: groundFrag,
  };
  const ground = mirror
    ? new Reflector(groundGeo, { shader: groundShader, clipBias: 0.003, textureWidth: Math.round(innerWidth * 0.25), textureHeight: Math.round(innerHeight * 0.25) })
    : new THREE.Mesh(groundGeo, track(new THREE.ShaderMaterial(groundShader)));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -900);
  scene.add(ground);
  Object.assign(ground.material.uniforms, lightU, fogU, texU);
  if (mirror) {   // the reflection skips the light in the air and the splashes: costly to draw twice, barely seen
    const before = ground.onBeforeRender;
    ground.onBeforeRender = function (...a) {
      const skip = [cones, splashes];
      skip.forEach((o) => { o.visible = false; });
      try { before.apply(this, a); } finally { skip.forEach((o) => { o.visible = true; }); }
    };
  }   // the Reflector clones uniforms (and would copy the textures)

  // ---- mist ----
  const mists = [[-260, 80, 2400, 0.4], [-430, 90, 2400, 0.36], [-640, 100, 2400, 0.34], [-930, 120, 2600, 0.3]].map(([z, y, w, a], i) => {
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, y * 2.4)), track(new THREE.ShaderMaterial({
      vertexShader: mistVert, fragmentShader: mistFrag, transparent: true, depthWrite: false,
      uniforms: { uTime: shared.uTime, uSeed: { value: i * 3.7 }, uAlpha: { value: mobile ? a * 0.8 : a }, ...fogU },
    })));
    m.position.set(0, y, z);
    scene.add(m);
    return m;
  });

  // ---- rain: fine streaks all the way along the road, lit only by the light they fall through ----
  const drops = mobile ? 1000 : 3000;
  const RAIN_BOX = 30;
  const rainGeo = track(new THREE.InstancedBufferGeometry());
  rainGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, -1, 0.5, 0], 3));
  rainGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const off = new Float32Array(drops * 3), spd = new Float32Array(drops);
  for (let i = 0; i < drops; i++) { off.set([Math.random() * RAIN_BOX, Math.random() * 22, Math.random() * RAIN_BOX], i * 3); spd[i] = 7.5 + Math.random() * 2.5; }
  rainGeo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3));
  rainGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(spd, 1));
  rainGeo.instanceCount = drops;
  const rainU = {
    uTime: shared.uTime, uCam: { value: new THREE.Vector3() }, uRain: { value: 1 }, uBox: { value: RAIN_BOX },
    uWind: { value: new THREE.Vector2(-0.35, 0.15) }, uPx: { value: 0.002 }, ...lightU, ...fogU,
  };
  const rain = new THREE.Mesh(rainGeo, track(new THREE.ShaderMaterial({
    vertexShader: rainVert, fragmentShader: rainFrag, uniforms: rainU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  rain.frustumCulled = false;
  scene.add(rain);
  // splashes on the road around you
  const splashGeo = track(new THREE.BufferGeometry());
  const nSplash = mobile ? 250 : 600;
  splashGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nSplash * 3), 3));
  splashGeo.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(nSplash).map((_, i) => i + 1), 1));
  const splashU = { uTime: shared.uTime, uCam: rainU.uCam, uPx: { value: 800 }, ...lightU, ...fogU };
  const splashes = new THREE.Points(splashGeo, track(new THREE.ShaderMaterial({
    vertexShader: splashVert, fragmentShader: splashFrag, uniforms: splashU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  splashes.frustumCulled = false;
  scene.add(splashes);

  // ---- camera path (authored in world.json) ----
  const cp = layout.camera;
  const posCurve = new THREE.CatmullRomCurve3(cp.map((c) => new THREE.Vector3(...c.pos)), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(cp.map((c) => new THREE.Vector3(...c.look)), false, 'centripetal');
  const stop = 1 / (cp.length - 1);
  let progress = startAt, progressTarget = startAt;
  const pointer = new THREE.Vector2(), sway = new THREE.Vector2();
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

  // ---- post-processing ----
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null, aoPass = false;
  const noAO = [rain, splashes, halos, ...mists, dome, glow, beacon, cones];
  if (!mobile && !lowEnd) {
    gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    gtao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.4, thickness: 1.5, scale: 1.2 });
    gtao.blendIntensity = 0.8;
    const render = gtao.render.bind(gtao);
    gtao.render = (...args) => {
      const vis = noAO.map((o) => o.visible);
      noAO.forEach((o) => { o.visible = false; });
      aoPass = true;
      try { render(...args); } finally { aoPass = false; noAO.forEach((o, i) => { o.visible = vis[i]; }); }
    };
    if (mirror) {
      const before = ground.onBeforeRender;
      ground.onBeforeRender = function (...a) { if (!aoPass) before.apply(this, a); };
    }
    gtao.enabled = false;   // ~20 ms on a laptop's built-in graphics: only switched on once frames prove there's room (upgrade)
    composer.addPass(gtao);
  }
  // light shafts from the beacon (desktop; the first thing dropped if frames run slow)
  const rays = mobile || lowEnd ? null : new RaysPass();
  if (rays) composer.addPass(rays);
  const sun = new THREE.Vector3();
  const bloom = lowEnd ? null : new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.7, 0.6, 0.82);
  if (bloom) composer.addPass(bloom);
  const lens = new ShaderPass(LensShader);
  composer.addPass(lens);
  composer.addPass(new OutputPass());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // ---- picking ----
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2(-9, -9);
  let hovered = null, hoverBeacon = false, flash = 0;
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object : null;
  };
  // the whole shape is grabbable, not only its thin edges: anywhere inside its on-screen circle
  const bp = new THREE.Vector3();
  const overBeacon = () => {
    bp.copy(beaconPos).project(camera);
    if (bp.z > 1) return false;
    const r = (B.r * 1.1) / (camPos.distanceTo(beaconPos) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    return Math.hypot((ndc.x - bp.x) * camera.aspect, ndc.y - bp.y) < r;
  };
  const CONTENT = 'a, button, input, select, .lab-panel, .lab-intro-in, .lab-interlude, .lab-end, .lab-head, .lab-chapter, .topbar, .reality-back';
  // a see-through block (a heading box that is wider than its words) is not "over content" where it holds no text,
  // so the beacon stays reachable behind the big headings
  const emptySpace = (el, x, y) => {
    if (getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)') return false;
    const r = document.createRange();
    r.selectNodeContents(el);
    for (const b of r.getClientRects()) if (x >= b.left - 6 && x <= b.right + 6 && y >= b.top - 6 && y <= b.bottom + 6) return false;
    return true;
  };
  const overContent = (el, ev) => {
    if (!el || !el.closest || !el.closest(CONTENT)) return false;
    if (!ev || el.closest('a, button, input, .topbar, .reality-back')) return true;
    return !emptySpace(el, ev.clientX, ev.clientY);
  };
  const onMove = (ev) => {
    pointer.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    if (overContent(ev.target, ev)) { ndc.set(-9, -9); return; }
    ndc.copy(pointer);
  };
  // drag the beacon to spin it: it follows the pointer with an ease-in, then glides to a stop (ease-out)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spin = { on: false, x: 0, y: 0, moved: 0, pendX: 0, pendY: 0, velX: 0, velY: 0, held: 0, noClick: false };
  const userSpin = new THREE.Quaternion(), autoQ = new THREE.Quaternion(), dq = new THREE.Quaternion(), autoE = new THREE.Euler();
  const axRight = new THREE.Vector3(), axUp = new THREE.Vector3();
  const onDown = (ev) => {
    if (calm || ev.button > 0 || overContent(ev.target, ev)) return;
    ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    if (!overBeacon()) return;
    Object.assign(spin, { on: true, x: ev.clientX, y: ev.clientY, moved: 0, pendX: 0, pendY: 0 });
    document.documentElement.style.cursor = 'grabbing';
  };
  const onDrag = (ev) => {
    if (!spin.on) return;
    const dx = ev.clientX - spin.x, dy = ev.clientY - spin.y;
    spin.x = ev.clientX; spin.y = ev.clientY;
    spin.moved += Math.abs(dx) + Math.abs(dy);
    spin.pendX += dx * 0.011; spin.pendY += dy * 0.011;
  };
  const onUp = () => {
    if (!spin.on) return;
    spin.on = false;
    spin.noClick = spin.moved > 6;                  // a real drag is not a click
    document.documentElement.style.cursor = hoverBeacon ? 'grab' : hovered ? 'pointer' : '';
  };
  const onClick = (ev) => {
    if (spin.noClick) { spin.noClick = false; return; }
    if (overContent(ev.target, ev)) return;
    ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    const o = pick();
    if (!o) return;
    const d = o.userData;
    if (d.kind === 'door' && d.href) onOpen?.(d.href);
    else if (d.kind === 'beacon') { nextShape(); onDiscover?.(`beacon-${shapes[shapeB].name}`); flash = 1; }
    else if (d.kind === 'find') { onDiscover?.(d.id); flash = 1; }
  };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointermove', onDrag, { passive: true });
  addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  addEventListener('click', onClick);

  let w = innerWidth, h = innerHeight, scale = 1, basePixelRatio = 1, raysOn = true, aoTried = false;
  const fwd = new THREE.Vector3(), focus = new THREE.Vector3();
  return {
    get camera() { return camera; },
    get scene() { return scene; },
    resize(width, height, ratio) {
      w = width; h = height;
      camera.aspect = w / h;
      camera.fov = w / h < 1 ? 70 : 55;
      camera.updateProjectionMatrix();
      basePixelRatio = ratio;
      composer.setPixelRatio(ratio * scale);
      gtao?.setSize(w, h);
      composer.setSize(w, h);
      rainU.uPx.value = 1.3 / (h * ratio);                         // a streak about a pixel wide (NDC units)
      splashU.uPx.value = h * ratio / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));   // metres -> pixels at 1 m
      if (bloom) bloom.resolution.set(w / 2, h / 2);
    },
    /** 0..1 along the authored camera path */
    setProgress(p) { if (Number.isFinite(p)) progressTarget = Math.max(0, Math.min(1, p)); },
    /** homepage: from where the valley opens, a few steps down the lamp road as you scroll */
    setDepth(d) { if (Number.isFinite(d)) progressTarget = stop + Math.max(0, Math.min(1, d)) * stop * 0.5; },
    setStrange(s) { shared.uStrange.value = s; },
    update(t, dt) {
      shared.uTime.value = t;
      ground.material.uniforms.uTime.value = t;
      lens.uniforms.uTime.value = t;
      // camera
      progress += (progressTarget - progress) * (1 - Math.pow(0.05, dt));
      if (!Number.isFinite(progress)) progress = progressTarget;
      progress = Math.min(1, Math.max(0, progress));
      sway.lerp(pointer, 1 - Math.pow(0.1, dt));
      posCurve.getPoint(progress, camPos);
      lookCurve.getPoint(progress, camLook);
      camPos.x += sway.x * 0.35; camPos.y += sway.y * 0.15 + Math.sin(t * 1.6) * 0.012;   // a breath, not a bob
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      dome.position.copy(camPos);
      skyU.uBeaconDir.value.subVectors(beaconPos, camPos).normalize();
      rainU.uCam.value.copy(camPos);
      // the road lights: most burn steady; a failing driver stutters in bursts; the dead one stays dark
      layout.lamps.forEach((l, i) => {
        lampGlow[i] = l.state === 2 ? 0 : l.state === 1 && Math.sin(t * 0.9 + i * 2.1) > 0.55 ? (Math.random() < 0.55 ? 0.08 : 1) : 1;
      });
      glowAttr.needsUpdate = true;
      // the nearest lights to where we're looking
      camera.getWorldDirection(fwd);
      focus.copy(camPos).addScaledVector(fwd, 30);
      for (const l of lights) l.d = l.p.distanceToSquared(focus) / (l.r * l.r);
      lights.sort((a, b) => a.d - b.d);
      const n = Math.min(MAX_LIGHTS, lights.length);
      for (let i = 0; i < n; i++) {
        const L = lights[i];
        lightU.uLightPos.value[i].set(L.p.x, L.p.y, L.p.z, L.r);
        lightU.uLightCol.value[i].copy(L.c).multiplyScalar(L.lamp >= 0 ? lampGlow[L.lamp] : 1);
      }
      lightU.uLightCount.value = n;
      // the beacon turns, breathes and re-forms
      morphClock += dt;
      if (morphClock > 9) morph = Math.min(1, morph + dt / 3.5);
      if (morph >= 1 && morphClock > 13) { nextShape(); }
      const mt = morph * morph * (3 - 2 * morph);
      placeEdges(outer, B.r, 0.9, shapeA, shapeB, mt);
      const strange = shared.uStrange.value;
      inner.visible = strange > 0.3;
      if (inner.visible) placeEdges(inner, B.r * 0.42, 0.6, shapeB, shapeA, mt);
      // the slow idle turn, with whatever the visitor has spun on top of it (turned about the screen's own axes)
      autoQ.setFromEuler(autoE.set(Math.sin(t * 0.07) * 0.3, t * 0.09, Math.cos(t * 0.05) * 0.2));
      camera.updateMatrixWorld();
      axRight.setFromMatrixColumn(camera.matrixWorld, 0); axUp.setFromMatrixColumn(camera.matrixWorld, 1);
      let aX = 0, aY = 0;                                      // radians this frame
      const f = 1 - Math.pow(0.0004, dt);                      // ease-in: the shape trails the pointer a little
      if (spin.pendX || spin.pendY) {
        aX = spin.pendX * f; aY = spin.pendY * f;
        spin.pendX -= aX; spin.pendY -= aY;
        if (Math.abs(spin.pendX) + Math.abs(spin.pendY) < 1e-4) spin.pendX = spin.pendY = 0;
        const k = Math.min(1, dt * 14);                         // keep the speed it is moving at, to carry on after release
        spin.velX += (aX / Math.max(dt, 1e-3) - spin.velX) * k; spin.velY += (aY / Math.max(dt, 1e-3) - spin.velY) * k;
      } else if (!spin.on) {                                    // ease-out: glide, slowing with a ~0.9 s half-life
        const lim = 9, vx = THREE.MathUtils.clamp(spin.velX, -lim, lim), vy = THREE.MathUtils.clamp(spin.velY, -lim, lim);
        aX = vx * dt; aY = vy * dt;
        const d = Math.pow(0.5, dt / 0.9);
        spin.velX = vx * d; spin.velY = vy * d;
        if (Math.abs(spin.velX) + Math.abs(spin.velY) < 0.01) spin.velX = spin.velY = 0;
      }
      if (aX || aY) {
        userSpin.premultiply(dq.setFromAxisAngle(axUp, aX)).premultiply(dq.setFromAxisAngle(axRight, aY)).normalize();
      }
      beacon.quaternion.multiplyQuaternions(userSpin, autoQ);
      spin.held += ((spin.on ? 1 : 0) - spin.held) * Math.min(1, dt * 6);
      inner.rotation.set(-t * 0.21, -t * 0.17, 0);
      beaconU.uPulse.value = 0.85 + 0.15 * Math.sin(t * 0.8) + flash * 0.8 + spin.held * 0.25;
      glow.lookAt(camPos);
      if (rays) {
        camera.updateMatrixWorld();
        sun.copy(beaconPos).project(camera);
        const edge = Math.max(Math.abs(sun.x), Math.abs(sun.y));
        rays.uniforms.uOn.value = sun.z < 1 ? 1 - THREE.MathUtils.smoothstep(edge, 1.0, 1.8) : 0;
        rays.uniforms.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5);
        rays.enabled = rays.uniforms.uOn.value > 0.01 && raysOn;
      }
      // hover
      const o = ndc.x > -2 ? pick() : null;
      const hb = !calm && ndc.x > -2 && overBeacon();
      if (o !== hovered || hb !== hoverBeacon) { hovered = o; hoverBeacon = hb; if (!spin.on) document.documentElement.style.cursor = hb ? 'grab' : o ? 'pointer' : ''; }
      for (const s of screens) {
        s.userData.target = s === hovered ? 1 : 0;
        s.material.uniforms.uHover.value += (s.userData.target - s.material.uniforms.uHover.value) * Math.min(1, dt * 8);
      }
      flash = Math.max(0, flash - dt * 1.2);
      lens.uniforms.uAberr.value = 0.0012 + flash * 0.008;
    },
    render() { composer.render(); },
    degrade() {
      if (gtao && gtao.enabled) { gtao.enabled = false; aoTried = true; return true; }
      if (rays && raysOn) { raysOn = false; rays.enabled = false; return true; }
      if (scale > 0.6) { scale -= 0.15; composer.setPixelRatio(basePixelRatio * scale); return true; }
      return false;
    },
    /** for the ambience: where the camera is along the walk */
    listen: () => ({
      z: camPos.z,
      door: Math.min(...layout.doors.map((d) => Math.hypot(camPos.x - d.x, camPos.z - d.z)), 999),
      beacon: camPos.distanceTo(beaconPos),
    }),
    /** frames have been fast for a while: allow ambient occlusion (once; if it proves too slow, degrade drops it) */
    upgrade() {
      if (!gtao || gtao.enabled || aoTried || scale < 1 || !raysOn) return false;
      gtao.enabled = true; aoTried = true; return true;
    },
    quality: () => ({ ao: !!gtao?.enabled, rays: !!rays && raysOn, scale, lights: lightU.uLightCount.value, shape: shapes[shapeB].name }),
    debug: { passes: composer.passes, raw: () => renderer.render(scene, camera), lamps: lampMesh },
    dispose() {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointermove', onDrag);
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('click', onClick);
      document.documentElement.style.cursor = '';
      if (mirror) { ground.getRenderTarget().dispose(); ground.material.dispose(); }
      for (const pass of composer.passes) pass.dispose?.();
      composer.dispose();
      scene.traverse((x) => { if (x.isInstancedMesh) x.dispose(); });
      for (const x of disposables) x.dispose?.();
      renderer.toneMapping = THREE.NoToneMapping;
    },
  };
}
