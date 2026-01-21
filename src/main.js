import "./styles.css";

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";


// Intro timings (keep in sync with CSS)
const INTRO_FADE_DELAY_MS = 10_000;
const INTRO_FADE_DURATION_MS = 2_000;
const INTRO_TOTAL_MS = INTRO_FADE_DELAY_MS + INTRO_FADE_DURATION_MS;

// Error Handler
window.onerror = function (message, source, lineno) {
  const consoleEl = document.getElementById("debug-console");
  if (!consoleEl) return;
  consoleEl.style.display = "block";
  consoleEl.innerText += `Error: ${message}\nLine: ${lineno}\n\n`;
};

// --- Help modal ---
let hasStartedOnce = false;
let startAfterHelpClose = false;

function openHelp(autoStart = false) {
  document.querySelectorAll(".overlay").forEach((el) => el.classList.remove("active"));
  const overlay = document.getElementById("help-overlay");
  if (!overlay) return;
  overlay.classList.add("active");
  startAfterHelpClose = Boolean(autoStart);
  document.getElementById("user-menu-dropdown")?.classList.remove("active");
}

function closeHelp() {
  const overlay = document.getElementById("help-overlay");
  overlay?.classList.remove("active");

  if (startAfterHelpClose && !hasStartedOnce) {
    hasStartedOnce = true;
    startAfterHelpClose = false;
    startGame();
    return;
  }

  startAfterHelpClose = false;
}

window.openHelp = openHelp;
window.closeHelp = closeHelp;

window.addEventListener("keydown", (e) => {
  if (e.key === "h" || e.key === "H" || e.key === "?") {
    openHelp(false);
  }
  if (e.key === "Escape") {
    closeHelp();
  }
});

// --- Configuration ---
const CONFIG = {
  instanceCount: 10000,
  ringRadiusMin: 150,
  ringRadiusMax: 800,
  gameDuration: 60,
  deathHeight: 400,
  ropeColor: 0xaa0000,
  ashCount: 4000,
  colors: {
    base: 0x222222,
    player: 0x00ffff,
    partner: 0xffaa00,
    doom: 0xff0000
  }
};

const TAROT_DECK = [
  "The Fool",
  "The Magician",
  "High Priestess",
  "Empress",
  "Emperor",
  "Hierophant",
  "The Lovers",
  "Chariot",
  "Strength",
  "Hermit",
  "Wheel of Fortune",
  "Justice",
  "Hanged Man",
  "Death",
  "Temperance",
  "Devil",
  "Tower",
  "The Star",
  "The Moon",
  "The Sun",
  "Judgment",
  "The World"
];

// Match the reference scene palettes (robe + skin)
const robePalette = [0x3d3024, 0x2b2b2b, 0x4a1c1c, 0x544a3e, 0x1f1f2e];
const skinPalette = [0xd6b8b8, 0xbfbfb0, 0x8f7e7e, 0xadada1];

// --- Scene Setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050505);
// Slightly lighter fog density so midtones don't get crushed
scene.fog = new THREE.FogExp2(0x050505, 0.0014);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 3000);
camera.position.set(0, 100, 200);

const cameraRig = {
  targetPos: new THREE.Vector3(0, 100, 200),
  targetLook: new THREE.Vector3(0, 0, 0),
  currentLook: new THREE.Vector3(0, 0, 0),
  active: false,
  transitioning: false,
  mode: "ORBIT",
  lerpSpeed: 2.0
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Match the reference scene: no tone mapping / exposure tricks
renderer.toneMapping = THREE.NoToneMapping;
// (Still safe to raise overall exposure to compensate for our much larger scene scale)
renderer.toneMappingExposure = 0.95 * 0.68; // locked: Brightness 0.68
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.5;
controls.maxPolarAngle = Math.PI / 2 - 0.05;
controls.enablePan = false; // Prevent panning to keep focus on the action

// --- Lighting (match reference scene) ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.625);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffaa00, 1.3);
dirLight.position.set(100, 200, 100);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
scene.add(dirLight);

const blueLight = new THREE.DirectionalLight(0x4444ff, 0.6);
blueLight.position.set(-100, 50, -200);
scene.add(blueLight);

// Camera-follow fill so the crowd is never crushed to black from the viewer angle
const cameraFill = new THREE.PointLight(0xffffff, 1.5, 2000);
cameraFill.position.copy(camera.position);
scene.add(cameraFill);

// Lock broad mood values:
// Brightness 0.68, Fog 0.0014, Grain 0.038, Vignette 1.0
ambientLight.intensity *= 0.68;
dirLight.intensity *= 0.68;
blueLight.intensity *= 0.68;
cameraFill.intensity *= 0.68;
document.documentElement.style.setProperty("--grain-opacity", "0.038");
document.documentElement.style.setProperty("--vignette-opacity", "1");

// --- Eye offset controls (global) ---
const EYE_BASE_X = 0.1;
const EYE_BASE_Z = 0.23;
// Baked-in eye offsets (requested)
const eyeOffset = { x: -0.019, y: 0.072 }; // in "character units" (pre-scale)

function fmt(n, d = 3) {
  return Number(n).toFixed(d);
}

// (Eye sliders removed)

// --- Ground ---
const planeGeometry = new THREE.PlaneGeometry(10000, 10000, 128, 128);
const posAttribute = planeGeometry.attributes.position;
for (let i = 0; i < posAttribute.count; i++) {
  posAttribute.setZ(i, posAttribute.getZ(i) + Math.random() * 8);
}
planeGeometry.computeVertexNormals();
const planeMaterial = new THREE.MeshBasicMaterial({ color: 0x020202 }); // Matte Black
const plane = new THREE.Mesh(planeGeometry, planeMaterial);
plane.rotation.x = -Math.PI / 2;
plane.receiveShadow = true;
scene.add(plane);

// --- The Monolith (Stag & Artifact) ---
let stagGroup, crossGroup;
let lightRings = [];
// Lights/Mats to animate
let crossLight, coreMat, shellMat, ringMat;

function createStag(mat) {
  stagGroup = new THREE.Group();

  // Torso
  const torsoGeo = new THREE.CylinderGeometry(0.4, 0.5, 1.6, 6);
  const torso = new THREE.Mesh(torsoGeo, mat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 1.4;
  torso.castShadow = true;
  stagGroup.add(torso);

  // Neck
  const neckGeo = new THREE.CylinderGeometry(0.25, 0.45, 1.0, 5);
  const neck = new THREE.Mesh(neckGeo, mat);
  neck.position.set(0, 2.1, 0.6);
  neck.rotation.x = -Math.PI / 6;
  neck.castShadow = true;
  stagGroup.add(neck);

  // Head
  const headGeo = new THREE.ConeGeometry(0.2, 0.7, 5);
  const head = new THREE.Mesh(headGeo, mat);
  head.rotation.x = -Math.PI / 2.2;
  head.position.set(0, 2.7, 0.9);
  head.castShadow = true;
  stagGroup.add(head);

  // Legs
  const createLeg = (x, z) => {
    const legGeo = new THREE.CylinderGeometry(0.1, 0.08, 1.4, 4);
    legGeo.translate(0, -0.7, 0);
    const leg = new THREE.Mesh(legGeo, mat);
    leg.position.set(x, 1.4, z);
    leg.castShadow = true;
    return leg;
  };

  const fL = createLeg(-0.25, 0.6);
  fL.rotation.x = -0.1;
  const fR = createLeg(0.25, 0.6);
  fR.rotation.x = 0.1;
  const bL = createLeg(-0.25, -0.6);
  const bR = createLeg(0.25, -0.6);

  stagGroup.add(fL);
  stagGroup.add(fR);
  stagGroup.add(bL);
  stagGroup.add(bR);

  // Antlers
  createAntlers(mat);

  stagGroup.scale.set(25, 25, 25);
  scene.add(stagGroup);
}

function createAntlers(material) {
  const antlerGroup = new THREE.Group();
  const beamGeo = new THREE.CylinderGeometry(0.04, 0.08, 0.8, 4);
  beamGeo.translate(0, 0.4, 0);

  const lBeam = new THREE.Mesh(beamGeo, material);
  lBeam.position.set(-0.15, 2.8, 0.8);
  lBeam.rotation.z = 0.5;
  lBeam.rotation.x = -0.2;

  const tineGeo = new THREE.ConeGeometry(0.03, 0.4, 4);
  tineGeo.translate(0, 0.2, 0);
  const lTine = new THREE.Mesh(tineGeo, material);
  lTine.position.y = 0.3;
  lTine.rotation.z = -0.8;
  lBeam.add(lTine);

  const rBeam = lBeam.clone();
  rBeam.position.set(0.15, 2.8, 0.8);
  rBeam.rotation.z = -0.5;
  rBeam.scale.x = -1;

  antlerGroup.add(lBeam);
  antlerGroup.add(rBeam);
  stagGroup.add(antlerGroup);
}

function createLightSource() {
  crossGroup = new THREE.Group();
  crossGroup.scale.set(25, 25, 25);
  crossGroup.position.set(0, 95, 12); // Positioned between antlers (scaled)

  // Core
  const coreGeo = new THREE.IcosahedronGeometry(0.1, 0);
  coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const core = new THREE.Mesh(coreGeo, coreMat);
  crossGroup.add(core);

  // Glow Shell
  const shellGeo = new THREE.IcosahedronGeometry(0.2, 1);
  shellMat = new THREE.MeshBasicMaterial({
    color: 0xffaa00,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  crossGroup.add(shell);

  // Rings
  ringMat = new THREE.MeshBasicMaterial({
    color: 0xffddbb,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.008, 3, 32), ringMat);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.004, 3, 32), ringMat);
  lightRings.push(r1, r2);
  crossGroup.add(r1);
  crossGroup.add(r2);

  // Light
  crossLight = new THREE.PointLight(0xffaa00, 3.5, 300);
  crossLight.decay = 2;
  crossGroup.add(crossLight);

  scene.add(crossGroup);
}

const stagMat = new THREE.MeshStandardMaterial({
  color: 0x1a0f05,
  roughness: 0.3,
  metalness: 0.6,
  emissive: 0x2a1a0b,
  emissiveIntensity: 0.1,
  flatShading: true
});

const STAG_BASE_EMISSIVE_INTENSITY = stagMat.emissiveIntensity;
const CROSS_BASE_INTENSITY = 3.5;
const SHELL_BASE_OPACITY = 0.6;
const RING_BASE_OPACITY = 0.8;

// --- Deer FX panel (controls stag/artifact lighting only) ---
const deerFx = {
  overdrive: 1.0,
  rampSeconds: 10,
  throb: 1.0,
  speed: 1.0,
  cross: 1.0,
  emissive: 1.0
};

function applyDeerFxPreview() {
  // Apply immediately so sliders always "do something", even outside the final ramp.
  if (crossLight) {
    crossLight.intensity = CROSS_BASE_INTENSITY * deerFx.cross;
    crossLight.distance = 300;
  }
  stagMat.emissiveIntensity = STAG_BASE_EMISSIVE_INTENSITY * deerFx.emissive;
  if (shellMat) shellMat.opacity = SHELL_BASE_OPACITY;
  if (ringMat) ringMat.opacity = RING_BASE_OPACITY;
}

function dfxBind(id, valId, decimals, onValue) {
  const el = document.getElementById(id);
  const valEl = document.getElementById(valId);
  if (!el || !valEl) return null;
  const render = () => {
    const v = Number(el.value);
    valEl.innerText = v.toFixed(decimals);
    onValue(v);
    applyDeerFxPreview();
  };
  el.addEventListener("input", render);
  return { el, render };
}

// Initialize slider values (from defaults above)
for (const [id, v] of [
  ["dfx-overdrive", deerFx.overdrive],
  ["dfx-ramp", deerFx.rampSeconds],
  ["dfx-throb", deerFx.throb],
  ["dfx-speed", deerFx.speed],
  ["dfx-cross", deerFx.cross],
  ["dfx-emissive", deerFx.emissive]
]) {
  const el = document.getElementById(id);
  if (el) el.value = String(v);
}

// Bind once + render once
const dfxOver = dfxBind("dfx-overdrive", "dfx-overdrive-val", 2, (v) => (deerFx.overdrive = v));
const dfxRamp = dfxBind("dfx-ramp", "dfx-ramp-val", 0, (v) => (deerFx.rampSeconds = v));
const dfxThrob = dfxBind("dfx-throb", "dfx-throb-val", 2, (v) => (deerFx.throb = v));
const dfxSpeed = dfxBind("dfx-speed", "dfx-speed-val", 2, (v) => (deerFx.speed = v));
const dfxCross = dfxBind("dfx-cross", "dfx-cross-val", 2, (v) => (deerFx.cross = v));
const dfxEm = dfxBind("dfx-emissive", "dfx-emissive-val", 2, (v) => (deerFx.emissive = v));
dfxOver?.render();
dfxRamp?.render();
dfxThrob?.render();
dfxSpeed?.render();
dfxCross?.render();
dfxEm?.render();

function toggleDeerFxPanel() {
  const panel = document.getElementById("deerfx-panel");
  if (!panel) return;
  panel.style.display = panel.style.display === "none" ? "block" : "none";
}
window.addEventListener("keydown", (e) => {
  if (e.key === "d" || e.key === "D") toggleDeerFxPanel();
});

createStag(stagMat);
createLightSource();

// --- HORDE GEOMETRY (match reference scene: separate parts so colors match 1:1) ---
const HORDE_SCALE = 6.0;
const HORDE_BODY_HEIGHT = 2.8; // double previous 1.4
const HORDE_BODY_TOP = 0.3;
const HORDE_BODY_BOTTOM = 0.6;
const HORDE_HEAD_RADIUS = 0.25;
const HORDE_EYE_RADIUS = 0.04;
const HORDE_HOOD_RADIUS = 0.4;
const HORDE_HOOD_HEIGHT = 0.8;

// Derived placements (keeps the same relative silhouette as the reference)
const BODY_TRANSLATE_Y = HORDE_BODY_HEIGHT * 0.5; // cylinder sits on ground
const HEAD_Y = HORDE_BODY_HEIGHT + 0.15;
const HOOD_Y = HORDE_BODY_HEIGHT + 0.5;
const EYE_Y = HORDE_BODY_HEIGHT + 0.18;
const HOOD_TIP_THRESHOLD_Y = HOOD_Y + 0.1; // matches old "2.0" being "hoodY + 0.1"

function prep(geo) {
  if (geo.attributes.uv) geo.deleteAttribute("uv");
  geo.scale(HORDE_SCALE, HORDE_SCALE, HORDE_SCALE);
  geo.computeVertexNormals();
  return geo;
}

// 1) Body (robe)
const hordeBodyGeo = prep(
  new THREE.CylinderGeometry(HORDE_BODY_TOP, HORDE_BODY_BOTTOM, HORDE_BODY_HEIGHT, 6).translate(0, BODY_TRANSLATE_Y, 0)
);
// 2) Head (skin)
const hordeHeadGeo = prep(new THREE.IcosahedronGeometry(HORDE_HEAD_RADIUS, 0).translate(0, HEAD_Y, 0.05));
// 3) Hood (robe)
const hordeHoodGeo = (() => {
  // Match reference scene hood positioning
  const hood = new THREE.ConeGeometry(HORDE_HOOD_RADIUS, HORDE_HOOD_HEIGHT, 6);
  hood.translate(0, HOOD_Y, -0.05);
  const hoodPos = hood.attributes.position;
  for (let i = 0; i < hoodPos.count; i++) {
    if (hoodPos.getY(i) > HOOD_TIP_THRESHOLD_Y) hoodPos.setZ(i, hoodPos.getZ(i) - 0.2);
  }
  return prep(hood);
})();
// 4) Eyes (match reference: void eyes, positioned on the face)
// Use an un-translated eye sphere and position via instance matrices so we can
// adjust X/Y offsets live with a slider.
const hordeEyeGeo = prep(new THREE.SphereGeometry(HORDE_EYE_RADIUS, 4, 4));

// Approximate "head height" for rope logic (scaled)
const HORDE_HEIGHT = HORDE_SCALE * (HORDE_BODY_HEIGHT + HORDE_HEAD_RADIUS + 0.2);

// Materials (Lambert like reference)
// IMPORTANT: we rely on InstancedMesh `instanceColor` (set via setColorAt),
// not per-vertex `color` attributes.
const clothMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
const skinMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
// Match reference: void eyes
const eyeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });

// --- Crowd Generation (instanced parts) ---
const instancedBody = new THREE.InstancedMesh(hordeBodyGeo, clothMat, CONFIG.instanceCount);
// Shadows on thousands of small instances tend to crush everything to black.
instancedBody.castShadow = false;
instancedBody.receiveShadow = false;
// Ensure instanceColor exists before first render so shaders compile correctly.
instancedBody.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CONFIG.instanceCount * 3), 3);
scene.add(instancedBody);

const instancedHead = new THREE.InstancedMesh(hordeHeadGeo, skinMat, CONFIG.instanceCount);
instancedHead.castShadow = false;
instancedHead.receiveShadow = false;
instancedHead.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CONFIG.instanceCount * 3), 3);
scene.add(instancedHead);

const instancedHood = new THREE.InstancedMesh(hordeHoodGeo, clothMat, CONFIG.instanceCount);
instancedHood.castShadow = false;
instancedHood.receiveShadow = false;
instancedHood.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CONFIG.instanceCount * 3), 3);
scene.add(instancedHood);

const instancedEyeL = new THREE.InstancedMesh(hordeEyeGeo, eyeMat, CONFIG.instanceCount);
scene.add(instancedEyeL);
const instancedEyeR = new THREE.InstancedMesh(hordeEyeGeo, eyeMat, CONFIG.instanceCount);
scene.add(instancedEyeR);

// (Candles removed for 1:1 reference character design)

const instanceData = [];
const dummy = new THREE.Object3D();
const GRID_SIZE = 12;
const grid = new Map();
function getKey(x, z) {
  return `${Math.floor(x / GRID_SIZE)}_${Math.floor(z / GRID_SIZE)}`;
}

let placedCount = 0;
let attempts = 0;

const _tmpMat = new THREE.Matrix4();
const _eyeLMat = new THREE.Matrix4();
const _eyeRMat = new THREE.Matrix4();
const _eyeTrans = new THREE.Matrix4();

function applyEyeMatricesForIndex(i, baseMatrix) {
  // Deterministic eye placement: same coords for everyone (plus slider).
  // Note: baseMatrix already includes each instance's rotation/scale; we do NOT
  // multiply the offsets by per-instance scale here, otherwise eyes "drift".
  const offX = (EYE_BASE_X + eyeOffset.x) * HORDE_SCALE;
  const offY = (EYE_Y + eyeOffset.y) * HORDE_SCALE;
  const offZ = EYE_BASE_Z * HORDE_SCALE;

  _eyeTrans.makeTranslation(-offX, offY, offZ);
  _eyeLMat.copy(baseMatrix).multiply(_eyeTrans);
  instancedEyeL.setMatrixAt(i, _eyeLMat);

  _eyeTrans.makeTranslation(offX, offY, offZ);
  _eyeRMat.copy(baseMatrix).multiply(_eyeTrans);
  instancedEyeR.setMatrixAt(i, _eyeRMat);
}

while (placedCount < CONFIG.instanceCount && attempts < CONFIG.instanceCount * 5) {
  attempts++;
  const angle = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * (CONFIG.ringRadiusMax - CONFIG.ringRadiusMin) + CONFIG.ringRadiusMin;
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;

  const key = getKey(x, z);
  let collision = false;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const checkKey = `${Math.floor(x / GRID_SIZE) + dx}_${Math.floor(z / GRID_SIZE) + dz}`;
      if (grid.has(checkKey)) {
        const cell = grid.get(checkKey);
        for (const pos of cell) {
          const dSq = (x - pos.x) ** 2 + (z - pos.z) ** 2;
          if (dSq < 49) {
            collision = true;
            break;
          }
        }
      }
      if (collision) break;
    }
    if (collision) break;
  }

  if (!collision) {
    dummy.position.set(x, 0, z);
    dummy.lookAt(0, 0, 0);
    // Small diversity (no dwarves): slight width/height variance
    const sx = 0.97 + Math.random() * 0.06; // 0.97–1.03
    const sy = 0.94 + Math.random() * 0.10; // 0.94–1.04
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();

    const robeColHex = robePalette[Math.floor(Math.random() * robePalette.length)];
    const col = new THREE.Color(robeColHex);
    col.offsetHSL(0, 0, (Math.random() - 0.5) * 0.1);

    const skinColHex = skinPalette[Math.floor(Math.random() * skinPalette.length)];
    const skinCol = new THREE.Color(skinColHex);

    instancedBody.setMatrixAt(placedCount, dummy.matrix);
    instancedBody.setColorAt(placedCount, col);
    instancedHood.setMatrixAt(placedCount, dummy.matrix);
    instancedHood.setColorAt(placedCount, col);

    instancedHead.setMatrixAt(placedCount, dummy.matrix);
    instancedHead.setColorAt(placedCount, skinCol);

    applyEyeMatricesForIndex(placedCount, dummy.matrix);

    instanceData.push({
      x,
      z,
      angle,
      scaleH: sy,
      scaleX: sx,
      id: placedCount,
      meshIdx: placedCount,
      baseColorHex: col.getHex()
    });

    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push({ x, z });
    placedCount++;
  }
}

instancedBody.count = placedCount;
instancedBody.instanceMatrix.needsUpdate = true;
instancedBody.instanceColor.needsUpdate = true;

instancedHood.count = placedCount;
instancedHood.instanceMatrix.needsUpdate = true;
instancedHood.instanceColor.needsUpdate = true;

instancedHead.count = placedCount;
instancedHead.instanceMatrix.needsUpdate = true;
instancedHead.instanceColor.needsUpdate = true;

instancedEyeL.count = placedCount;
instancedEyeL.instanceMatrix.needsUpdate = true;
instancedEyeR.count = placedCount;
instancedEyeR.instanceMatrix.needsUpdate = true;

// (Eye sliders removed)

// --- Ash Particles ---
const ashGeo = new THREE.BufferGeometry();
const ashPos = [];
for (let i = 0; i < CONFIG.ashCount; i++) {
  ashPos.push((Math.random() - 0.5) * 1000, Math.random() * 400, (Math.random() - 0.5) * 1000);
}
ashGeo.setAttribute("position", new THREE.Float32BufferAttribute(ashPos, 3));
const ashMat = new THREE.PointsMaterial({
  color: 0x888888,
  size: 0.6,
  transparent: true,
  opacity: 0.6,
  blending: THREE.AdditiveBlending
});
const ashSystem = new THREE.Points(ashGeo, ashMat);
scene.add(ashSystem);

// --- Holographic Countdown ---
const canvas = document.createElement("canvas");
canvas.width = 512;
canvas.height = 512;
const ctx = canvas.getContext("2d");
const numberTexture = new THREE.CanvasTexture(canvas);
const spriteMaterial = new THREE.SpriteMaterial({
  map: numberTexture,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthTest: false
});
const timerSprite = new THREE.Sprite(spriteMaterial);
timerSprite.position.set(0, 140, 0);
timerSprite.scale.set(80, 80, 1);
scene.add(timerSprite);

function updateTimerVisual(seconds) {
  ctx.clearRect(0, 0, 512, 512);
  ctx.shadowColor = "#ff0000";
  ctx.shadowBlur = seconds <= 10 ? 20 : 0;
  ctx.fillStyle = seconds <= 10 ? "#ff0000" : "#dcdcdc";
  ctx.font = 'bold 300px "Cinzel", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(Math.ceil(seconds), 256, 256);
  if (seconds <= 10) {
    ctx.beginPath();
    ctx.arc(256, 256, 220, 0, Math.PI * 2);
    ctx.lineWidth = 15;
    ctx.strokeStyle = `rgba(255, 0, 0, ${Math.random() * 0.8})`;
    ctx.stroke();
  }
  numberTexture.needsUpdate = true;
}

// --- Labels System ---
const labelGroup = new THREE.Group();
scene.add(labelGroup);

function createLabel(text, pos, isCard = false, subText = null) {
  const lCanvas = document.createElement("canvas");
  const w = isCard ? 256 : 256;
  const h = isCard ? 350 : 128;
  lCanvas.width = w;
  lCanvas.height = h;
  const lCtx = lCanvas.getContext("2d");

  if (isCard) {
    lCtx.fillStyle = "#0a0a0a";
    lCtx.fillRect(10, 10, w - 20, h - 20);
    lCtx.strokeStyle = "#8b7245";
    lCtx.lineWidth = 6;
    lCtx.strokeRect(10, 10, w - 20, h - 20);
    lCtx.lineWidth = 2;
    lCtx.strokeRect(18, 18, w - 36, h - 36);

    if (subText) {
      lCtx.fillStyle = "#888";
      lCtx.font = 'bold 24px "Cinzel"';
      lCtx.textAlign = "center";
      lCtx.fillText(subText, w / 2, 50);
    }

    lCtx.fillStyle = "#dcdcdc";
    lCtx.font = 'bold 30px "Cinzel"';
    lCtx.textAlign = "center";
    lCtx.textBaseline = "middle";
    const words = text.split(" ");
    words.forEach((word, i) => {
      lCtx.fillText(word, w / 2, h / 2 - (words.length - 1) * 15 + i * 35);
    });
  }

  const tex = new THREE.CanvasTexture(lCanvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(isCard ? 15 : 10, isCard ? 20 : 5, 1);
  sprite.position.copy(pos);
  sprite.position.y += isCard ? 35 : 18;
  sprite.renderOrder = 999;
  return sprite;
}

function clearLabels() {
  while (labelGroup.children.length > 0) {
    const child = labelGroup.children[0];
    if (child.material.map) child.material.map.dispose();
    child.material.dispose();
    labelGroup.remove(child);
  }
}

// --- Player & Game Logic ---
let playerData = null;
let partners = [];
let playerCards = ["", ""];
let partnerReceivedCards = ["", ""];
let deadIDs = new Set();
let isSwapping = false;
let playerColorHex, leftColorHex, rightColorHex;
let simulationGuesses = [null, null];
let currentSimSide = null;
let playerLight, leftLight, rightLight;

// --- UI FUNCTIONS ---
function setupInteractiveHover() {
  const slots = document.querySelectorAll(".card-slot");
  const groups = document.querySelectorAll(".card-group");
  slots.forEach((slot, index) => {
    slot.addEventListener("mouseenter", () => {
      groups[index].classList.add("active");
    });
    slot.addEventListener("mouseleave", () => {
      groups[index].classList.remove("active");
    });
  });
}
setupInteractiveHover();

window.showToast = function (msg) {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerText = msg;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
};

window.toggleUserMenu = function () {
  document.getElementById("user-menu-dropdown").classList.toggle("active");
};

window.openProfile = function (who) {
  document.querySelectorAll(".overlay").forEach((el) => el.classList.remove("active"));
  const title = document.querySelector("#profile-overlay .dialog-title");
  const mainName = document.getElementById("profile-username");
  const mainAv = document.getElementById("profile-main-avatar");
  if (who === "Self") {
    title.innerText = "MY DOSSIER";
    mainName.innerText = "Player One";
    mainAv.innerText = "ME";
  } else {
    title.innerText = "PARTNER DOSSIER";
    mainName.innerText = "Subject #894";
    mainAv.innerText = "?";
  }
  document.getElementById("profile-overlay").classList.add("active");
  document.getElementById("user-menu-dropdown").classList.remove("active");
};

window.closeProfile = function () {
  document.getElementById("profile-overlay").classList.remove("active");
};

window.openHistory = function () {
  document.querySelectorAll(".overlay").forEach((el) => el.classList.remove("active"));
  document.getElementById("history-overlay").classList.add("active");
  document.getElementById("user-menu-dropdown").classList.remove("active");
};

window.closeHistory = function () {
  document.getElementById("history-overlay").classList.remove("active");
};

window.openDialog = function (side) {
  document.querySelectorAll(".overlay").forEach((el) => el.classList.remove("active"));
  const overlay = document.getElementById("dialog-overlay");
  const avatar = document.getElementById("dialog-avatar");
  const name = document.getElementById("dialog-name");
  const hist = document.getElementById("chat-history");

  const avColor =
    side === "Left"
      ? document.getElementById("avatar-left").style.backgroundColor
      : document.getElementById("avatar-right").style.backgroundColor;
  const initial = side === "Left" ? "L" : "R";

  avatar.style.backgroundColor = avColor;
  avatar.innerText = initial;
  name.innerText = side + " Partner";
  hist.innerHTML = '<div class="msg in">The circle tightens...</div>';

  const dotId = side === "Left" ? "unread-left" : "unread-right";
  document.getElementById(dotId).style.display = "none";
  document.getElementById("trade-builder").classList.add("hidden");
  overlay.classList.add("active");
};

window.closeDialog = function () {
  document.getElementById("dialog-overlay").classList.remove("active");
};

window.sendChat = function () {
  const input = document.getElementById("chat-input");
  const txt = input.value.trim();
  if (!txt) return;
  const hist = document.getElementById("chat-history");
  const msg = document.createElement("div");
  msg.className = "msg out";
  msg.innerText = txt;
  hist.appendChild(msg);
  input.value = "";
  setTimeout(() => {
    const reply = document.createElement("div");
    reply.className = "msg in";
    reply.innerText = "Fate has been sealed.";
    hist.appendChild(reply);
    hist.scrollTop = hist.scrollHeight;
  }, 1000);
  hist.scrollTop = hist.scrollHeight;
};

window.toggleTradeBuilder = function () {
  const builder = document.getElementById("trade-builder");
  builder.classList.toggle("hidden");
  if (!builder.classList.contains("hidden")) {
    const offerSelect = document.getElementById("trade-offer-real");
    const claimSelect = document.getElementById("trade-offer-fake");
    offerSelect.innerHTML = "";
    claimSelect.innerHTML = "";
    playerCards.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.innerText = c;
      offerSelect.appendChild(opt);
    });
    TAROT_DECK.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.innerText = c;
      claimSelect.appendChild(opt);
    });
  }
};

window.sendTradeOffer = function () {
  const real = document.getElementById("trade-offer-real").value;
  const fake = document.getElementById("trade-offer-fake").value;
  if (!real || !fake) return;
  const hist = document.getElementById("chat-history");
  const msg = document.createElement("div");
  msg.className = "msg out";
  msg.style.border = "1px solid #8b7245";
  msg.innerHTML = `OFFER: <strong>${fake}</strong>`;
  hist.appendChild(msg);
  window.toggleTradeBuilder();
  setTimeout(() => {
    if (Math.random() < 0.4) {
      const reply = document.createElement("div");
      reply.className = "msg in";
      reply.style.borderColor = "#458b5e";
      reply.innerText = "I accept your offer.";
      hist.appendChild(reply);
      const partnerCard = TAROT_DECK[Math.floor(Math.random() * TAROT_DECK.length)];
      const idx = playerCards.indexOf(real);
      if (idx > -1) {
        playerCards[idx] = partnerCard;
        document.querySelector("#card-left-offer .card-name").innerText = playerCards[0];
        document.querySelector("#card-right-offer .card-name").innerText = playerCards[1];
        window.showToast("Trade Completed: Recieved " + partnerCard);
      }
    } else {
      const reply = document.createElement("div");
      reply.className = "msg in";
      reply.style.borderColor = "#8b4545";
      reply.innerText = "I decline.";
      hist.appendChild(reply);
    }
    hist.scrollTop = hist.scrollHeight;
  }, 1500);
};

window.openSimSelector = function (side) {
  // inline onclick handlers often expose a global `event`; be defensive for module builds
  const e = window.event;
  if (e?.stopPropagation) e.stopPropagation();

  currentSimSide = side;
  const overlay = document.getElementById("sim-selector-overlay");
  const gridContainer = document.getElementById("sim-grid-container");
  const helperText = document.getElementById("sim-helper-text");
  const otherIdx = side === "left" ? 1 : 0;
  const otherGuess = simulationGuesses[otherIdx];

  let baseSum = 0;
  baseSum += TAROT_DECK.indexOf(playerCards[0]);
  baseSum += TAROT_DECK.indexOf(playerCards[1]);
  let targetParity = null;
  if (otherGuess) {
    const currentSum = baseSum + TAROT_DECK.indexOf(otherGuess);
    targetParity = currentSum % 2;
    helperText.innerHTML = `Assuming <strong>${otherGuess}</strong> is held by the other partner...`;
  } else {
    helperText.innerText = "Predict the other partner's card first to see safe options.";
  }

  gridContainer.innerHTML = "";
  const sortedDeck = [...TAROT_DECK].sort((a, b) => {
    if (targetParity === null) return 0;
    const idxA = TAROT_DECK.indexOf(a);
    const idxB = TAROT_DECK.indexOf(b);
    const isSafeA = idxA % 2 === targetParity;
    const isSafeB = idxB % 2 === targetParity;
    if (isSafeA && !isSafeB) return -1;
    if (!isSafeA && isSafeB) return 1;
    return 0;
  });

  sortedDeck.forEach((cardName) => {
    const el = document.createElement("div");
    el.className = "sim-item";
    el.innerText = cardName;
    if (targetParity !== null) {
      const cIdx = TAROT_DECK.indexOf(cardName);
      if (cIdx % 2 === targetParity) el.classList.add("safe");
      else el.classList.add("deadly");
    } else {
      el.classList.add("neutral");
    }
    el.onclick = () => {
      const selVal = cardName;
      const idx = currentSimSide === "left" ? 0 : 1;
      simulationGuesses[idx] = selVal;
      const elId = currentSimSide === "left" ? "card-left-sim" : "card-right-sim";
      document.querySelector(`#${elId} .card-name`).innerText = selVal ? selVal : "?";
      const cardEl = document.getElementById(elId);
      if (selVal) cardEl.style.borderColor = "#00ffff";
      window.closeSimSelector();
    };
    gridContainer.appendChild(el);
  });
  overlay.classList.add("active");
};

window.closeSimSelector = function () {
  document.getElementById("sim-selector-overlay").classList.remove("active");
};

window.swapCards = function () {
  if (playerCards.length < 2 || isSwapping) return;
  isSwapping = true;
  const uiHand = document.getElementById("tarot-hand");
  uiHand.classList.add("swapping");
  const cLeft = document.getElementById("card-left-offer");
  const cRight = document.getElementById("card-right-offer");
  const slot1 = cLeft.closest(".card-slot");
  const slot2 = cRight.closest(".card-slot");
  const dist = slot2.getBoundingClientRect().left - slot1.getBoundingClientRect().left;
  cLeft.classList.add("animating");
  cRight.classList.add("animating");
  cLeft.style.transform = `translateX(${dist}px)`;
  cRight.style.transform = `translateX(-${dist}px)`;
  setTimeout(() => {
    let temp = playerCards[0];
    playerCards[0] = playerCards[1];
    playerCards[1] = temp;
    cLeft.style.transition = "none";
    cRight.style.transition = "none";
    cLeft.classList.remove("animating");
    cRight.classList.remove("animating");
    cLeft.style.transform = "none";
    cRight.style.transform = "none";
    // force reflow
    void cLeft.offsetHeight;
    document.querySelector("#card-left-offer .card-name").innerText = playerCards[0];
    document.querySelector("#card-right-offer .card-name").innerText = playerCards[1];
    requestAnimationFrame(() => {
      cLeft.style.transition = "";
      cRight.style.transition = "";
      uiHand.classList.remove("swapping");
      isSwapping = false;
    });
  }, 300);
};

function assignPlayerAndPartners() {
  clearLabels();
  deadIDs.clear();
  if (playerLight) scene.remove(playerLight);
  if (leftLight) scene.remove(leftLight);
  if (rightLight) scene.remove(rightLight);

  const playerIdx = Math.floor(Math.random() * placedCount);
  playerData = instanceData[playerIdx];

  const P = new THREE.Vector3(playerData.x, 0, playerData.z);
  const Center = new THREE.Vector3(0, 0, 0);
  const Forward = Center.clone().sub(P).normalize();
  const Up = new THREE.Vector3(0, 1, 0);
  const RightDir = new THREE.Vector3().crossVectors(Forward, Up).normalize();

  let leftCandidates = [];
  let rightCandidates = [];
  for (let i = 0; i < placedCount; i++) {
    if (i === playerIdx) continue;
    const other = instanceData[i];
    const OtherPos = new THREE.Vector3(other.x, 0, other.z);
    const ToOther = OtherPos.clone().sub(P);
    const distSq = ToOther.lengthSq();
    if (distSq > 30 * 30) continue;
    const dot = ToOther.clone().normalize().dot(RightDir);
    if (dot > 0.1) rightCandidates.push({ data: other, dist: distSq });
    else if (dot < -0.1) leftCandidates.push({ data: other, dist: distSq });
  }

  leftCandidates.sort((a, b) => a.dist - b.dist);
  rightCandidates.sort((a, b) => a.dist - b.dist);

  partners = [null, null];
  const colors = ["#8b4545", "#458b5e", "#455c8b", "#8b7245", "#6b458b"];
  const colL = colors[Math.floor(Math.random() * colors.length)];
  const colR = colors[Math.floor(Math.random() * colors.length)];
  leftColorHex = new THREE.Color(colL);
  rightColorHex = new THREE.Color(colR);
  playerColorHex = new THREE.Color(CONFIG.colors.player);

  playerLight = new THREE.PointLight(playerColorHex, 2, 50);
  playerLight.position.set(playerData.x, 5, playerData.z);
  scene.add(playerLight);

  if (leftCandidates.length > 0) {
    partners[0] = leftCandidates[0].data;
    const av = document.getElementById("avatar-left");
    av.style.backgroundColor = colL;
    document.getElementById("badge-left").innerHTML = Math.floor(Math.random() * 20) + " 🔥";
    leftLight = new THREE.PointLight(leftColorHex, 2, 50);
    leftLight.position.set(partners[0].x, 5, partners[0].z);
    scene.add(leftLight);
  }
  if (rightCandidates.length > 0) {
    partners[1] = rightCandidates[0].data;
    const av = document.getElementById("avatar-right");
    av.style.backgroundColor = colR;
    document.getElementById("badge-right").innerHTML = Math.floor(Math.random() * 20) + " 🔥";
    rightLight = new THREE.PointLight(rightColorHex, 2, 50);
    rightLight.position.set(partners[1].x, 5, partners[1].z);
    scene.add(rightLight);
  }

  playerCards = [
    TAROT_DECK[Math.floor(Math.random() * TAROT_DECK.length)],
    TAROT_DECK[Math.floor(Math.random() * TAROT_DECK.length)]
  ];
  partnerReceivedCards = [
    TAROT_DECK[Math.floor(Math.random() * TAROT_DECK.length)],
    TAROT_DECK[Math.floor(Math.random() * TAROT_DECK.length)]
  ];
  document.querySelector("#card-left-offer .card-name").innerText = playerCards[0];
  document.querySelector("#card-right-offer .card-name").innerText = playerCards[1];
  setTimeout(() => {
    document.getElementById("unread-left").style.display = "block";
  }, 5000);
}

const activeGroup = new THREE.Group();
scene.add(activeGroup);
const ropeGeo = new THREE.CylinderGeometry(0.2, 0.2, 1, 8);
ropeGeo.translate(0, 0.5, 0);
const ropeMat = new THREE.MeshBasicMaterial({ color: CONFIG.ropeColor, transparent: true, opacity: 0.8 });
const beamGeo = new THREE.CylinderGeometry(2, 2, 400, 8, 1, true);
beamGeo.translate(0, 200, 0);
const beamMat = new THREE.MeshBasicMaterial({
  color: 0x00ffff,
  transparent: true,
  opacity: 0.2,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});

class AnimatedCharacter {
  constructor(data, type, delay = 0) {
    this.isActive = true;
    this.data = data;
    this.type = type;
    this.startDelay = delay;
    this.hasStarted = false;
    this.isDoomed = false;

    // Build a small composite actor matching the instanced parts
    this.mesh = new THREE.Group();

    const cloth = clothMat.clone();
    const skin = skinMat.clone();
    const eyes = eyeMat.clone();

    this.body = new THREE.Mesh(hordeBodyGeo, cloth);
    this.hood = new THREE.Mesh(hordeHoodGeo, cloth);
    this.head = new THREE.Mesh(hordeHeadGeo, skin);
    this.eyeL = new THREE.Mesh(hordeEyeGeo, eyes);
    this.eyeR = new THREE.Mesh(hordeEyeGeo, eyes);
    // Position eyes in local space (scaled units); updated each frame in animate()
    this.eyeL.position.set(-(EYE_BASE_X * HORDE_SCALE), EYE_Y * HORDE_SCALE, EYE_BASE_Z * HORDE_SCALE);
    this.eyeR.position.set(EYE_BASE_X * HORDE_SCALE, EYE_Y * HORDE_SCALE, EYE_BASE_Z * HORDE_SCALE);

    this.mesh.add(this.body, this.hood, this.head, this.eyeL, this.eyeR);

    let initColor = new THREE.Color(data.baseColorHex || CONFIG.colors.base);
    if (data.id === playerData?.id) initColor = CONFIG.colors.player;
    else if (partners[0] && partners[0].id === data.id) initColor = leftColorHex;
    else if (partners[1] && partners[1].id === data.id) initColor = rightColorHex;
    const robeHex = typeof initColor === "number" ? initColor : initColor.getHex();
    this.body.material.color.setHex(robeHex);
    this.hood.material.color.setHex(robeHex);
    this.mesh.position.set(data.x, 0, data.z);
    this.mesh.rotation.y = data.angle + Math.PI;
    // Match reference: no forced extra tilt
    this.mesh.scale.set(data.scaleX ?? data.scaleH, data.scaleH, data.scaleX ?? data.scaleH);
    this.mesh.visible = false;
    activeGroup.add(this.mesh);
    this.rope = null;
    this.beam = null;
    this.timer = 0;

    if (type === "ASCEND") {
      this.rope = new THREE.Mesh(ropeGeo, ropeMat);
      this.ropeStartY = CONFIG.deathHeight;
      this.rope.position.set(data.x, this.ropeStartY, data.z);
      this.rope.scale.set(1, 0, 1);
      this.rope.visible = false;
      activeGroup.add(this.rope);
      this.phase = "rope_descend";
    } else {
      this.mesh.position.y = CONFIG.deathHeight;
      this.phase = "falling";
      this.beam = new THREE.Mesh(beamGeo, beamMat.clone());
      this.mesh.add(this.beam);
    }
  }

  toggleStatic(visible) {
    const sx = visible ? (this.data.scaleX ?? this.data.scaleH) : 0;
    const sy = visible ? this.data.scaleH : 0;
    dummy.position.set(this.data.x, 0, this.data.z);
    dummy.rotation.y = this.data.angle + Math.PI;
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    instancedBody.setMatrixAt(this.data.meshIdx, dummy.matrix);
    instancedBody.instanceMatrix.needsUpdate = true;
    instancedHood.setMatrixAt(this.data.meshIdx, dummy.matrix);
    instancedHood.instanceMatrix.needsUpdate = true;
    instancedHead.setMatrixAt(this.data.meshIdx, dummy.matrix);
    instancedHead.instanceMatrix.needsUpdate = true;
    applyEyeMatricesForIndex(this.data.meshIdx, dummy.matrix);
    instancedEyeL.instanceMatrix.needsUpdate = true;
    instancedEyeR.instanceMatrix.needsUpdate = true;

  }

  update(dt) {
    if (!this.isActive) return;
    if (this.startDelay > 0) {
      this.startDelay -= dt;
      return;
    }
    if (!this.hasStarted) {
      this.hasStarted = true;
      this.mesh.visible = true;
      if (this.rope) this.rope.visible = true;
      if (this.type === "ASCEND") this.toggleStatic(false);
    }
    this.timer += dt;
    if (this.type === "ASCEND") {
      if (this.phase === "rope_descend") {
        const headHeight = HORDE_HEIGHT * this.data.scaleH;
        const currentBottom = Math.max(headHeight, this.ropeStartY - this.timer * 400);
        this.rope.scale.y = this.ropeStartY - currentBottom;
        this.rope.position.y = currentBottom;
        if (!this.isDoomed && currentBottom - headHeight < 40) {
          this.isDoomed = true;
          // this.mesh is a Group; tint robe parts directly
          this.body?.material?.color?.setHex(CONFIG.colors.doom);
          this.hood?.material?.color?.setHex(CONFIG.colors.doom);
        }
        if (currentBottom <= headHeight) {
          this.phase = "lift";
          this.liftSpeed = 0;
          this.rope.position.y = headHeight;
        }
      } else if (this.phase === "lift") {
        this.liftSpeed += 200 * dt;
        this.mesh.position.y += this.liftSpeed * dt;
        const currentHead = this.mesh.position.y + HORDE_HEIGHT * this.data.scaleH;
        this.rope.position.y = currentHead;
        this.rope.scale.y = Math.max(0, this.ropeStartY - this.rope.position.y);
        if (this.mesh.position.y > CONFIG.deathHeight) this.destroy();
      }
    } else {
      if (this.phase === "falling") {
        const t = this.timer;
        this.mesh.position.y = CONFIG.deathHeight - 0.5 * 200 * t * t;
        if (this.beam) this.beam.material.opacity = Math.max(0, 0.2 * (1 - t / 1.5));
        if (this.mesh.position.y <= 0) {
          this.mesh.position.y = 0;
          if (this.beam) {
            this.mesh.remove(this.beam);
            this.beam = null;
          }
          this.toggleStatic(true);
          this.destroy();
        }
      }
    }
  }

  destroy() {
    this.isActive = false;
    activeGroup.remove(this.mesh);
    if (this.rope) activeGroup.remove(this.rope);
  }
}

let activeAnimations = [];

// --- Game Logic ---
let gameState = "INIT";
let timeRemaining = CONFIG.gameDuration;
const uiStatusText = document.getElementById("status-text");
const uiHand = document.getElementById("tarot-hand");

function setCameraMode(mode, targetOverride = null, lookOverride = null) {
  cameraRig.mode = mode;
  cameraRig.active = true;
  cameraRig.transitioning = true;
  if (mode === "SHOULDER") {
    controls.enabled = false;
    const p = playerData;
    const vToCenter = new THREE.Vector3(0, 0, 0).sub(new THREE.Vector3(p.x, 0, p.z)).normalize();
    const offsetDist = 55;
    const height = 25;
    cameraRig.targetPos.set(p.x - vToCenter.x * offsetDist, height, p.z - vToCenter.z * offsetDist);
    cameraRig.targetLook.set(p.x + vToCenter.x * 20, 15, p.z + vToCenter.z * 20);
  } else if (mode === "ORBIT") {
    controls.enabled = false;
    cameraRig.targetPos.set(0, 200, 500);
    cameraRig.targetLook.set(0, 0, 0);
  } else if (mode === "CINEMATIC_FOCUS" && targetOverride && lookOverride) {
    controls.enabled = false;
    cameraRig.targetPos.copy(targetOverride);
    cameraRig.targetLook.copy(lookOverride);
  }
}

function startGame() {
  gameState = "COUNTDOWN";
  timeRemaining = CONFIG.gameDuration;
  assignPlayerAndPartners();
  setCameraMode("SHOULDER");
  timerSprite.visible = true;
  uiHand.style.opacity = "1";
}

function startJudgmentSequence() {
  gameState = "CINEMATIC";
  uiStatusText.innerText = "JUDGMENT TIME";
  uiStatusText.style.color = "#ff0000";

  // Artifact reaction
  if (coreMat) {
    coreMat.color.setHex(0xff0000);
    shellMat.color.setHex(0xff0000);
    shellMat.opacity = 0.8;
  }

  timerSprite.visible = false;
  uiHand.style.opacity = "0";
  clearLabels();
  judgmentResolveAll();
}

function judgmentResolveAll() {
  const rightPartner = partners[1];
  const leftPartner = partners[0];
  if (!rightPartner || !leftPartner) return;
  setCameraMode("SHOULDER");
  const overlay = document.getElementById("resolution-overlay");
  overlay.classList.add("active");
  document.querySelector("#res-left-gave .card-name").innerText = playerCards[0];
  document.querySelector("#res-left-rec .card-name").innerText = partnerReceivedCards[0];
  document.querySelector("#res-right-gave .card-name").innerText = playerCards[1];
  document.querySelector("#res-right-rec .card-name").innerText = partnerReceivedCards[1];

  setTimeout(() => {
    const verdict = document.getElementById("final-verdict");
    const playerDied = Math.random() > 0.5;
    const leftDied = Math.random() > 0.5;
    const rightDied = Math.random() > 0.5;
    if (playerDied) {
      verdict.innerText = "CONDEMNED";
      verdict.className = "verdict show died";
    } else {
      verdict.innerText = "SURVIVED";
      verdict.className = "verdict show survived";
    }
    setTimeout(() => {
      if (playerDied) {
        activeAnimations.push(new AnimatedCharacter(playerData, "ASCEND", 0));
        deadIDs.add(playerData.id);
      }
      if (leftDied) {
        activeAnimations.push(new AnimatedCharacter(leftPartner, "ASCEND", 0.2));
        deadIDs.add(leftPartner.id);
      }
      if (rightDied) {
        activeAnimations.push(new AnimatedCharacter(rightPartner, "ASCEND", 0.4));
        deadIDs.add(rightPartner.id);
      }
    }, 500);
    setTimeout(() => {
      overlay.classList.remove("active");
      verdict.className = "verdict";
      clearLabels();
      judgmentStepMass();
    }, 5000);
  }, 2500);
}

function judgmentStepMass() {
  setCameraMode("ORBIT");
  const shuffled = instanceData.slice().sort(() => 0.5 - Math.random());
  const count = 500;
  const victimsData = [];
  for (let d of shuffled) {
    if (d.id === playerData.id) continue;
    if (deadIDs.has(d.id)) continue;
    if (victimsData.length >= count) break;
    victimsData.push(d);
    deadIDs.add(d.id);
  }
  victimsData.forEach((data, index) => {
    const delay = 1.0 + (index / count) * 3.0;
    activeAnimations.push(new AnimatedCharacter(data, "ASCEND", delay));
  });
  setTimeout(triggerReplenishment, 7000, victimsData);
}

function triggerReplenishment(vacantSpotsData) {
  gameState = "REPLENISH";
  uiStatusText.innerText = "NEW SOULS ARRIVING";
  uiStatusText.style.color = "#aaccff";
  uiStatusText.className = "";

  if (coreMat) {
    coreMat.color.setHex(0xffffff);
    shellMat.color.setHex(0xffaa00);
  }

  vacantSpotsData.forEach((data, index) => {
    const delay = (index / vacantSpotsData.length) * 2.0;
    activeAnimations.push(new AnimatedCharacter(data, "DESCEND", delay));
  });
  setTimeout(startGame, 5000);
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  let dt = clock.getDelta();
  if (dt > 0.1) dt = 0.1;
  const time = clock.getElapsedTime();

  cameraFill.position.copy(camera.position);

  // Keep AnimatedCharacter eye offsets in sync with slider
  const eyeLX = -(EYE_BASE_X + eyeOffset.x) * HORDE_SCALE;
  const eyeRX = (EYE_BASE_X + eyeOffset.x) * HORDE_SCALE;
  const eyeY = (EYE_Y + eyeOffset.y) * HORDE_SCALE;
  const eyeZ = EYE_BASE_Z * HORDE_SCALE;
  for (const anim of activeAnimations) {
    if (anim.eyeL && anim.eyeR) {
      anim.eyeL.position.set(eyeLX, eyeY, eyeZ);
      anim.eyeR.position.set(eyeRX, eyeY, eyeZ);
    }
  }

  // Flicker lights
  if (playerLight) playerLight.intensity = 2 + Math.sin(time * 10) * 0.5;
  if (leftLight) leftLight.intensity = 2 + Math.sin(time * 11) * 0.5;
  if (rightLight) rightLight.intensity = 2 + Math.sin(time * 12) * 0.5;

  // Artifact Animation (Rings)
  if (crossGroup) {
    crossGroup.position.y = 95 + Math.sin(time * 0.5) * 1.5;
    lightRings[0].rotation.x = time * 0.5;
    lightRings[0].rotation.y = time * 0.2;
    lightRings[1].rotation.x = time * -0.4;
    lightRings[1].rotation.z = time * 0.1;

    // Pulse
    if (gameState === "COUNTDOWN") {
      const pulse = (Math.sin(time * 8) + 1) * 0.5;
      // As timer nears zero, make the stag/artifact light go "over the top" and throb harder.
      const ramp = Math.max(1, deerFx.rampSeconds);
      const urgency = Math.min(1, Math.max(0, (ramp - timeRemaining) / ramp)); // last ramp seconds
      const throbFreq = (8 + urgency * 22) * deerFx.speed;
      const throb = 0.5 + 0.5 * Math.sin(time * throbFreq);
      if (coreMat) {
        coreMat.color.setHSL(0, 0, 0.5 + pulse * 0.5);
        shellMat.opacity = (0.4 + pulse * 0.2) + urgency * (0.35 + 0.55 * throb) * deerFx.overdrive;
        if (ringMat) ringMat.opacity = (RING_BASE_OPACITY - 0.25) + urgency * (0.25 + 0.5 * throb) * deerFx.overdrive;
      }
      if (crossLight) {
        crossLight.intensity =
          CROSS_BASE_INTENSITY *
          deerFx.cross *
          (1 + urgency * 10 * deerFx.overdrive) *
          (0.6 + 1.2 * throb * deerFx.throb);
        crossLight.distance = 300 + urgency * 1200;
      }
      // Make the deer itself catch the pulse (emissive ramp)
      stagMat.emissiveIntensity =
        STAG_BASE_EMISSIVE_INTENSITY + urgency * (0.9 + 0.8 * throb * deerFx.throb) * deerFx.emissive * deerFx.overdrive;
    } else if (gameState === "CINEMATIC") {
      if (coreMat) {
        coreMat.color.setHex(0xff0000);
        shellMat.color.setHex(0xff0000);
        shellMat.opacity = 0.8;
      }
    } else {
      if (coreMat) {
        coreMat.color.setHex(0xffffff);
        shellMat.color.setHex(0xffaa00);
        shellMat.opacity = SHELL_BASE_OPACITY;
      }
      if (ringMat) ringMat.opacity = RING_BASE_OPACITY;
      if (crossLight) {
        crossLight.intensity = CROSS_BASE_INTENSITY * deerFx.cross;
        crossLight.distance = 300;
      }
      stagMat.emissiveIntensity = STAG_BASE_EMISSIVE_INTENSITY * deerFx.emissive;
    }
  }

  if (cameraRig.active) {
    camera.position.lerp(cameraRig.targetPos, cameraRig.lerpSpeed * dt);
    cameraRig.currentLook.lerp(cameraRig.targetLook, cameraRig.lerpSpeed * dt);
    camera.lookAt(cameraRig.currentLook);
    const dist = camera.position.distanceTo(cameraRig.targetPos);
    if (cameraRig.transitioning && dist < 1.0) {
      cameraRig.transitioning = false;
      if (cameraRig.mode === "SHOULDER") {
        controls.enabled = true;
        controls.target.copy(cameraRig.targetLook);
        controls.autoRotate = false;
        controls.minDistance = 10;
        controls.maxDistance = 100;
        cameraRig.active = false;
      } else if (cameraRig.mode === "ORBIT") {
        controls.enabled = true;
        controls.target.set(0, 0, 0);
        controls.autoRotate = true;
        controls.minDistance = 50;
        controls.maxDistance = 1000;
        cameraRig.active = false;
      }
    }
  } else {
    controls.update();
  }

  if (gameState === "COUNTDOWN") {
    timeRemaining -= dt;
    updateTimerVisual(timeRemaining);
    if (timeRemaining <= 0) startJudgmentSequence();
  }

  const positions = ashSystem.geometry.attributes.position.array;
  for (let i = 0; i < CONFIG.ashCount; i++) {
    positions[i * 3 + 1] -= 0.1 + Math.random() * 0.2;
    positions[i * 3] += Math.sin(time + i) * 0.1;
    positions[i * 3 + 2] += Math.cos(time + i) * 0.1;
    if (positions[i * 3 + 1] < 0) positions[i * 3 + 1] = 400;
  }
  ashSystem.geometry.attributes.position.needsUpdate = true;

  activeAnimations = activeAnimations.filter((anim) => {
    anim.update(dt);
    return anim.isActive;
  });

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// After the intro quote fades, show the how-to-play modal.
// The first cycle begins when the player closes the help.
setTimeout(() => openHelp(true), INTRO_TOTAL_MS);

// Nice affordance: click the logo to reopen help.
document.getElementById("app-logo")?.addEventListener("click", () => openHelp(false));

animate();

