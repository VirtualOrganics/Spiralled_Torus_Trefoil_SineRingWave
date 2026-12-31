import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import GUI from 'lil-gui';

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
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
function curvePoint(t, out) {
  const R = params.majorRadius, f = 2 * Math.PI * t;
  switch (params.shape) {
    case 'trefoil knot': {
      const Rk = R * KNOT_SCALE, a = params.knotWidth, p = params.knotP, q = params.knotQ;
      const c = Rk + a * Math.cos(q * f);
      return out.set(c * Math.cos(p * f), c * Math.sin(p * f), a * Math.sin(q * f));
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
  curvePoint(t + 1e-4, _a); curvePoint(t - 1e-4, _b);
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
  const nEnd = Ns[FS], T0 = Ts[0];
  const theta = Math.atan2(_a.crossVectors(n0, nEnd).dot(T0), n0.dot(nEnd));
  for (let i = 0; i <= FS; i++) {
    const ang = -theta * (i / FS), T = Ts[i], n = Ns[i];
    _bn.crossVectors(T, n);
    n.multiplyScalar(Math.cos(ang)).addScaledVector(_bn, Math.sin(ang));
    frameN[i * 3] = n.x; frameN[i * 3 + 1] = n.y; frameN[i * 3 + 2] = n.z;
  }
}

// frame at t: N, B perpendicular to tangent T
function frameAt(t, C, T, N, B) {
  t = ((t % 1) + 1) % 1;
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
  const v = (2 * Math.PI * k) / params.strands + rollAngle + 2 * Math.PI * params.twist * t;
  const r = params.ropeRadius;
  return out.copy(_C).addScaledVector(_N, r * Math.cos(v)).addScaledVector(_B, r * Math.sin(v));
}

// ---------- Arc-length tables so rings are evenly stacked ----------
const SAMPLES = 1500;
let tables = [];
let strandLen = 0, ringsPerStrand = 0;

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
  if (recount) ringsPerStrand = Math.max(4, 2 * Math.round(strandLen / Math.max(params.spacing, 0.005) / 2));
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
  buildFrame();
  buildTables(true);
  if (mesh) { group.remove(mesh); mesh.geometry.dispose(); }
  const geo = new THREE.TorusGeometry(tubeR(), params.wire, 8, 48);
  const count = params.strands * ringsPerStrand;
  mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  document.getElementById('count').textContent =
    `${count.toLocaleString()} rings (${params.strands} strands × ${ringsPerStrand})`;
  updateColors();
  updateMatrices();
}

const P = new THREE.Vector3(), P2 = new THREE.Vector3(), T = new THREE.Vector3(),
      N = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(),
      m4 = new THREE.Matrix4(), rot = new THREE.Matrix4();

function updateMatrices() {
  const K = params.strands, M = ringsPerStrand;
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
      strandPoint(k, t + 1e-4, P2);
      T.subVectors(P2, P).normalize();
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
  mesh.instanceColor.needsUpdate = true;
}

class AxisCurve extends THREE.Curve {
  getPoint(t, out = new THREE.Vector3()) { return curvePoint(t, out); }
}
function buildCore() {
  if (coreMesh) { group.remove(coreMesh); coreMesh.geometry.dispose(); }
  coreMesh = null;
  if (!params.showCore) return;
  coreMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new AxisCurve(), 600, Math.max(0.05, params.ropeRadius - tubeR()), 24, true),
    new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 })
  );
  group.add(coreMesh);
}

// frame the whole shape in view
function fitCamera() {
  let ext = 0;
  for (let i = 0; i < 400; i++) ext = Math.max(ext, curvePoint(i / 400, _a).length());
  ext += params.ropeRadius + tubeR() + params.wire;
  const dist = ext / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.15;
  const dir = camera.position.clone().sub(controls.target).normalize();
  controls.target.set(0, 0, 0);
  camera.position.copy(dir.multiplyScalar(dist));
}

// ---------- GUI ----------
const gui = new GUI({ title: 'Spiral Torus (rope of ring-tubes)' });
const shapeF = gui.addFolder('Shape');
shapeF.add(params, 'shape', ['torus', 'trefoil knot', 'sine wave (up/down)', 'sine wave (in/out)'])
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
shapeF.add({ fit: fitCamera }, 'fit').name('Fit to view');
function updateShapeControls() {
  knotCtrls.forEach(c => c.show(params.shape === 'trefoil knot'));
  waveCtrls.forEach(c => c.show(params.shape.startsWith('sine')));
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
rings.add(params, 'spacing', 0.02, 0.6, 0.005).name('Ring spacing').onChange(rebuild);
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
look.addColor(params, 'color3').onChange(updateColors);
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

function rebuild() { buildMesh(); buildCore(); }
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

// ---------- Loop ----------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = params.playing ? Math.min(clock.getDelta(), 0.1) : 0;
  group.rotation.z += params.spin * dt;
  if (params.playing && (params.roll !== 0 || params.flow !== 0)) {
    rollAngle = (rollAngle + params.roll * dt) % (2 * Math.PI);
    flowOffset = (flowOffset + params.flow * dt) % strandLen;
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
