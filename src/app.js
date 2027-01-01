import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import GUI from 'lil-gui';

const MOBILE = !!window.SPIRAL_MOBILE;   // phone version (mobile.html)

/*
  Construction ("rope of ring-tubes"):
  1. A closed centre curve C(t) is the rope's axis: a circle (torus), a trefoil /
     torus knot, or a circle with a sine wave on it.
  2. K strands twist around that axis like the strands of a rope: each strand's
     centre line sits at distance r from the axis and wraps `twist` times per lap.
     A rotation-minimising frame along C(t) defines "around the axis".
  3. Each strand is itself a tube made of small rings stacked one behind the other
     (00000000), every ring perpendicular to the strand, its hole facing along it.
*/

// ---------- Renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#2b2b2b');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 400);
camera.position.set(0, 0, 18);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
keyLight.position.set(5, 8, 10);
scene.add(keyLight, new THREE.AmbientLight(0xffffff, 0.25));

const group = new THREE.Group();
scene.add(group);

// ---------- Parameters (defaults = the user's favourite settings) ----------
const params = {
  shape: 'torus',     // torus | trefoil knot | sine wave (up/down) | sine wave (in/out)
  majorRadius: 3.85,  // R: radius of the big ring (rope axis)
  knotP: 2,           // torus-knot: turns around the centre hole (trefoil = 2,3)
  knotQ: 3,           // torus-knot: turns through the hole
  knotWidth: 2.0,     // torus-knot: radius of the knot's own "tube"
  waveCount: 6,       // sine wave: number of waves around the circle
  waveAmp: 1.2,       // sine wave: amplitude
  lissX: 3, lissY: 2, lissZ: 7, // Lissajous knot frequencies (pairwise coprime)
  lissPhase: 0.7,     // Lissajous knot phase
  wildness: 0.85,     // how wild random variations get (0 = modest, 1 = wild)
  ropeRadius: 1.04,   // r: distance of each strand's centre from the rope axis
  strands: 6,
  twist: 2,
  showCore: true,
  tubeGap: 0,
  wire: 0.147,
  spacing: 0.45,
  tilt: 0,
  colorMode: 'per strand',
  bandWidth: 1,
  zebra: false,
  zebraCount: 20,
  zebraTwist: -1,
  zebraWidth: 0.54,
  zebraDark: 1,
  striped: true,
  stripeDark: 0.45,
  color1: '#fbff00',
  color2: '#ffffff',
  color3: '#8cff00',
  metalness: 0.1,
  roughness: 0.21,
  playing: true,
  growMode: false,    // rope grows out of a seed ring and closes into a loop
  growth: 1,          // 0..1 how far it has grown
  growSpeed: 0.05,    // growth per second (0 = manual slider only)
  growLoop: true,     // restart growing after a short pause
  seedRing: false,    // show the ring the rope grows out of
  randomEachGrowth: false, // new random variation every time growth restarts
  randomShape: true,       // randomise the shape (torus/knot/waves) as well
  roll: 3,
  flow: 0,
  spin: 0,
  savePNG: () => {
    renderer.render(scene, camera);
    const a = document.createElement('a');
    a.href = renderer.domElement.toDataURL('image/png');
    a.download = 'spiral-torus.png';
    a.click();
  },
};

// tube radius: neighbours touch at gap 0; gap opens space between the tubes
const tubeR = () => {
  const touch = params.strands > 1 ? params.ropeRadius * Math.sin(Math.PI / params.strands) : params.ropeRadius;
  return Math.max(0.01, touch * (1 - params.tubeGap) - params.wire);
};
let rollAngle = 0;

// ---------- Centre curve of the rope ----------
const KNOT_SCALE = 1.3; // knots need more room so the rope doesn't hit itself
const growG = () => params.growMode ? Math.max(0.002, Math.min(1, params.growth)) : 1;
const isClosed = () => growG() >= 0.9999;

// Grow mode: the torus starts straight out of the seed ring and bends more as it
// grows (bend angle = 2π·g², length = g·2πR) until it closes into the full circle.
// Other shapes are revealed progressively along their curve.
function curvePoint(t, out) {
  if (!params.growMode) return fullCurvePoint(t, out);
  const g = growG();
  if (params.shape !== 'torus') return fullCurvePoint(t * g, out);
  return growArc(t, g, out).sub(growOffset);
}
function growArc(t, g, out) {
  const R = params.majorRadius, len = 2 * Math.PI * R * g, phi = 2 * Math.PI * g * g;
  const s = t * len;
  if (phi < 1e-5) return out.set(-R, s, 0);
  const rho = len / phi, a = t * phi;
  return out.set(-R + rho * (1 - Math.cos(a)), rho * Math.sin(a), 0);
}
// keep the growing torus centred in view (bounding-box centre of the arc)
const growOffset = new THREE.Vector3();
function updateGrowOffset() {
  growOffset.set(0, 0, 0);
  if (!params.growMode || params.shape !== 'torus') return;
  const box = new THREE.Box3(), p = new THREE.Vector3();
  for (let i = 0; i <= 64; i++) box.expandByPoint(growArc(i / 64, growG(), p));
  box.getCenter(growOffset);
}

function fullCurvePoint(t, out) {
  const R = params.majorRadius, f = 2 * Math.PI * t;
  switch (params.shape) {
    case 'trefoil knot': {
      const Rk = R * KNOT_SCALE, a = params.knotWidth, p = params.knotP, q = params.knotQ;
      const c = Rk + a * Math.cos(q * f);
      return out.set(c * Math.cos(p * f), c * Math.sin(p * f), a * Math.sin(q * f));
    }
    case 'figure-eight knot': {
      const s = R * 0.75;
      const c = 2 + Math.cos(2 * f);
      return out.set(s * c * Math.cos(3 * f), s * c * Math.sin(3 * f), s * Math.sin(4 * f));
    }
    case 'lissajous knot': {
      const s = R * 1.5;
      return out.set(s * Math.cos(params.lissX * f + params.lissPhase),
                     s * Math.cos(params.lissY * f + 0.2),
                     s * Math.cos(params.lissZ * f));
    }
    case 'sine wave (up/down)':
      return out.set(R * Math.cos(f), R * Math.sin(f), params.waveAmp * Math.sin(params.waveCount * f));
    case 'sine wave (in/out)': {
      const c = R + params.waveAmp * Math.sin(params.waveCount * f);
      return out.set(c * Math.cos(f), c * Math.sin(f), 0);
    }
    default:
      return out.set(R * Math.cos(f), R * Math.sin(f), 0);
  }
}

// Rotation-minimising frame (parallel transport) with closure correction, so the
// strands close up seamlessly even on a knot.
const FS = 2048;
let frameN = new Float32Array((FS + 1) * 3);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(),
      _n = new THREE.Vector3(), _bn = new THREE.Vector3();

function curveTangent(t, out) {
  if (isClosed()) { curvePoint(t + 1e-4, _a); curvePoint(t - 1e-4, _b); }
  else { curvePoint(Math.min(1, t + 1e-4), _a); curvePoint(Math.max(0, t - 1e-4), _b); }
  return out.subVectors(_a, _b).normalize();
}

function buildFrame() {
  const Ts = [], Ns = [];
  for (let i = 0; i <= FS; i++) Ts.push(curveTangent(i / FS, new THREE.Vector3()));
  // initial normal: outward (radial) direction, made perpendicular to the tangent
  curvePoint(0, _a);
  const n0 = new THREE.Vector3(_a.x, _a.y, 0);
  if (n0.lengthSq() < 1e-8) n0.set(1, 0, 0);
  n0.addScaledVector(Ts[0], -n0.dot(Ts[0])).normalize();
  Ns.push(n0);
  for (let i = 1; i <= FS; i++) {
    const n = Ns[i - 1].clone();
    n.addScaledVector(Ts[i], -n.dot(Ts[i])).normalize();
    Ns.push(n);
  }
  // closure: angle between the transported end normal and the start normal
  // (only for closed curves; an open, growing rope needs no correction)
  const nEnd = Ns[FS], T0 = Ts[0];
  const theta = isClosed() ? Math.atan2(_a.crossVectors(n0, nEnd).dot(T0), n0.dot(nEnd)) : 0;
  for (let i = 0; i <= FS; i++) {
    const ang = -theta * (i / FS), T = Ts[i], n = Ns[i];
    _bn.crossVectors(T, n);
    n.multiplyScalar(Math.cos(ang)).addScaledVector(_bn, Math.sin(ang));
    frameN[i * 3] = n.x; frameN[i * 3 + 1] = n.y; frameN[i * 3 + 2] = n.z;
  }
}

// frame at t: N, B perpendicular to tangent T
function frameAt(t, C, T, N, B) {
  t = isClosed() ? ((t % 1) + 1) % 1 : Math.min(Math.max(t, 0), 1);
  curvePoint(t, C);
  curveTangent(t, T);
  const x = t * FS, i = Math.min(FS - 1, Math.floor(x)), f = x - i;
  N.set(
    frameN[i * 3] * (1 - f) + frameN[i * 3 + 3] * f,
    frameN[i * 3 + 1] * (1 - f) + frameN[i * 3 + 4] * f,
    frameN[i * 3 + 2] * (1 - f) + frameN[i * 3 + 5] * f);
  N.addScaledVector(T, -N.dot(T)).normalize();
  B.crossVectors(T, N);
}

// Centre line of strand k at parameter t in [0,1)
const _C = new THREE.Vector3(), _T = new THREE.Vector3(), _N = new THREE.Vector3(), _B = new THREE.Vector3();
function strandPoint(k, t, out) {
  frameAt(t, _C, _T, _N, _B);
  const v = (2 * Math.PI * k) / params.strands + rollAngle + 2 * Math.PI * params.twist * t * growG();
  const r = params.ropeRadius;
  return out.copy(_C).addScaledVector(_N, r * Math.cos(v)).addScaledVector(_B, r * Math.sin(v));
}

// ---------- Arc-length tables so rings are evenly stacked ----------
const SAMPLES = 1500;
let tables = [];
let strandLen = 0, ringsPerStrand = 0;

let ringsFull = 0;
const ringCount = () => Math.max(0, 2 * Math.round(strandLen / Math.max(params.spacing, 0.005) / 2));
function buildTables(recount = false) {
  tables = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let k = 0; k < params.strands; k++) {
    const L = new Float32Array(SAMPLES + 1);
    strandPoint(k, 0, a);
    for (let i = 1; i <= SAMPLES; i++) {
      strandPoint(k, i / SAMPLES, b);
      L[i] = L[i - 1] + a.distanceTo(b);
      a.copy(b);
    }
    tables.push(L);
  }
  strandLen = tables[0][SAMPLES];
  // even count so the alternate-ring pattern closes seamlessly
  if (recount) ringsPerStrand = Math.min(ringCount(), ringsFull);
}

function tAt(L, s, hint) {
  let i = hint.i;
  while (i < SAMPLES - 1 && L[i + 1] < s) i++;
  while (i > 0 && L[i] > s) i--;
  hint.i = i;
  const f = (s - L[i]) / (L[i + 1] - L[i] || 1);
  return (i + f) / SAMPLES;
}

// ---------- Instanced rings ----------
let mesh = null, coreMesh = null, flowOffset = 0;
const material = new THREE.MeshStandardMaterial({ metalness: params.metalness, roughness: params.roughness });

// ---- zebra stripes on each ring (shader patch) ----
// TorusGeometry uv.x runs around the ring, uv.y around the wire.
const zebraUniforms = {
  uZebraOn: { value: 1 }, uZebraCount: { value: 12 }, uZebraTwist: { value: 0 },
  uZebraWidth: { value: 0.5 }, uZebraDark: { value: 0.65 },
};
function syncZebra() {
  zebraUniforms.uZebraOn.value = params.zebra ? 1 : 0;
  zebraUniforms.uZebraCount.value = params.zebraCount;
  zebraUniforms.uZebraTwist.value = params.zebraTwist;
  zebraUniforms.uZebraWidth.value = params.zebraWidth;
  zebraUniforms.uZebraDark.value = params.zebraDark;
}
syncZebra();
material.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, zebraUniforms);
  shader.vertexShader = 'varying vec2 vZebraUv;\n' + shader.vertexShader.replace(
    '#include <uv_vertex>', '#include <uv_vertex>\n  vZebraUv = uv;');
  shader.fragmentShader = `varying vec2 vZebraUv;
uniform float uZebraOn, uZebraCount, uZebraTwist, uZebraWidth, uZebraDark;
` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (uZebraOn > 0.5) {
    float f = vZebraUv.x * uZebraCount + vZebraUv.y * uZebraTwist;
    float d = abs(fract(f) - 0.5) * 2.0;
    float fw = fwidth(f) * 1.5;
    float m = 1.0 - smoothstep(uZebraWidth - fw, uZebraWidth + fw, d);
    diffuseColor.rgb *= mix(1.0, 1.0 - uZebraDark, m);
  }`);
};

function buildMesh() {
  // capacity: ring count of the fully grown shape (+ margin)
  const saved = params.growth;
  params.growth = 1;
  updateGrowOffset();
  buildFrame(); buildTables();
  ringsFull = Math.max(4, ringCount()) + 16;
  params.growth = saved;
  updateGrowOffset();
  buildFrame();
  buildTables(true);
  if (mesh) { group.remove(mesh); mesh.geometry.dispose(); }
  // fewer polygons per ring when there are many rings
  const total = params.strands * ringsFull;
  const geo = total > 4000 ? new THREE.TorusGeometry(tubeR(), params.wire, 6, 24)
            : total > 2000 ? new THREE.TorusGeometry(tubeR(), params.wire, 7, 36)
            : new THREE.TorusGeometry(tubeR(), params.wire, 8, 48);
  mesh = new THREE.InstancedMesh(geo, material, total);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  updateColors();
  updateMatrices();
}

function updateCountLabel() {
  document.getElementById('count').textContent =
    `${(params.strands * ringsPerStrand).toLocaleString()} rings (${params.strands} strands × ${ringsPerStrand})`;
}

// re-evaluate everything that depends on the growth value
function applyGrowth(rebuildColors = true) {
  updateGrowOffset();
  buildFrame();
  buildTables();
  const M = Math.min(ringCount(), ringsFull);
  if (M !== ringsPerStrand || rebuildColors) { ringsPerStrand = M; updateColors(); }
  updateMatrices();
  buildCore(true);
  updateSeed();
}

const P = new THREE.Vector3(), P2 = new THREE.Vector3(), T = new THREE.Vector3(),
      N = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(),
      m4 = new THREE.Matrix4(), rot = new THREE.Matrix4();

function updateMatrices() {
  const K = params.strands, M = ringsPerStrand;
  mesh.count = K * M;
  updateCountLabel();
  if (M === 0) return;
  const closed = isClosed();
  rot.makeRotationX(THREE.MathUtils.degToRad(params.tilt));
  for (let k = 0; k < K; k++) {
    const L = tables[k];
    const len = L[SAMPLES], step = len / M;
    const hint = { i: 0 };
    const j0 = Math.ceil((((-flowOffset % len) + len) % len) / step - 1e-9) % M;
    for (let jj = 0; jj < M; jj++) {
      const j = (j0 + jj) % M;
      const s = Math.min(((j * step + flowOffset) % len + len) % len, len - 1e-6);
      const t = tAt(L, s, hint);
      strandPoint(k, t, P);
      if (closed || t < 0.999) { strandPoint(k, t + 1e-4, P2); T.subVectors(P2, P).normalize(); }
      else { strandPoint(k, t - 1e-4, P2); T.subVectors(P, P2).normalize(); }
      curvePoint(t, C);
      N.subVectors(P, C);                 // outward from the rope axis
      B.crossVectors(T, N).normalize();
      N.crossVectors(B, T).normalize();
      // TorusGeometry: ring in local XY, hole axis along local Z -> strand tangent
      m4.makeBasis(N, B, T).multiply(rot).setPosition(P);
      mesh.setMatrixAt(k * M + j, m4);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
}

const c1 = new THREE.Color(), c2 = new THREE.Color(), c3 = new THREE.Color(), tmp = new THREE.Color();
function palette(x) {
  x = ((x % 1) + 1) % 1;
  const s = x * 3, i = Math.floor(s), f = s - i;
  return tmp.copy([c1, c2, c3][i]).lerp([c2, c3, c1][i], f);
}

function updateColors() {
  c1.set(params.color1); c2.set(params.color2); c3.set(params.color3);
  const K = params.strands, M = ringsPerStrand;
  let idx = 0;
  for (let k = 0; k < K; k++) {
    for (let j = 0; j < M; j++) {
      let col;
      switch (params.colorMode) {
        case 'per strand': col = [c1, c2, c3][Math.floor(k / params.bandWidth) % 3]; break;
        case 'gradient': col = palette(k / K); break;
        case 'along strand': col = palette(j / M); break;
        case 'rainbow': col = tmp.setHSL((k / K + j / M) % 1, 0.75, 0.55); break;
      }
      if (params.striped && j % 2 === 1) col = tmp.copy(col).multiplyScalar(1 - params.stripeDark);
      mesh.setColorAt(idx++, col);
    }
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

class AxisCurve extends THREE.Curve {
  getPoint(t, out = new THREE.Vector3()) { return curvePoint(t, out); }
}
const coreMaterial = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 });
function buildCore(fast = false) {
  if (coreMesh) { group.remove(coreMesh); coreMesh.geometry.dispose(); }
  coreMesh = null;
  if (!params.showCore) return;
  coreMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new AxisCurve(), fast ? 220 : 600,
      Math.max(0.05, params.ropeRadius - tubeR()), fast ? 16 : 24, isClosed()),
    coreMaterial
  );
  group.add(coreMesh);
}

// seed ring: the ring the rope grows out of (grow mode only)
const seedMaterial = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.3 });
let seedMesh = null;
function updateSeed() {
  if (seedMesh) { group.remove(seedMesh); seedMesh.geometry.dispose(); seedMesh = null; }
  if (!params.growMode || !params.seedRing) return;
  seedMaterial.color.set(params.color3);
  const rad = params.ropeRadius + tubeR() + params.wire * 2;
  seedMesh = new THREE.Mesh(new THREE.TorusGeometry(rad, params.wire * 1.6, 12, 96), seedMaterial);
  curvePoint(0, _a); curveTangent(0, _t);
  seedMesh.position.copy(_a);
  seedMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _t);
  group.add(seedMesh);
}

// frame the whole shape in view
function fitDistance() {
  let ext = 0;
  for (let i = 0; i < 400; i++) ext = Math.max(ext, fullCurvePoint(i / 400, _a).length());
  if (params.growMode && params.shape === 'torus') {
    // the half-grown arc is wider than the closed ring: frame its largest stage
    const box = new THREE.Box3(), c = new THREE.Vector3();
    for (let gi = 1; gi <= 20; gi++) {
      box.makeEmpty();
      for (let i = 0; i <= 48; i++) box.expandByPoint(growArc(i / 48, gi / 20, _a));
      box.getCenter(c);
      for (let i = 0; i <= 48; i++) ext = Math.max(ext, growArc(i / 48, gi / 20, _a).sub(c).length());
    }
  }
  ext += params.ropeRadius + tubeR() + params.wire;
  // fit the narrower screen dimension (portrait phones)
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect);
  return ext / tanHalf * 1.12;
}
function fitCamera() {
  const dir = camera.position.clone().sub(controls.target).normalize();
  controls.target.set(0, 0, 0);
  camera.position.copy(dir.multiplyScalar(fitDistance()));
}

// ---- view presets (smooth camera move) ----
const VIEWS = {
  normal: new THREE.Vector3(0.35, -0.75, 0.6).normalize(), // 3/4 perspective
  front: new THREE.Vector3(0, 0, 1),                       // looking at the ring face
  side: new THREE.Vector3(1, 0, 0.0001).normalize(),       // edge-on
};
let camTween = null;
function setView(name) {
  camTween = {
    from: camera.position.clone(), fromTarget: controls.target.clone(),
    to: VIEWS[name].clone().multiplyScalar(fitDistance()), t: 0,
  };
}
function stepCamTween(dt) {
  if (!camTween) return;
  camTween.t = Math.min(1, camTween.t + dt / 0.7);
  const e = camTween.t * camTween.t * (3 - 2 * camTween.t);
  // move along an arc: interpolate direction and distance separately
  const d0 = camTween.from.length(), d1 = camTween.to.length();
  const dir = camTween.from.clone().normalize().lerp(camTween.to.clone().normalize(), e);
  if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
  camera.position.copy(dir.normalize().multiplyScalar(d0 + (d1 - d0) * e));
  controls.target.copy(camTween.fromTarget).lerp(new THREE.Vector3(), e);
  if (camTween.t >= 1) camTween = null;
}

// ---------- GUI ----------
const gui = new GUI({ title: 'Spiral Torus (rope of ring-tubes)' });
const randF = gui.addFolder('Random');
randF.add({ r: () => randomize() }, 'r').name('🎲 New random variation  (R)');
randF.add(params, 'randomEachGrowth').name('Random each growth').onChange(v => {
  // needs grow mode to do anything: switch it on and start a fresh growth
  if (v && !params.growMode) {
    params.growMode = true; params.growth = 0; holdTime = 0;
    gui.controllersRecursive().forEach(c => c.updateDisplay());
    rebuild(); fitCamera();
  }
});
randF.add(params, 'randomShape').name('Include shape');
randF.add(params, 'wildness', 0, 1, 0.01).name('Wildness');
addEventListener('keydown', e => {
  if (!(e.target instanceof HTMLInputElement) && (e.key === 'r' || e.key === 'R')) randomize();
});
const shapeF = gui.addFolder('Shape');
shapeF.add(params, 'shape', {
  'torus': 'torus', 'trefoil / torus knot (P,Q)': 'trefoil knot', 'figure-eight knot': 'figure-eight knot',
  'Lissajous knot': 'lissajous knot', 'sine wave (up/down)': 'sine wave (up/down)', 'sine wave (in/out)': 'sine wave (in/out)',
})
  .name('Shape').onChange(() => { updateShapeControls(); rebuild(); fitCamera(); });
shapeF.add(params, 'majorRadius', 1, 8, 0.05).name('Big radius R').onChange(rebuild);
const knotCtrls = [
  shapeF.add(params, 'knotP', 1, 7, 1).name('Knot P (around)').onChange(rebuild),
  shapeF.add(params, 'knotQ', 1, 9, 1).name('Knot Q (through)').onChange(rebuild),
  shapeF.add(params, 'knotWidth', 0.5, 5, 0.05).name('Knot width').onChange(rebuild),
];
const waveCtrls = [
  shapeF.add(params, 'waveCount', 1, 20, 1).name('Waves').onChange(rebuild),
  shapeF.add(params, 'waveAmp', 0, 4, 0.05).name('Wave height').onChange(rebuild),
];
const lissCtrls = [
  shapeF.add(params, 'lissX', 1, 9, 1).name('Lissajous X').onChange(rebuild),
  shapeF.add(params, 'lissY', 1, 9, 1).name('Lissajous Y').onChange(rebuild),
  shapeF.add(params, 'lissZ', 1, 11, 1).name('Lissajous Z').onChange(rebuild),
  shapeF.add(params, 'lissPhase', 0, 3.14, 0.01).name('Lissajous phase').onChange(rebuild),
];
shapeF.add({ fit: fitCamera }, 'fit').name('Fit to view');

const viewF = gui.addFolder('View');
viewF.add({ v: () => setView('normal') }, 'v').name('👁 Normal (3/4)');
viewF.add({ v: () => setView('front') }, 'v').name('⬜ Front');
viewF.add({ v: () => setView('side') }, 'v').name('▭ Side');
addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === '1') setView('normal');
  if (e.key === '2') setView('front');
  if (e.key === '3') setView('side');
});

const growF = gui.addFolder('Grow');
growF.add(params, 'growMode').name('Grow mode').onChange(v => {
  params.growth = v ? 0 : 1; growthCtrl.updateDisplay(); rebuild(); fitCamera();
});
const growthCtrl = growF.add(params, 'growth', 0, 1, 0.001).name('Growth').onChange(() => {
  if (params.growMode) applyGrowth();
});
growF.add(params, 'growSpeed', 0, 0.5, 0.005).name('Grow speed');
growF.add(params, 'growLoop').name('Repeat');
growF.add(params, 'seedRing').name('Seed ring').onChange(updateSeed);
growF.add({ r: () => { params.growMode = true; params.growth = 0; holdTime = 0;
  gui.controllersRecursive().forEach(c => c.updateDisplay()); rebuild(); } }, 'r').name('↺ Restart growth');
let holdTime = 0;
function updateShapeControls() {
  knotCtrls.forEach(c => c.show(params.shape === 'trefoil knot'));
  waveCtrls.forEach(c => c.show(params.shape.startsWith('sine')));
  lissCtrls.forEach(c => c.show(params.shape === 'lissajous knot'));
}
updateShapeControls();

const rope = gui.addFolder('Rope');
rope.add(params, 'ropeRadius', 0.1, 3, 0.01).name('Rope radius r').onChange(rebuild);
rope.add(params, 'strands', 1, 30, 1).name('Strands (tubes)').onChange(rebuild);
rope.add(params, 'twist', -20, 20, 1).name('Twist (wraps/lap)').onChange(rebuild);
rope.add(params, 'showCore').name('Show core').onChange(buildCore);

const rings = gui.addFolder('Rings');
rings.add(params, 'tubeGap', 0, 0.9, 0.01).name('Gap between tubes').onChange(rebuild);
rings.add(params, 'wire', 0.005, 0.2, 0.001).name('Ring thickness').onChange(rebuild);
rings.add(params, 'spacing', 0.02, 1, 0.005).name('Ring spacing').onChange(rebuild);
rings.add(params, 'tilt', -80, 80, 1).name('Ring tilt °').onChange(updateMatrices);

const look = gui.addFolder('Colour');
look.add(params, 'colorMode', ['per strand', 'gradient', 'along strand', 'rainbow']).name('Mode').onChange(updateColors);
look.add(params, 'bandWidth', 1, 10, 1).name('Strands / colour').onChange(updateColors);
look.add(params, 'zebra').name('Zebra rings').onChange(syncZebra);
look.add(params, 'zebraCount', 2, 40, 1).name('Zebra stripes').onChange(syncZebra);
look.add(params, 'zebraWidth', 0.05, 0.95, 0.01).name('Zebra stripe width').onChange(syncZebra);
look.add(params, 'zebraTwist', -6, 6, 1).name('Zebra twist').onChange(syncZebra);
look.add(params, 'zebraDark', 0, 1, 0.01).name('Zebra darkness').onChange(syncZebra);
look.add(params, 'striped').name('Alternate rings').onChange(updateColors);
look.add(params, 'stripeDark', 0, 1, 0.01).name('Alternate darkness').onChange(updateColors);
look.addColor(params, 'color1').onChange(updateColors);
look.addColor(params, 'color2').onChange(updateColors);
look.addColor(params, 'color3').onChange(() => { updateColors(); updateSeed(); });
look.add(params, 'metalness', 0, 1, 0.01).onChange(v => material.metalness = v);
look.add(params, 'roughness', 0, 1, 0.01).onChange(v => material.roughness = v);

const playBtn = gui.add({ toggle: () => togglePlay() }, 'toggle').name('⏸ Stop');
function togglePlay() {
  params.playing = !params.playing;
  playBtn.name(params.playing ? '⏸ Stop' : '▶ Play');
  if (params.playing) clock.getDelta();
}
addEventListener('keydown', e => {
  if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); togglePlay(); }
});
const anim = gui.addFolder('Animation');
anim.add(params, 'roll', -3, 3, 0.01).name('Tubes spiral around axis');
anim.add(params, 'flow', -2, 2, 0.01).name('Rings flow along tubes');
anim.add(params, 'spin', -1, 1, 0.01).name('Whole shape spin');
gui.add(params, 'savePNG').name('📷 Save PNG');

function rebuild() { buildMesh(); buildCore(params.growMode); updateSeed(); }

// ---------- Random variations ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const PALETTES = [
  ['#c2186b', '#c2186b', '#1e5bd6'],   // original video
  ['#e0245e', '#8e2bb8', '#3a9bff'],
  ['#fbff00', '#ffffff', '#8cff00'],
  ['#ff6a00', '#ffd000', '#ff2e63'],
  ['#00e5ff', '#ffffff', '#3a6bff'],
  ['#ff0055', '#ffcc00', '#7a00ff'],
  ['#ffffff', '#d4af37', '#1a1a1a'],
  ['#ff1f4b', '#ff1f4b', '#ffffff'],
  ['#00c896', '#004d40', '#e0f7fa'],
];
function randomPalette() {
  if (Math.random() < 0.5) return pick(PALETTES);
  // harmonious random palette around a base hue
  const h = Math.random(), spread = rnd(0.05, 0.4), c = new THREE.Color();
  return [0, 1, 2].map(i => '#' + c.setHSL((h + i * spread) % 1, rnd(0.6, 1), rnd(0.45, 0.65)).getHexString());
}
// how much of the rope fits: clearance between distant parts and tightest bend
function ropeLimit() {
  const N = 360, pts = [], cum = [0];
  for (let i = 0; i < N; i++) pts.push(fullCurvePoint(i / N, new THREE.Vector3()));
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + pts[i % N].distanceTo(pts[i - 1]));
  const L = cum[N];
  // tightest bend (radius of curvature)
  let minBend = Infinity;
  for (let i = 0; i < N; i++) {
    const a = pts[(i + N - 2) % N], b = pts[i], c = pts[(i + 2) % N];
    const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a);
    const area2 = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).length();
    if (area2 > 1e-9) minBend = Math.min(minBend, (ab * bc * ca) / (2 * area2));
  }
  return { L, minBend, minDist: (sep) => {
    let m = Infinity;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const arc = Math.min(cum[j] - cum[i], L - (cum[j] - cum[i]));
      if (arc > sep) m = Math.min(m, pts[i].distanceToSquared(pts[j]));
    }
    return Math.sqrt(m);
  } };
}
const ropeOuter = p => {
  const touch = p.strands > 1 ? p.ropeRadius * Math.sin(Math.PI / p.strands) : p.ropeRadius;
  return p.ropeRadius + touch * (1 - p.tubeGap);
};

function randomize() {
  const p = params, W = p.wildness;
  const lerp = (a, b) => a + (b - a) * W;                  // modest -> wild
  const range = (a0, b0, a1, b1) => rnd(lerp(a0, a1), lerp(b0, b1));
  const chance = (p0, p1) => Math.random() < lerp(p0, p1);

  if (p.randomShape) {
    p.shape = pick(['torus', 'torus', 'trefoil knot', 'trefoil knot', 'trefoil knot',
      'figure-eight knot', 'lissajous knot', 'lissajous knot', 'sine wave (up/down)', 'sine wave (in/out)']);
  }
  p.majorRadius = range(3.6, 4.2, 2.6, 6);
  // torus knots: any coprime (P,Q), more complex when wild
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  do {
    p.knotP = rndInt(2, Math.round(lerp(3, 6)));
    p.knotQ = rndInt(3, Math.round(lerp(5, 11)));
  } while (gcd(p.knotP, p.knotQ) !== 1 || p.knotP === p.knotQ);
  p.knotWidth = range(1.6, 2.4, 1.2, 3.6);
  if (p.shape === 'trefoil knot') p.majorRadius = Math.min(8, p.majorRadius * Math.max(1, Math.sqrt(p.knotP * p.knotQ / 6)));
  [p.lissX, p.lissY, p.lissZ] = pick([[3, 2, 5], [3, 2, 7], [2, 3, 7], [3, 4, 5], [2, 5, 7], [3, 5, 7], [4, 3, 5]]);
  p.lissPhase = rnd(0.2, 1.4);
  p.waveCount = rndInt(Math.round(lerp(3, 2)), Math.round(lerp(8, 16)));
  p.waveAmp = p.shape === 'sine wave (in/out)' ? range(0.4, 0.9, 0.3, 2.0) : range(0.6, 1.8, 0.3, 3.8);

  p.strands = rndInt(Math.round(lerp(4, 2)), Math.round(lerp(14, 26)));
  p.twist = rndInt(1, Math.round(lerp(7, 15))) * (chance(0.2, 0.5) ? -1 : 1);
  p.ropeRadius = range(0.7, 1.4, 0.35, 2.4);
  p.tubeGap = chance(0.3, 0.2) ? 0 : range(0.05, 0.5, 0, 0.85);

  // keep the rope from passing through itself / folding in tight bends
  const lim = ropeLimit();
  for (let it = 0; it < 3; it++) {
    const outer = ropeOuter(p);
    const maxOuter = Math.min(0.48 * lim.minDist(4 * outer), 0.95 * lim.minBend);
    if (outer > maxOuter) p.ropeRadius *= maxOuter / outer; else break;
  }

  const touch = p.ropeRadius * Math.sin(Math.PI / Math.max(p.strands, 2));
  const room = touch * (1 - p.tubeGap);
  p.wire = Math.min(0.2, Math.max(0.018, room * range(0.08, 0.22, 0.07, 0.45)));
  p.spacing = p.wire * 2 * range(1.2, 2.2, 1.02, 4.5);
  p.tilt = chance(0.25, 0.6) ? rndInt(-Math.round(lerp(35, 70)), Math.round(lerp(35, 70))) : 0;
  p.showCore = p.tubeGap < 0.3 && chance(0.35, 0.3);
  p.colorMode = Math.random() < lerp(0.5, 0.3) ? 'per strand' : pick(['per strand', 'gradient', 'along strand', 'rainbow']);
  p.bandWidth = chance(0.3, 0.45) ? rndInt(2, 4) : 1;
  [p.color1, p.color2, p.color3] = randomPalette();
  p.zebra = chance(0.35, 0.6);
  p.zebraCount = rndInt(4, Math.round(lerp(24, 40))); p.zebraWidth = range(0.3, 0.7, 0.15, 0.85);
  p.zebraTwist = chance(0.5, 0.7) ? rndInt(-Math.round(lerp(3, 6)), Math.round(lerp(3, 6))) : 0;
  p.zebraDark = range(0.5, 1, 0.4, 1);
  p.striped = chance(0.4, 0.5); p.stripeDark = range(0.25, 0.6, 0.2, 0.8);
  p.metalness = range(0, 0.6, 0, 1); p.roughness = range(0.15, 0.5, 0.03, 0.8);
  p.roll = range(0.3, 3, 0.3, 3) * (Math.random() < 0.5 ? 1 : -1);

  // tidy numbers for the panel
  const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
  ['majorRadius', 'knotWidth', 'waveAmp', 'lissPhase', 'ropeRadius', 'tubeGap', 'zebraWidth', 'zebraDark',
   'stripeDark', 'metalness', 'roughness', 'roll'].forEach(k => p[k] = r2(p[k]));
  p.wire = r3(p.wire); p.spacing = Math.min(1, Math.max(0.02, r3(p.spacing)));

  material.metalness = p.metalness; material.roughness = p.roughness;
  syncZebra(); updateShapeControls();
  // cap the total number of rings for smooth animation (measured before building)
  const MAX_RINGS = MOBILE ? 4500 : 6500, savedG = p.growth;
  p.growth = 1; updateGrowOffset(); buildFrame(); buildTables();
  const est = p.strands * strandLen / p.spacing;
  if (est > MAX_RINGS) p.spacing = Math.ceil(p.spacing * est / MAX_RINGS * 1000) / 1000;
  p.growth = savedG;
  rebuild();
  gui.controllersRecursive().forEach(c => c.updateDisplay());
  fitCamera();
  pushHistory();
}

// ---------- Design history (for back / forward) ----------
const HIST_SKIP = new Set(['playing', 'growMode', 'growth', 'randomEachGrowth', 'growSpeed', 'growLoop']);
const history = []; let histIdx = -1;
function snapshot() {
  const o = {};
  for (const [k, v] of Object.entries(params)) if (typeof v !== 'function' && !HIST_SKIP.has(k)) o[k] = v;
  return o;
}
function pushHistory() {
  history.splice(histIdx + 1);
  history.push(snapshot());
  if (history.length > 60) history.shift();
  histIdx = history.length - 1;
}
function restoreHistory(i) {
  if (i < 0 || i >= history.length) return false;
  histIdx = i;
  Object.assign(params, history[i]);
  material.metalness = params.metalness; material.roughness = params.roughness;
  syncZebra(); updateShapeControls(); rebuild(); fitCamera();
  gui.controllersRecursive().forEach(c => c.updateDisplay());
  return true;
}

rebuild();
fitCamera();
// Any setting can be given in the URL, e.g. index.html?shape=trefoil%20knot&strands=9&color1=%23ff0000
// Extra flags: hideui=1 (clean view for screenshots), paused=1
const query = new URLSearchParams(location.search);
let fromUrl = false;
for (const [key, raw] of query) {
  if (!(key in params) || typeof params[key] === 'function') continue;
  const cur = params[key];
  params[key] = typeof cur === 'number' ? parseFloat(raw)
    : typeof cur === 'boolean' ? (raw === '1' || raw === 'true')
    : raw;
  fromUrl = true;
}
if (fromUrl) {
  gui.controllersRecursive().forEach(c => c.updateDisplay());
  material.metalness = params.metalness; material.roughness = params.roughness;
  syncZebra(); updateShapeControls(); rebuild(); fitCamera();
}
if (query.get('hideui') === '1') { gui.hide(); document.getElementById('info').style.display = 'none'; }
if (query.get('paused') === '1') togglePlay();
if (query.get('random') === '1') randomize();
if (VIEWS[query.get('view')]) camera.position.copy(VIEWS[query.get('view')]).multiplyScalar(fitDistance());

// ---------- Loop ----------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const realDt = Math.min(clock.getDelta(), 0.1);
  const dt = params.playing ? realDt : 0;
  group.rotation.z += params.spin * dt;
  stepCamTween(realDt);

  let grew = false;
  if (params.playing && params.growMode && params.growSpeed > 0) {
    if (params.growth < 1) {
      params.growth = Math.min(1, params.growth + params.growSpeed * dt); grew = true;
    } else if (params.growLoop) {
      holdTime += dt;
      if (holdTime > 3) {
        params.growth = 0; holdTime = 0; grew = true;
        if (params.randomEachGrowth) randomize();
      }
    }
    if (grew) growthCtrl.updateDisplay();
  }

  if (grew) {
    rollAngle = (rollAngle + params.roll * dt) % (2 * Math.PI);
    flowOffset = (flowOffset + params.flow * dt) % Math.max(strandLen, 1e-3);
    applyGrowth(false);
  } else if (params.playing && (params.roll !== 0 || params.flow !== 0)) {
    rollAngle = (rollAngle + params.roll * dt) % (2 * Math.PI);
    flowOffset = (flowOffset + params.flow * dt) % Math.max(strandLen, 1e-3);
    if (params.roll !== 0) buildTables(); // re-measure so rings stay evenly spaced
    updateMatrices();
  }
  controls.update();
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// =====================================================================
// Phone version: no panel, touch gestures
// =====================================================================
if (MOBILE) setupMobile();
else pushHistory();

function setupMobile() {
  gui.hide();
  params.randomShape = true;
  params.growSpeed = 0.08;
  scene.background.set('#1c1c1c');   // slightly darker on the phone
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }; // one finger turns, two zoom
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.6;
  addEventListener('resize', fitCamera);

  const toastEl = document.getElementById('toast');
  let toastTimer = 0;
  const toast = (msg) => {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
  };

  // help overlay: shown on first visit, "?" brings it back
  const help = document.getElementById('help');
  const showHelp = (v) => help.classList.toggle('hidden', !v);
  if (localStorage.getItem('spiralHelpSeen2') || new URLSearchParams(location.search).get('help') === '0') showHelp(false);
  help.addEventListener('pointerup', (e) => { e.stopPropagation(); showHelp(false); localStorage.setItem('spiralHelpSeen2', '1'); });
  document.getElementById('helpBtn').addEventListener('pointerup', (e) => { e.stopPropagation(); showHelp(true); });

  randomize(); // start with a random design

  const views = ['normal', 'front', 'side']; let viewIdx = 1;
  // every new design starts in the full front view (undo auto-rotate / two-finger turns)
  function frontView() {
    camTween = null;
    group.rotation.set(0, 0, 0);
    controls.target.set(0, 0, 0);
    camera.position.copy(VIEWS.front).multiplyScalar(fitDistance());
    controls.update();
    viewIdx = 1;
  }

  function toggleGrowShow() {
    if (!params.growMode) {
      params.growMode = true; params.randomEachGrowth = true; params.growLoop = true;
      params.growth = 0; holdTime = 0;
      rebuild(); fitCamera();
      if (!params.playing) togglePlay();
      toast('🌱 Grow show – double-tap to stop');
    } else {
      params.growMode = false; params.randomEachGrowth = false; params.growth = 1;
      rebuild(); fitCamera();
      toast('Grow show off');
    }
  }

  // ---- gesture recognition ----
  // one finger drag = turn (OrbitControls), quick flick up/down = new/previous,
  // tap = front view, double-tap = grow show, long press = save/share
  const el = renderer.domElement;
  const pointers = new Set();
  let start = null, multi = false, longTimer = 0, longDone = false, pendingFile = null;
  let lastTap = 0, tapTimer = 0;

  async function prepareImage() {
    renderer.render(scene, camera);
    const blob = await new Promise(r => renderer.domElement.toBlob(r, 'image/png'));
    pendingFile = new File([blob], `spiral-torus-${Date.now()}.png`, { type: 'image/png' });
  }
  async function shareImage() {
    const file = pendingFile; pendingFile = null;
    if (!file) return;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Spiral Torus' }); toast('Shared ✓'); }
      catch (e) { if (e.name !== 'AbortError') toast('Could not share'); }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('Saved ✓');
    }
  }

  el.addEventListener('pointerdown', (e) => {
    pointers.add(e.pointerId);
    if (pointers.size > 1) { multi = true; clearTimeout(longTimer); return; }
    multi = false; longDone = false;
    start = { x: e.clientX, y: e.clientY, t: performance.now() };
    clearTimeout(longTimer);
    longTimer = setTimeout(() => {          // held still: get the image ready, save on release
      longDone = true;
      prepareImage();
      toast('📷 release to save');
      if (navigator.vibrate) navigator.vibrate(15);
    }, 550);
  });
  el.addEventListener('pointermove', (e) => {
    if (!start || pointers.size > 1) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
      clearTimeout(longTimer);
      if (longDone) { longDone = false; pendingFile = null; toast('save cancelled'); }
    }
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    clearTimeout(longTimer);
    if (!start || multi) { if (pointers.size === 0) start = null; return; }
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    const dist = Math.hypot(dx, dy), dt = performance.now() - start.t;
    start = null;
    if (e.type === 'pointercancel') return;
    if (longDone) { longDone = false; shareImage(); return; }

    if (dist < 14 && dt < 350) {                          // tap / double-tap
      const now = performance.now();
      if (now - lastTap < 300) {
        clearTimeout(tapTimer); lastTap = 0;
        toggleGrowShow();
      } else {
        lastTap = now;
        tapTimer = setTimeout(() => { setViewFront(); }, 280);
      }
    } else if (dist > 60 && dt < 300 && Math.abs(dy) > 1.8 * Math.abs(dx)) {   // quick vertical flick
      if (dy < 0) { randomize(); frontView(); }
      else if (restoreHistory(histIdx - 1)) { frontView(); toast('◀ previous'); }
      else toast('first design');
    }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // smooth return to the front view (tap)
  function setViewFront() { viewIdx = 1; setView('front'); }
}
