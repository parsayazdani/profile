// Parsa's Lab: 3D homepage scene (Three.js), modelled on the "Futuristic Neon Lab Homepage" reference.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

/* ================================================================== config */
const CONFIG = {
  // Drop a cut-out PNG (transparent background) of you sitting here and it replaces the placeholder person.
  photo: 'images/me-sitting.png',
  photoHeight: 0.66, // photo height in metres: top of hair down to forearms resting on the desk
  photoShowTop: 1, // fraction of the photo (from the top) to show above the desk
  name: 'PARSA YAZDANI',
  github: 'https://github.com/parsayazdani',
};
const CYAN = 0x3fe6e0;
const PURPLE = 0xc46bff;
const FONT = '"Montserrat", "Segoe UI", Arial, sans-serif';

// Wait (briefly) for the web font so canvas text uses it.
await Promise.race([
  Promise.all(['600 100px Montserrat', 'italic 600 100px Montserrat', '500 100px Montserrat'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});

/* ================================================================== setup */
const container = document.getElementById('lab');
const isMobile = matchMedia('(pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  document.body.classList.add('no-webgl');
  document.getElementById('lab-curtain').classList.add('up');
  throw err;
}
const DPR = Math.min(devicePixelRatio, isMobile ? 1.5 : 2);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const FOG_COLOR = 0x0b1117;
const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.006);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 80);
const camBase = new THREE.Vector3(0, 1.1, 7.1);
const camTarget = new THREE.Vector3(0, 1.1, 0);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.05, 0.97);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ================================================================== helpers */
const rand = (a, b) => a + Math.random() * (b - a);
const glow = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const neonMat = (hex, k = 3) => new THREE.MeshBasicMaterial({ color: glow(hex, k), toneMapped: false });
const neonList = [];

function canvasTex(w, h, draw, { repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

function setSpacing(g, px) { if ('letterSpacing' in g) g.letterSpacing = `${px}px`; }

function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}
const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 32) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);

function rbox(w, h, d, r, mat, x, y, z, parent) { // rounded-edge box
  const shape = new THREE.Shape();
  const hw = w / 2 - r, hh = h / 2 - r;
  shape.moveTo(-hw, -h / 2);
  shape.lineTo(hw, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  shape.lineTo(w / 2, hh); shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  shape.lineTo(-hw, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  shape.lineTo(-w / 2, -hh); shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelSegments: 3, curveSegments: 6 });
  geo.translate(0, 0, -(d - r) / 2);
  return mesh(geo, mat, x, y, z, parent);
}

const UP = new THREE.Vector3(0, 1, 0);
function limb(a, b, r, mat, parent) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const dir = B.clone().sub(A);
  const m = mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, dir.length()), 6, 16), mat, 0, 0, 0, parent);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

function neonBar(len, hex, k, x, y, z, axis = 'x', thick = 0.035) {
  const geo = axis === 'x' ? new THREE.BoxGeometry(len, thick, thick) : axis === 'y' ? new THREE.BoxGeometry(thick, len, thick) : new THREE.BoxGeometry(thick, thick, len);
  const m = mesh(geo, neonMat(hex, k), x, y, z, scene, { cast: false, receive: false });
  neonList.push(m);
  return m;
}

function radialTex(inner = 'rgba(255,255,255,1)', size = 256) {
  return canvasTex(size, size, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, inner);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
}

// 2D drawing helpers for the screens
function drawWireCube(g, cx, cy, s, color, lw = 2, rotY = 0.62, rotX = 0.5) {
  const pts = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pts.push([x, y, z]);
  const proj = ([x, y, z]) => {
    const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
    const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
    const y1 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
    return [cx + x1 * s, cy - y1 * s];
  };
  g.strokeStyle = color; g.lineWidth = lw; g.shadowColor = color; g.shadowBlur = 10;
  const line = (a, b) => { const p = proj(a), q = proj(b); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); };
  // grid on each face (3x3)
  for (let i = -1; i <= 1; i += 2 / 3) {
    for (const f of [-1, 1]) {
      line([f, -1, i], [f, 1, i]); line([f, i, -1], [f, i, 1]);
      line([-1, f, i], [1, f, i]); line([i, f, -1], [i, f, 1]);
      line([i, -1, f], [i, 1, f]); line([-1, i, f], [1, i, f]);
    }
  }
  g.shadowBlur = 0;
}

function drawWaves(g, x, y, w, h, colors) {
  colors.forEach((c, k) => {
    g.beginPath();
    g.moveTo(x, y + h);
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const v = 0.5 + 0.28 * Math.sin(u * 9 + k * 1.3) * Math.sin(u * 3.1 + k) + 0.12 * Math.sin(u * 23 + k * 2);
      g.lineTo(x + u * w, y + h - v * h * (0.8 - k * 0.12));
    }
    g.lineTo(x + w, y + h);
    g.closePath();
    const grd = g.createLinearGradient(0, y, 0, y + h);
    grd.addColorStop(0, c);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.globalAlpha = 0.55; g.fill();
    g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 2; g.stroke();
  });
}

/* ================================================================== materials */
const mWall = new THREE.MeshStandardMaterial({ color: 0x263139, roughness: 0.7, metalness: 0.25 });
const mPanel = new THREE.MeshStandardMaterial({ color: 0x33424c, roughness: 0.55, metalness: 0.35 });
const mDark = new THREE.MeshStandardMaterial({ color: 0x11171c, roughness: 0.45, metalness: 0.5 });
const mDesk = new THREE.MeshStandardMaterial({ color: 0x2a343b, roughness: 0.4, metalness: 0.35 });
const mMetal = new THREE.MeshStandardMaterial({ color: 0x55636e, roughness: 0.3, metalness: 0.85 });
const mGlass = new THREE.MeshStandardMaterial({
  color: 0xd8f4ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide,
});

/* ================================================================== room */
const ROOM = { w: 12, back: -4, front: 9, h: 4.4 };

// Glossy tile floor = a real mirror underneath a semi-transparent tiled surface.
const floorMirror = new Reflector(new THREE.PlaneGeometry(ROOM.w, ROOM.front - ROOM.back), {
  textureWidth: Math.round(innerWidth * DPR * (isMobile ? 0.4 : 0.6)),
  textureHeight: Math.round(innerHeight * DPR * (isMobile ? 0.4 : 0.6)),
  color: 0x5c6670,
  clipBias: 0.003,
});
floorMirror.rotation.x = -Math.PI / 2;
floorMirror.position.set(0, 0, (ROOM.front + ROOM.back) / 2);
scene.add(floorMirror);

const tileTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#c9d2d9'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,100,110'},${Math.random() * 0.05})`;
    g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }
  g.strokeStyle = '#7d8790'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
}, { repeat: [ROOM.w / 1.25, (ROOM.front - ROOM.back) / 1.25] });
const floorTop = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM.w, ROOM.front - ROOM.back),
  new THREE.MeshStandardMaterial({ map: tileTex, color: 0x9aa4ad, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.88 }),
);
floorTop.rotation.x = -Math.PI / 2;
floorTop.position.set(0, 0.002, (ROOM.front + ROOM.back) / 2);
floorTop.receiveShadow = true;
scene.add(floorTop);

// walls + ceiling: panelled surfaces so the room reads as a real, closed space
function wallPanelTex(repX, repY) {
  return canvasTex(512, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#3a4a55'); grd.addColorStop(1, '#2c3943');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.fillStyle = '#141b21'; // seams
    g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h);
    g.fillStyle = 'rgba(200,235,255,.10)'; // bevel highlight
    g.fillRect(6, 6, w - 6, 3); g.fillRect(6, 6, 3, h - 6);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(6, h - 4, w - 6, 4); g.fillRect(w - 4, 6, 4, h - 6);
    g.fillStyle = 'rgba(0,0,0,.18)'; // horizontal groove
    g.fillRect(6, h * 0.62, w - 6, 3);
  }, { repeat: [repX, repY] });
}
const ceilTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#26313a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#10161b'; g.fillRect(0, 0, w, 8); g.fillRect(0, 0, 8, h);
  g.fillStyle = 'rgba(200,235,255,.08)'; g.fillRect(8, 8, w - 8, 3); g.fillRect(8, 8, 3, h - 8);
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(w * 0.18, h * 0.18, w * 0.64, h * 0.64);
}, { repeat: [ROOM.w / 1.5, (ROOM.front - ROOM.back) / 1.5] });

const backWallMat = new THREE.MeshStandardMaterial({ map: wallPanelTex(ROOM.w / 1.5, 2), roughness: 0.6, metalness: 0.3 });
const sideWallMat = new THREE.MeshStandardMaterial({ map: wallPanelTex((ROOM.front - ROOM.back) / 1.5, 2), roughness: 0.6, metalness: 0.3 });
mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.h), backWallMat, 0, ROOM.h / 2, ROOM.back, scene, { cast: false });

// trims: baseboards, ceiling cornice with a soft cove light, corner pillars
const mTrim = new THREE.MeshStandardMaterial({ color: 0x1a2229, roughness: 0.4, metalness: 0.6 });
box(ROOM.w, 0.14, 0.06, mTrim, 0, 0.07, ROOM.back + 0.03);
box(ROOM.w, 0.16, 0.22, mTrim, 0, ROOM.h - 0.08, ROOM.back + 0.11);
neonBar(ROOM.w - 0.8, 0xbff4ff, 0.9, 0, ROOM.h - 0.18, ROOM.back + 0.23, 'x', 0.02);
[-1, 1].forEach((s) => {
  box(0.4, ROOM.h, 0.4, mTrim, s * (ROOM.w / 2 - 0.2), ROOM.h / 2, ROOM.back + 0.2);   // back corner pillars
  box(0.3, ROOM.h, 0.3, mTrim, s * (ROOM.w / 2 - 0.15), ROOM.h / 2, ROOM.back + 6.2); // mid side pillars
  box(0.06, 0.14, ROOM.front - ROOM.back, mTrim, s * (ROOM.w / 2 - 0.03), 0.07, (ROOM.front + ROOM.back) / 2);
  box(0.22, 0.16, ROOM.front - ROOM.back, mTrim, s * (ROOM.w / 2 - 0.11), ROOM.h - 0.08, (ROOM.front + ROOM.back) / 2);
  neonBar(ROOM.front - ROOM.back - 0.8, 0xbff4ff, 0.8, s * (ROOM.w / 2 - 0.23), ROOM.h - 0.18, (ROOM.front + ROOM.back) / 2, 'z', 0.02);
  // light washing each side wall
  const wash = new THREE.PointLight(0xa9d4ff, 7, 8, 1.6);
  wash.position.set(s * (ROOM.w / 2 - 1.2), 3.2, 0.5);
  scene.add(wash);
});

[-1, 1].forEach((s) => {
  const side = mesh(new THREE.PlaneGeometry(ROOM.front - ROOM.back, ROOM.h), sideWallMat, s * ROOM.w / 2, ROOM.h / 2, (ROOM.front + ROOM.back) / 2, scene, { cast: false });
  side.rotation.y = -s * Math.PI / 2;
  // big framed panels on the side walls
  for (let i = 0; i < 3; i++) {
    const p = rbox(2.3, 3.2, 0.12, 0.05, mPanel, s * (ROOM.w / 2 - 0.06), 2.0, ROOM.back + 1.4 + i * 2.6);
    p.rotation.y = -s * Math.PI / 2;
  }
  // purple vertical neon on the side walls, near the back corners
  const n = neonBar(1.5, PURPLE, 2.6, s * (ROOM.w / 2 - 0.15), 2.15, ROOM.back + 0.55, 'y', 0.05);
  n.userData.flick = true;
});
const ceiling = mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.front - ROOM.back), new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.7, metalness: 0.3 }), 0, ROOM.h, (ROOM.front + ROOM.back) / 2, scene, { cast: false });
ceiling.rotation.x = Math.PI / 2;

// back wall: inset main panel with a soft lighter rim
rbox(10.6, 3.9, 0.12, 0.12, mPanel, 0, 2.05, ROOM.back + 0.06);
rbox(10.3, 3.65, 0.08, 0.1, mWall, 0, 2.05, ROOM.back + 0.13);

// ceiling neon: strips above the sign, long strips running toward the viewer, purple edge strips
neonBar(2.2, 0x9ff6ff, 1.6, -2.5, ROOM.h - 0.12, ROOM.back + 0.12);
neonBar(2.2, 0x9ff6ff, 1.6, 2.5, ROOM.h - 0.12, ROOM.back + 0.12);
[-1, 1].forEach((s) => {
  neonBar(5, 0x9ff6ff, 1.3, s * 3.1, ROOM.h - 0.02, ROOM.back + 4.5, 'z', 0.09);
  neonBar(6, PURPLE, 1.4, s * 5.4, ROOM.h - 0.02, ROOM.back + 4.0, 'z', 0.06);
});

// ceiling ring light
const RING = { x: 0, y: ROOM.h - 0.38, z: -2.1 };
cyl(1.45, 1.45, 0.34, mDark, RING.x, ROOM.h - 0.17, RING.z);
cyl(1.25, 1.25, 0.05, mPanel, RING.x, ROOM.h - 0.36, RING.z);
const ring = mesh(new THREE.TorusGeometry(1.0, 0.045, 12, 96), neonMat(CYAN, 2.0), RING.x, RING.y - 0.02, RING.z, scene, { cast: false });
ring.rotation.x = Math.PI / 2;
const ring2 = mesh(new THREE.TorusGeometry(1.35, 0.02, 8, 96), neonMat(CYAN, 1.1), RING.x, ROOM.h - 0.34, RING.z, scene, { cast: false });
ring2.rotation.x = Math.PI / 2;

/* ================================================================== sign */
const signTex = canvasTex(2048, 512, (g, w, h) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.font = `600 190px ${FONT}`; setSpacing(g, 26);
  g.shadowColor = '#bffcff'; g.shadowBlur = 12; g.fillText(CONFIG.name, w / 2 + 13, 170);
  g.shadowBlur = 0; g.fillText(CONFIG.name, w / 2 + 13, 170);
  g.font = `500 64px ${FONT}`; setSpacing(g, 34);
  g.shadowBlur = 6; g.fillText('THE LAB', w / 2 + 17, 400);
  g.fillRect(w / 2 - 470, 398, 200, 6);
  g.fillRect(w / 2 + 270, 398, 200, 6);
});
const signMat = new THREE.MeshBasicMaterial({ map: signTex, color: glow(0xd8ffff, 1.35), transparent: true, toneMapped: false, depthWrite: false });
const sign = mesh(new THREE.PlaneGeometry(5.6, 1.4), signMat, 0, 3.45, ROOM.back + 0.2, scene, { cast: false, receive: false });
const signBase = signMat.color.clone();

/* ================================================================== screens */
function screen(w, h, tex, x, y, z, border = CYAN) {
  const g = new THREE.Group();
  rbox(w + 0.12, h + 0.12, 0.08, 0.05, mDark, 0, 0, 0, g);
  const s = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.05, g, { cast: false, receive: false });
  const edge = mesh(new THREE.PlaneGeometry(w + 0.05, h + 0.05), new THREE.MeshBasicMaterial({ color: glow(border, 0.9), toneMapped: false }), 0, 0, 0.045, g, { cast: false, receive: false });
  edge.renderOrder = -1;
  g.position.set(x, y, z);
  scene.add(g);
  return s;
}

const SCREEN_BG = '#061419';
const codeScreen = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = SCREEN_BG; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0d2a31'; g.fillRect(0, 0, w, 26);
  ['#ff5f7a', '#ffd166', '#4ef0c4'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(18 + i * 18, 13, 5, 0, 7); g.fill(); });
  const pal = ['#56e8ff', '#c38bff', '#7dffb0', '#ffd166', '#88a4b3', '#ff7ac8'];
  let y = 50;
  while (y < h - 20) {
    let x = 30 + Math.floor(Math.random() * 4) * 26;
    const parts = 1 + Math.floor(Math.random() * 4);
    for (let i = 0; i < parts && x < 560; i++) {
      const len = rand(26, 120);
      g.fillStyle = pal[Math.floor(Math.random() * pal.length)];
      g.globalAlpha = rand(0.65, 0.95);
      g.fillRect(x, y, Math.min(len, 580 - x), 7);
      x += len + 12;
    }
    g.globalAlpha = 1;
    y += 18;
  }
  drawWireCube(g, 810, 270, 95, '#7fe6ff', 2);
});
const waveScreen = canvasTex(512, 420, (g, w, h) => {
  g.fillStyle = SCREEN_BG; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(90,200,220,.12)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 50); g.lineTo(x, h - 30); g.stroke(); }
  for (let y = 50; y < h - 20; y += 32) { g.beginPath(); g.moveTo(16, y); g.lineTo(w - 16, y); g.stroke(); }
  g.fillStyle = '#56e8ff'; g.fillRect(20, 18, 60, 8); g.fillStyle = '#88a4b3'; g.fillRect(90, 18, 40, 8);
  drawWaves(g, 20, 120, w - 40, h - 160, ['#3fe6e0', '#2bb5c7', '#8ff3ff']);
});
const dashScreen = canvasTex(640, 420, (g, w, h) => {
  g.fillStyle = SCREEN_BG; g.fillRect(0, 0, w, h);
  g.fillStyle = '#88a4b3'; g.fillRect(24, 22, 90, 8);
  const cx = 150, cy = 215, r = 92;
  g.lineWidth = 18; g.strokeStyle = '#123038'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#3fe6e0'; g.shadowColor = '#3fe6e0'; g.shadowBlur = 16; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.72); g.stroke();
  g.shadowBlur = 0; g.fillStyle = '#e9ffff'; g.font = `600 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('72%', cx, cy + 2);
  [0.8, 0.55, 0.7, 0.4].forEach((f, i) => {
    const y = 120 + i * 60;
    g.fillStyle = '#123038'; rrect(g, 300, y, 300, 14, 7); g.fill();
    g.fillStyle = i % 2 ? '#8ff3ff' : '#3fe6e0'; rrect(g, 300, y, 300 * f, 14, 7); g.fill();
  });
  [0, 1, 2].forEach((i) => { g.fillStyle = i === 0 ? '#3fe6e0' : '#2a4a52'; g.beginPath(); g.arc(60 + i * 26, 370, 7, 0, 7); g.fill(); });
});

const screens = [
  screen(3.0, 1.55, codeScreen, 0, 2.05, ROOM.back + 0.22),
  screen(1.25, 1.0, waveScreen, -2.3, 2.35, ROOM.back + 0.22),
  screen(1.6, 1.0, dashScreen, 2.55, 2.35, ROOM.back + 0.22),
];

/* ================================================================== desk */
const DESK = { z: ROOM.back + 0.65, top: 0.94, w: 10.2, d: 0.95 };
rbox(DESK.w, 0.07, DESK.d, 0.03, mDesk, 0, DESK.top - 0.035, DESK.z);
rbox(DESK.w - 0.3, DESK.top - 0.22, DESK.d - 0.2, 0.06, mPanel, 0, (DESK.top - 0.22) / 2 + 0.02, DESK.z - 0.08);
for (let i = 0; i < 4; i++) { // cabinet door seams
  box(0.02, 0.55, 0.01, mDark, -3.8 + i * 2.55, 0.4, DESK.z + DESK.d / 2 - 0.17);
}
neonBar(2.3, CYAN, 2.6, -3.1, DESK.top - 0.17, DESK.z + DESK.d / 2 - 0.16);
neonBar(2.3, PURPLE, 2.6, 3.1, DESK.top - 0.17, DESK.z + DESK.d / 2 - 0.16);

function laptop(x, tex, rotY) {
  const g = new THREE.Group();
  rbox(0.95, 0.03, 0.62, 0.015, mMetal, 0, 0.015, 0, g);
  const lid = new THREE.Group();
  rbox(0.95, 0.62, 0.025, 0.015, mMetal, 0, 0.31, 0, lid);
  mesh(new THREE.PlaneGeometry(0.88, 0.55), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0.32, 0.014, lid, { cast: false, receive: false });
  lid.position.set(0, 0.03, -0.3);
  lid.rotation.x = -0.25;
  g.add(lid);
  g.position.set(x, DESK.top, DESK.z + 0.05);
  g.rotation.y = rotY;
  scene.add(g);
}
laptop(-2.2, canvasTex(512, 320, (g, w, h) => {
  g.fillStyle = '#071525'; g.fillRect(0, 0, w, h);
  drawWireCube(g, w / 2, h / 2, 70, '#6fb8ff', 2);
}), 0.12);
laptop(2.25, canvasTex(512, 320, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#0d0a24'); grd.addColorStop(1, '#1b0f36');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  drawWaves(g, 0, 70, w, h - 70, ['#8f6bff', '#c46bff', '#5a7dff']);
}), -0.12);

// control panel on the right of the desk
{
  const g = new THREE.Group();
  rbox(1.05, 0.42, 0.3, 0.04, mDark, 0, 0.21, 0, g);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    rbox(0.12, 0.1, 0.03, 0.015, neonMat(0x7fd9ff, 1.6), -0.36 + c * 0.16, 0.29 - r * 0.15, 0.15, g);
  }
  const knob = mesh(new THREE.TorusGeometry(0.1, 0.018, 10, 40), neonMat(PURPLE, 3), 0.3, 0.22, 0.16, g, { cast: false });
  knob.rotation.z = 0.3;
  mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 24), mMetal, 0.3, 0.22, 0.16, g).rotation.x = Math.PI / 2;
  g.position.set(3.6, DESK.top, DESK.z + 0.05);
  g.rotation.y = -0.1;
  scene.add(g);
}

/* ================================================================== shelves */
function shelf(x, y, w) {
  rbox(w, 0.06, 0.42, 0.025, mDesk, x, y, ROOM.back + 0.36);
  neonBar(w - 0.2, 0xd8ffff, 1.8, x, y - 0.04, ROOM.back + 0.52, 'x', 0.025);
}
shelf(-4.05, 2.4, 2.2);
shelf(-4.05, 1.45, 2.2);
shelf(4.4, 2.4, 1.8);
shelf(4.4, 1.52, 1.8);

// flasks
const flaskGeo = new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.172, 0.02], [0.06, 0.25], [0.048, 0.27], [0.048, 0.38], [0.058, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
const liquidGeo = new THREE.LatheGeometry([[0, 0.006], [0.152, 0.006], [0.16, 0.022], [0.1, 0.15], [0, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
function flask(x, y, z, hex, s = 1) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(flaskGeo, mGlass));
  g.add(new THREE.Mesh(liquidGeo, neonMat(hex, 1.9)));
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  scene.add(g);
  return g;
}
flask(-4.55, 1.48, ROOM.back + 0.36, 0x3ff0d0, 0.9);
flask(-4.05, 1.48, ROOM.back + 0.36, 0xff5fd8, 1.05);
{ // small device with cyan slot
  rbox(0.26, 0.34, 0.24, 0.04, mDark, -3.45, 1.65, ROOM.back + 0.36);
  neonBar(0.2, CYAN, 3, -3.45, 1.66, ROOM.back + 0.49, 'y', 0.03);
}

// VR headset
{
  const g = new THREE.Group();
  rbox(0.42, 0.22, 0.2, 0.07, mDark, 0, 0, 0, g);
  neonBar(0.32, CYAN, 2.4, 0, 0, 0, 'x', 0.03);
  scene.children.pop(); // neonBar adds to scene; move it into the headset
  const visor = neonList[neonList.length - 1];
  visor.position.set(0, 0.0, 0.105);
  g.add(visor);
  const strap = mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 30, Math.PI), mDark, 0, 0, -0.1, g);
  strap.rotation.x = Math.PI / 2;
  strap.rotation.z = Math.PI;
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.06, 16, 12), mDark, s * 0.23, 0, -0.05, g));
  g.position.set(-3.55, 2.56, ROOM.back + 0.36);
  g.rotation.y = -0.15;
  scene.add(g);
}

// plant with hanging vines
{
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f9a4e, roughness: 0.6 });
  const leafGeo = new THREE.SphereGeometry(1, 10, 8);
  const pot = new THREE.Group();
  cyl(0.17, 0.13, 0.25, mDark, 0, 0.125, 0, pot);
  for (let i = 0; i < 45; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 0.25);
    const l = mesh(leafGeo, leafMat, Math.cos(a) * r, rand(0.25, 0.55), Math.sin(a) * r * 0.7, pot);
    l.scale.set(0.09, 0.022, 0.05);
    l.rotation.set(rand(-0.8, 0.8), a, rand(-0.6, 0.6));
  }
  for (let v = 0; v < 5; v++) {
    let px = rand(-0.22, 0.22), pz = rand(0, 0.15), py = 0.3;
    const len = Math.floor(rand(7, 13));
    for (let i = 0; i < len; i++) {
      py -= 0.075; px += rand(-0.025, 0.025);
      const l = mesh(leafGeo, leafMat, px + (i % 2 ? 0.04 : -0.04), py, pz + 0.12, pot);
      l.scale.set(0.05, 0.014, 0.035);
      l.rotation.set(rand(-1, 1), rand(0, 3), rand(-0.8, 0.8));
    }
  }
  pot.position.set(-4.6, 2.43, ROOM.back + 0.3);
  scene.add(pot);
}

// books
function books(x, y, n) {
  const cols = [0x1e3f46, 0x24323b, 0x2b5b5c, 0x1a2a33, 0x3a4a55];
  let bx = x;
  for (let i = 0; i < n; i++) {
    const h = rand(0.28, 0.4), w = rand(0.05, 0.08);
    const b = box(w, h, 0.26, new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.7 }), bx, y + h / 2, ROOM.back + 0.34);
    if (i === n - 1) { b.rotation.z = 0.18; b.position.x += 0.03; }
    bx += w + 0.01;
  }
}
books(3.65, 2.43, 6);
books(3.65, 1.55, 5);

// glass orb with a wireframe inside
const orbWire = mesh(new THREE.IcosahedronGeometry(0.13, 1), new THREE.MeshBasicMaterial({ color: glow(0x6fb8ff, 2.5), wireframe: true, toneMapped: false }), 4.85, 2.66, ROOM.back + 0.36, scene, { cast: false });
mesh(new THREE.SphereGeometry(0.2, 32, 24), mGlass, 4.85, 2.66, ROOM.back + 0.36, scene, { cast: false });
cyl(0.12, 0.15, 0.06, mDark, 4.85, 2.46, ROOM.back + 0.36);

// glass cube with a purple wireframe cube inside
mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mGlass, 4.8, 1.75, ROOM.back + 0.36, scene, { cast: false });
const cubeWire = mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: glow(PURPLE, 2.6), wireframe: true, toneMapped: false }), 4.8, 1.75, ROOM.back + 0.36, scene, { cast: false });

/* ================================================================== wall menus */
const menuItems = [];
function wallMenu(side, items, yTop, x, z) {
  items.forEach((item, i) => {
    const tex = canvasTex(512, 200, (g, w, h) => {
      g.fillStyle = 'rgba(20,34,40,.92)'; rrect(g, 8, 8, w - 16, h - 16, 34); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.shadowColor = '#ffffff'; g.shadowBlur = 5;
      rrect(g, 10, 10, w - 20, h - 20, 32); g.stroke();
      g.shadowBlur = 0; g.fillStyle = '#ffffff';
      g.font = `600 58px ${FONT}`; g.textBaseline = 'middle'; setSpacing(g, 2);
      g.fillText(item.label, 150, h / 2 + 3);
      // icon
      g.lineWidth = 7; g.strokeStyle = '#fff';
      const ix = 85, iy = h / 2;
      g.beginPath();
      if (item.icon === 'home') { g.moveTo(ix - 26, iy); g.lineTo(ix, iy - 26); g.lineTo(ix + 26, iy); g.moveTo(ix - 18, iy - 6); g.lineTo(ix - 18, iy + 24); g.lineTo(ix + 18, iy + 24); g.lineTo(ix + 18, iy - 6); }
      else if (item.icon === 'box') { g.moveTo(ix, iy - 26); g.lineTo(ix + 24, iy - 13); g.lineTo(ix + 24, iy + 14); g.lineTo(ix, iy + 27); g.lineTo(ix - 24, iy + 14); g.lineTo(ix - 24, iy - 13); g.closePath(); g.moveTo(ix - 24, iy - 13); g.lineTo(ix, iy); g.lineTo(ix + 24, iy - 13); g.moveTo(ix, iy); g.lineTo(ix, iy + 27); }
      else if (item.icon === 'flask') { g.moveTo(ix - 8, iy - 26); g.lineTo(ix - 8, iy - 4); g.lineTo(ix - 24, iy + 24); g.lineTo(ix + 24, iy + 24); g.lineTo(ix + 8, iy - 4); g.lineTo(ix + 8, iy - 26); g.moveTo(ix - 14, iy - 26); g.lineTo(ix + 14, iy - 26); }
      else if (item.icon === 'gear') { g.arc(ix, iy, 13, 0, 7); g.moveTo(ix + 26, iy); g.arc(ix, iy, 26, 0, 7); }
      else if (item.icon === 'user') { g.arc(ix, iy - 10, 12, 0, 7); g.moveTo(ix - 22, iy + 26); g.quadraticCurveTo(ix, iy - 4, ix + 22, iy + 26); }
      else if (item.icon === 'info') { g.arc(ix, iy, 24, 0, 7); g.moveTo(ix, iy - 4); g.lineTo(ix, iy + 13); g.moveTo(ix, iy - 13); g.lineTo(ix, iy - 11); }
      g.stroke();
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: glow(item.color, 1.15), transparent: true, toneMapped: false });
    const m = mesh(new THREE.PlaneGeometry(1.05, 0.41), mat, x, yTop - i * 0.5, z, scene, { cast: false, receive: false });
    m.rotation.y = side * -0.75;
    const back = rbox(1.08, 0.44, 0.05, 0.04, mDark, 0, 0, -0.035, m);
    back.castShadow = false;
    menuItems.push({ mesh: m, base: mat.color.clone(), href: item.href, hover: 0, flash: 0 });
  });
}
wallMenu(-1, [
  { label: 'HOME', icon: 'home', color: CYAN },
  { label: 'PROJECTS', icon: 'box', color: CYAN, href: CONFIG.github },
  { label: 'THE LAB', icon: 'flask', color: CYAN },
  { label: 'SETTINGS', icon: 'gear', color: CYAN },
], 2.75, -5.05, -2.2);
wallMenu(1, [
  { label: 'CONTACT', icon: 'user', color: 0xd9e6ff },
  { label: 'ABOUT', icon: 'info', color: 0xd9e6ff },
], 2.4, 5.05, -2.2);

/* ================================================================== corners: tanks, cabinets, pipes */
const tankBubbles = [];
const bubbleGeo = new THREE.SphereGeometry(1, 10, 8);
const bubbleMat = new THREE.MeshBasicMaterial({ color: glow(0xe6fbff, 1.6), toneMapped: false });
[-1, 1].forEach((s) => {
  const col = s < 0 ? CYAN : PURPLE;
  const T = { x: s * 5.35, z: -3.2, r: 0.42, h: 2.9 };
  // glowing specimen tank
  cyl(T.r + 0.07, T.r + 0.1, 0.22, mMetal, T.x, 0.11, T.z);
  cyl(T.r + 0.09, T.r + 0.06, 0.16, mMetal, T.x, 0.22 + T.h + 0.08, T.z);
  mesh(new THREE.CylinderGeometry(T.r, T.r, T.h, 40, 1, true), mGlass, T.x, 0.22 + T.h / 2, T.z, scene, { cast: false });
  mesh(new THREE.CylinderGeometry(T.r * 0.96, T.r * 0.96, T.h * 0.93, 40),
    new THREE.MeshBasicMaterial({ color: glow(col, 0.7), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }),
    T.x, 0.22 + (T.h * 0.93) / 2, T.z, scene, { cast: false, receive: false });
  [0.95, 2.1].forEach((y) => {
    const r = mesh(new THREE.TorusGeometry(T.r + 0.012, 0.016, 8, 48), neonMat(col, 1.8), T.x, y, T.z, scene, { cast: false });
    r.rotation.x = Math.PI / 2;
  });
  cyl(0.06, 0.06, ROOM.h - (T.h + 0.38), mDark, T.x, (ROOM.h + T.h + 0.38) / 2, T.z, scene, 16);
  for (let i = 0; i < 22; i++) {
    const b = mesh(bubbleGeo, bubbleMat, T.x, rand(0.3, T.h), T.z, scene, { cast: false, receive: false });
    b.scale.setScalar(rand(0.012, 0.03));
    b.userData = { T, a: rand(0, Math.PI * 2), rr: rand(0, T.r * 0.8), sp: rand(0.25, 0.7), wob: rand(0, 6) };
    tankBubbles.push(b);
  }
  const tl = new THREE.PointLight(col, 4, 5, 2);
  tl.position.set(T.x - s * 0.8, 1.6, T.z + 0.3);
  scene.add(tl);

  // low storage cabinet in the back corner, with glowing handles and glassware on top
  rbox(0.7, 0.95, 1.25, 0.04, mPanel, s * 5.6, 0.475, -1.85);
  [-2.15, -1.55].forEach((z) => neonBar(0.4, col, 1.6, s * 5.235, 0.72, z, 'z', 0.02));
  box(0.01, 0.8, 0.01, mDark, s * 5.245, 0.48, -1.85);
  flask(s * 5.6, 0.95, -2.05, col, 0.75);
  flask(s * 5.55, 0.95, -1.65, s < 0 ? 0xff5fd8 : 0x3ff0d0, 0.55);

  // pipes running along the top of the side wall
  [[3.42, mMetal], [3.6, mDark], [3.78, mMetal]].forEach(([y, m]) => {
    const pipe = mesh(new THREE.CylinderGeometry(0.045, 0.045, ROOM.front - ROOM.back, 16), m, s * (ROOM.w / 2 - 0.12), y, (ROOM.front + ROOM.back) / 2, scene, { cast: false });
    pipe.rotation.x = Math.PI / 2;
  });
  for (let z = ROOM.back + 0.8; z < ROOM.front; z += 1.8) box(0.12, 0.5, 0.06, mDark, s * (ROOM.w / 2 - 0.08), 3.6, z);
  // small wall vent above the menus
  const vent = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#1a2228'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0a0e11';
    for (let y = 14; y < h - 10; y += 16) g.fillRect(12, y, w - 24, 8);
  });
  const v = mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ map: vent, roughness: 0.6, metalness: 0.5 }), s * (ROOM.w / 2 - 0.02), 3.05, -2.9, scene, { cast: false });
  v.rotation.y = -s * Math.PI / 2;
});

/* ================================================================== chair + person */
const SEAT = { x: 0, z: 0.1 };
const mChair = new THREE.MeshStandardMaterial({ color: 0x2a3a3f, roughness: 0.55, metalness: 0.2 });
const chair = new THREE.Group();
// base + floor glow ring
cyl(0.42, 0.48, 0.08, mDark, 0, 0.04, 0, chair, 48);
cyl(0.2, 0.26, 0.18, mDark, 0, 0.15, 0, chair, 32);
cyl(0.09, 0.09, 0.22, mMetal, 0, 0.32, 0, chair, 20);
const baseRing = mesh(new THREE.TorusGeometry(0.47, 0.016, 10, 80), neonMat(CYAN, 3.2), 0, 0.085, 0, chair, { cast: false });
baseRing.rotation.x = Math.PI / 2;
const floorRing = mesh(new THREE.RingGeometry(0.66, 0.7, 96), new THREE.MeshBasicMaterial({ color: glow(CYAN, 2.6), toneMapped: false, side: THREE.DoubleSide }), 0, 0.006, 0, chair, { cast: false, receive: false });
floorRing.rotation.x = -Math.PI / 2;
const floorGlow = mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,255,255,.75)'), color: glow(CYAN, 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 0, 0.008, 0, chair, { cast: false, receive: false });
floorGlow.rotation.x = -Math.PI / 2;
// seat, back, arms
rbox(0.72, 0.16, 0.66, 0.07, mChair, 0, 0.5, 0.0, chair);
const backrest = rbox(0.66, 0.95, 0.16, 0.12, mChair, 0, 1.02, -0.32, chair);
backrest.rotation.x = -0.12;
rbox(0.4, 0.17, 0.1, 0.06, mChair, 0, 1.6, -0.39, chair).rotation.x = -0.12; // headrest
[-1, 1].forEach((s) => {
  rbox(0.1, 0.08, 0.5, 0.035, mChair, s * 0.42, 0.78, 0.0, chair);
  box(0.05, 0.22, 0.05, mDark, s * 0.42, 0.65, -0.05, chair);
  // cyan accent lines on the chair sides
  const a = neonBar(0.6, CYAN, 2.4, 0, 0, 0, 'y', 0.02);
  scene.remove(a);
  a.position.set(s * 0.335, 1.0, -0.24);
  a.rotation.x = -0.12;
  chair.add(a);
  const b = neonBar(0.42, CYAN, 2.2, 0, 0, 0, 'z', 0.02);
  scene.remove(b);
  b.position.set(s * 0.475, 0.78, 0.0);
  chair.add(b);
});
chair.position.set(SEAT.x, 0, SEAT.z);
chair.scale.setScalar(0.88);
scene.add(chair);

// placeholder person: light sweater, dark trousers, white trainers, holding a glowing orb, one leg crossed
const mTop = new THREE.MeshStandardMaterial({ color: 0xd8ece6, roughness: 0.85 });
const mPants = new THREE.MeshStandardMaterial({ color: 0x1f2a31, roughness: 0.8 });
const mSkin = new THREE.MeshStandardMaterial({ color: 0xd2a98f, roughness: 0.6 });
const mHair = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.85 });
const mShoe = new THREE.MeshStandardMaterial({ color: 0xeef1f3, roughness: 0.5 });
const person = new THREE.Group();
// planted leg (viewer's right)
limb([-0.11, 0.66, -0.02], [-0.13, 0.68, 0.38], 0.085, mPants, person);
limb([-0.13, 0.68, 0.38], [-0.15, 0.1, 0.46], 0.07, mPants, person);
rbox(0.13, 0.1, 0.28, 0.04, mShoe, -0.15, 0.05, 0.53, person);
// crossed leg: ankle resting over the other knee
limb([0.11, 0.66, -0.02], [0.13, 0.74, 0.4], 0.085, mPants, person);
limb([0.13, 0.74, 0.4], [-0.25, 0.8, 0.5], 0.07, mPants, person);
const shoe2 = rbox(0.13, 0.1, 0.27, 0.04, mShoe, -0.36, 0.78, 0.53, person);
shoe2.rotation.set(0.2, -1.2, 0);
// torso
const torso = limb([0, 0.68, -0.04], [0, 1.16, -0.1], 0.18, mTop, person);
torso.scale.set(1.25, 1, 0.82);
// arms reaching to the orb in the lap
[-1, 1].forEach((s) => {
  limb([s * 0.25, 1.17, -0.08], [s * 0.29, 0.9, 0.12], 0.065, mTop, person);
  limb([s * 0.29, 0.9, 0.12], [s * 0.1, 0.92, 0.34], 0.058, mTop, person);
  mesh(new THREE.SphereGeometry(0.052, 14, 10), mSkin, s * 0.09, 0.92, 0.37, person);
});
// head, tilted down at the orb
const head = new THREE.Group();
head.position.set(0, 1.26, -0.08);
limb([0, 0, 0], [0, 0.08, 0.01], 0.05, mSkin, head);
mesh(new THREE.SphereGeometry(0.118, 28, 20), mSkin, 0, 0.19, 0.02, head);
const hair = mesh(new THREE.SphereGeometry(0.128, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), mHair, 0, 0.2, 0.0, head);
hair.rotation.x = -0.25;
const fringe = mesh(new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.35), mHair, 0, 0.26, 0.06, head);
fringe.rotation.x = 0.6;
head.rotation.x = 0.35;
person.add(head);
// the glowing holo-orb
const orb = new THREE.Group();
mesh(new THREE.SphereGeometry(0.07, 24, 16), neonMat(0x7dffc8, 2.4), 0, 0, 0, orb, { cast: false });
const orbCage = mesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshBasicMaterial({ color: glow(0x7dffc8, 2.2), wireframe: true, toneMapped: false }), 0, 0, 0, orb, { cast: false });
orb.position.set(0, 0.98, 0.4);
person.add(orb);
const orbLight = new THREE.PointLight(0x6dffc0, 0.9, 1.6, 2);
orbLight.position.set(0, 1.02, 0.5);
person.add(orbLight);
person.position.set(SEAT.x, 0, SEAT.z);
person.scale.setScalar(0.88);
scene.add(person);

// When images/me-sitting.png exists it replaces the placeholder person (the chair stays).
new THREE.TextureLoader().load(CONFIG.photo, (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const frac = CONFIG.photoShowTop;
  const W = CONFIG.photoHeight * (tex.image.width / tex.image.height), H = CONFIG.photoHeight * frac;
  tex.repeat.set(1, frac);
  tex.offset.set(0, 1 - frac);
  const photo = mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, color: 0xd6e7ee }), SEAT.x, DESK2.top - 0.03 + H / 2, SEAT.z + 0.33, scene, { receive: false });
  photo.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  scene.remove(person);
}, undefined, () => {});

/* ================================================================== front desk (hides the lower body) */
const DESK2 = { z: SEAT.z + 0.72, top: 0.76, w: 1.7, d: 0.7 };
rbox(DESK2.w, 0.06, DESK2.d, 0.03, mDesk, 0, DESK2.top, DESK2.z);                                   // top
rbox(DESK2.w - 0.1, DESK2.top - 0.04, 0.05, 0.03, mPanel, 0, (DESK2.top - 0.04) / 2, DESK2.z + DESK2.d / 2 - 0.06); // front panel
[-1, 1].forEach((s) => rbox(0.06, DESK2.top - 0.03, DESK2.d - 0.08, 0.03, mDark, s * (DESK2.w / 2 - 0.06), (DESK2.top - 0.03) / 2, DESK2.z)); // sides
neonBar(DESK2.w - 0.08, CYAN, 2.2, 0, DESK2.top - 0.035, DESK2.z + DESK2.d / 2 + 0.005, 'x', 0.022); // glowing front edge
neonBar(DESK2.w - 0.5, PURPLE, 1.6, 0, 0.08, DESK2.z + DESK2.d / 2 - 0.03, 'x', 0.02);              // floor-level strip
// panel detail: two thin seams and a small emblem
[-0.45, 0.45].forEach((x) => box(0.012, DESK2.top - 0.2, 0.005, mDark, x, DESK2.top / 2, DESK2.z + DESK2.d / 2 - 0.03));
const emblem = mesh(new THREE.RingGeometry(0.07, 0.085, 48), neonMat(CYAN, 1.8), 0, 0.42, DESK2.z + DESK2.d / 2 - 0.03, scene, { cast: false, receive: false });
// on the desk: keyboard, mug, hologram projector
rbox(0.56, 0.02, 0.18, 0.01, mDark, -0.05, DESK2.top + 0.04, DESK2.z + 0.12);
mesh(new THREE.PlaneGeometry(0.5, 0.13), new THREE.MeshBasicMaterial({ color: glow(CYAN, 0.35), transparent: true, opacity: 0.6, toneMapped: false }), -0.05, DESK2.top + 0.052, DESK2.z + 0.12, scene, { cast: false, receive: false }).rotation.x = -Math.PI / 2;
const mMug = new THREE.MeshStandardMaterial({ color: 0xe9eef1, roughness: 0.4 });
cyl(0.045, 0.04, 0.1, mMug, -0.66, DESK2.top + 0.08, DESK2.z + 0.05);
mesh(new THREE.TorusGeometry(0.028, 0.008, 8, 20), mMug, -0.62, DESK2.top + 0.08, DESK2.z + 0.05);
cyl(0.09, 0.11, 0.03, mDark, 0.66, DESK2.top + 0.045, DESK2.z + 0.02);
mesh(new THREE.RingGeometry(0.05, 0.07, 40), neonMat(CYAN, 2.4), 0.66, DESK2.top + 0.062, DESK2.z + 0.02, scene, { cast: false, receive: false }).rotation.x = -Math.PI / 2;
const holoBeam = mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.22, 24, 1, true), new THREE.MeshBasicMaterial({ color: glow(CYAN, 0.6), transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 0.66, DESK2.top + 0.17, DESK2.z + 0.02, scene, { cast: false, receive: false });
const deskHolo = mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), new THREE.MeshBasicMaterial({ color: glow(0x7fe8ff, 2.2), wireframe: true, toneMapped: false }), 0.66, DESK2.top + 0.2, DESK2.z + 0.02, scene, { cast: false });

/* ================================================================== lighting */
scene.add(new THREE.HemisphereLight(0x9fc6d6, 0x3d4655, 1.5));

const key = new THREE.SpotLight(0xe6fbff, 28, 9, 0.55, 0.7, 1.6);
key.position.set(RING.x, RING.y - 0.1, RING.z + 0.6);
key.target.position.set(SEAT.x, 0.3, SEAT.z + 0.4);
key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
key.shadow.bias = -0.0004;
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 10;
scene.add(key, key.target);

const front = new THREE.DirectionalLight(0xbcd2ff, 0.55);
front.position.set(1, 3, 9);
scene.add(front);

[
  [CYAN, -3.0, 2.3, ROOM.back + 1.2, 4],
  [CYAN, 0, 2.2, ROOM.back + 1.3, 4],
  [0x9b7bff, 3.0, 2.3, ROOM.back + 1.2, 4],
  [PURPLE, -5.3, 2.4, ROOM.back + 1.0, 5],
  [PURPLE, 5.3, 2.4, ROOM.back + 1.0, 5],
  [CYAN, -3.0, 0.6, ROOM.back + 1.3, 2.2],
  [PURPLE, 3.0, 0.6, ROOM.back + 1.3, 2.2],
].forEach(([c, x, y, z, i]) => {
  const l = new THREE.PointLight(c, i, 6, 2);
  l.position.set(x, y, z);
  scene.add(l);
});

/* ================================================================== floor buttons */
const floorButtons = [
  { label: 'PROJECTS', italic: true, color: CYAN, href: CONFIG.github },
  { label: 'CONTACT', italic: false, color: 0xd46bff, href: null }, // does nothing for now
].map((opt) => {
  const tex = canvasTex(1024, 300, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(255,255,255,.16)'); grd.addColorStop(1, 'rgba(255,255,255,.07)');
    g.fillStyle = grd; rrect(g, 24, 24, w - 48, h - 48, (h - 48) / 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 14; g.shadowColor = '#fff'; g.shadowBlur = 8;
    rrect(g, 24, 24, w - 48, h - 48, (h - 48) / 2); g.stroke();
    g.shadowBlur = 6; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${opt.italic ? 'italic ' : ''}600 96px ${FONT}`; setSpacing(g, 26);
    g.shadowBlur = 4; g.fillText(opt.label, w / 2 + 13, h / 2 + 4);
    g.shadowBlur = 0; g.fillText(opt.label, w / 2 + 13, h / 2 + 4);
  });
  const base = glow(opt.color, 1.45);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95, 0.57),
    new THREE.MeshBasicMaterial({ map: tex, color: base.clone(), transparent: true, depthWrite: false, toneMapped: false, fog: false }),
  );
  m.rotation.x = -Math.PI / 2 + 0.38;
  m.position.y = 0.11;
  m.renderOrder = 2;
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 1.3),
    new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,255,255,.8)'), color: glow(opt.color, 0.55), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.01;
  pad.renderOrder = 1;
  const light = new THREE.PointLight(opt.color, 0.7, 2.5, 2);
  light.position.y = 0.4;
  const group = new THREE.Group();
  group.add(pad, m, light);
  scene.add(group);
  return { opt, group, mesh: m, pad, light, base, hover: 0, flash: 0, href: opt.href };
});

/* ================================================================== ground fog */
const fogShared = { uTime: { value: 0 }, uMouse: { value: new THREE.Vector2(99, 99) }, uStir: { value: 0 } };
const fogVert = /* glsl */`
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const fogFrag = /* glsl */`
  uniform float uTime, uStir, uOpacity, uSeed;
  uniform vec2 uMouse;
  uniform vec3 uColor;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p * 2.03; a *= 0.5; }
    return v;
  }
  void main() {
    vec2 p = vWorld.xz;
    vec2 d = p - uMouse;
    float swirl = uStir * exp(-dot(d, d) * 0.7);
    float ang = swirl * 2.2;
    p = uMouse + mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d;
    p += normalize(d + 1e-4) * swirl * 0.6;

    float t = uTime * 0.05;
    vec2 q = p * 0.32 + uSeed;
    vec2 warp = vec2(fbm(q + vec2(t * 1.3, t * 0.4)), fbm(q + vec2(-t * 0.8, t * 1.1) + 5.2));
    float n = fbm(q * 1.5 + warp * 1.9 + vec2(t * 2.2, -t * 0.5));
    float dens = smoothstep(0.3, 0.85, n);

    // like the reference: fog hugs the side walls and the back of the room, thin in the middle
    float sides = smoothstep(2.2, 5.6, abs(vWorld.x));
    float back = smoothstep(-0.5, -3.6, vWorld.z);
    float mask = clamp(0.22 + sides * 0.9 + back * 0.65, 0.0, 1.0);
    mask *= 1.0 - smoothstep(4.5, 8.5, vWorld.z); // nothing right in front of the camera
    dens *= mask * (1.0 - swirl * 0.5);
    gl_FragColor = vec4(uColor, dens * uOpacity);
  }`;
const FOG_LAYERS = isMobile ? 7 : 12;
for (let i = 0; i < FOG_LAYERS; i++) {
  const f = i / (FOG_LAYERS - 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...fogShared,
      uOpacity: { value: THREE.MathUtils.lerp(0.34, 0.07, f) },
      uSeed: { value: i * 3.17 },
      uColor: { value: new THREE.Color(0xb7c3d6).lerp(new THREE.Color(0x9a8fc4), f * 0.6) },
    },
    vertexShader: fogVert,
    fragmentShader: fogFrag,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.front - ROOM.back), mat);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0, 0.02 + f * 0.38, (ROOM.front + ROOM.back) / 2);
  sheet.renderOrder = 5 + i;
  scene.add(sheet);
}

const dustCount = isMobile ? 50 : 90;
const dustPos = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = rand(-5.5, 5.5);
  dustPos[i * 3 + 1] = rand(0.2, 4);
  dustPos[i * 3 + 2] = rand(ROOM.back, 5);
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
  size: 0.025, map: radialTex('rgba(255,255,255,1)', 64), color: 0xcff6ff, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending,
})));

/* ================================================================== layout */
function layout() {
  const a = innerWidth / innerHeight;
  camera.aspect = a;
  const [p, c] = floorButtons;
  if (a < 0.8) { // phones / portrait
    camera.fov = 60;
    camBase.set(0, 1.5, 8.6);
    camTarget.set(0, 0.55, 0);
    p.group.position.set(0, 0, 2.7);
    c.group.position.set(0, 0, 4.2);
    floorButtons.forEach((b) => b.group.scale.setScalar(0.95));
  } else {
    // keep the back wall filling the frame on any widescreen ratio
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * 1.78);
    camera.fov = a >= 1.78 ? 40 : Math.min(52, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / a)));
    camBase.set(0, 1.1, 7.1);
    camTarget.set(0, 1.1, 0);
    p.group.position.set(-1.12, 0, 2.8);
    c.group.position.set(1.12, 0, 2.8);
    floorButtons.forEach((b) => b.group.scale.setScalar(1));
  }
  floorTop.material.opacity = a < 0.8 ? 0.95 : 0.88; // softer mirror on tall phone screens
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
  const k = DPR * (isMobile ? 0.4 : 0.6);
  floorMirror.getRenderTarget().setSize(Math.round(innerWidth * k), Math.round(innerHeight * k));
}
layout();
addEventListener('resize', layout);

/* ================================================================== interaction */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const pointer = { x: 0, y: 0 };
const fogHitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
const fogHit = new THREE.Vector3();
const clickables = [...floorButtons, ...menuItems];
let hovered = null;
let stirTarget = 0;
let lastFog = null;

function pick(cx, cy) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(clickables.map((c) => c.mesh), false)[0];
  return hit ? clickables.find((c) => c.mesh === hit.object) : null;
}

function onMove(cx, cy) {
  pointer.x = (cx / innerWidth) * 2 - 1;
  pointer.y = -(cy / innerHeight) * 2 + 1;
  hovered = pick(cx, cy);
  renderer.domElement.style.cursor = hovered ? 'pointer' : '';
  if (raycaster.ray.intersectPlane(fogHitPlane, fogHit)) {
    const p = new THREE.Vector2(fogHit.x, fogHit.z);
    const moved = lastFog ? p.distanceTo(lastFog) : 0;
    stirTarget = Math.min(1, stirTarget + moved * 0.9);
    fogShared.uMouse.value.lerp(p, lastFog ? 0.5 : 1);
    lastFog = p;
  }
  hideHint();
}
addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
renderer.domElement.addEventListener('pointerleave', () => { hovered = null; });
renderer.domElement.addEventListener('click', (e) => {
  onMove(e.clientX, e.clientY);
  const c = pick(e.clientX, e.clientY);
  if (!c) return;
  c.flash = 1;
  stirTarget = 1;
  if (c.href) window.open(c.href, '_blank', 'noopener');
});

const hint = document.getElementById('lab-hint');
if (isMobile) hint.textContent = 'tap an option on the floor';
const hintTimer = setTimeout(hideHint, 9000);
function hideHint() {
  if (!hint.classList.contains('gone') && performance.now() > 4000) {
    hint.classList.add('gone');
    clearTimeout(hintTimer);
  }
}

/* ================================================================== loop */
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
const lookAt = camTarget.clone();
let flicker = 0;
let started = false;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  const sway = reducedMotion ? 0 : 1;
  tmp.set(
    camBase.x + pointer.x * 0.3 + Math.sin(t * 0.13) * 0.08 * sway,
    camBase.y + pointer.y * 0.12 + Math.sin(t * 0.21) * 0.03 * sway,
    camBase.z,
  );
  camera.position.lerp(tmp, 1 - Math.pow(0.03, dt));
  lookAt.lerp(camTarget, 1 - Math.pow(0.03, dt));
  camera.lookAt(lookAt);

  // fog
  fogShared.uTime.value = t;
  stirTarget *= Math.pow(0.35, dt);
  fogShared.uStir.value += (stirTarget - fogShared.uStir.value) * (1 - Math.pow(0.05, dt));

  // buttons + wall menus
  for (const c of clickables) {
    c.hover += ((c === hovered ? 1 : 0) - c.hover) * (1 - Math.pow(0.001, dt));
    c.flash *= Math.pow(0.05, dt);
    const isFloor = !!c.pad;
    const pulse = isFloor ? 0.5 + 0.5 * Math.sin(t * 2.2 + c.group.position.x) : 0;
    c.mesh.material.color.copy(c.base).multiplyScalar(1 + c.hover * (isFloor ? 0.9 : 0.7) + c.flash * 2 + pulse * 0.1);
    if (isFloor) {
      c.mesh.position.y = 0.11 + c.hover * 0.06;
      c.pad.material.opacity = 0.25 + c.hover * 0.45 + c.flash * 0.5;
      c.light.intensity = 0.7 + c.hover * 3 + c.flash * 5;
    }
  }

  // small life in the scene
  orb.rotation.y += dt * 0.8;
  orbCage.rotation.x += dt * 0.4;
  orb.position.y = 0.98 + Math.sin(t * 1.6) * 0.012;
  orbLight.intensity = 0.8 + Math.sin(t * 3) * 0.15;
  orbWire.rotation.y += dt * 0.5;
  for (const b of tankBubbles) {
    const u = b.userData;
    b.position.y += u.sp * dt;
    if (b.position.y > 0.22 + u.T.h * 0.93) b.position.y = 0.3;
    const ang = u.a + Math.sin(t * 2 + u.wob) * 0.3;
    b.position.x = u.T.x + Math.cos(ang) * u.rr;
    b.position.z = u.T.z + Math.sin(ang) * u.rr;
  }
  cubeWire.rotation.y += dt * 0.6;
  cubeWire.rotation.x += dt * 0.25;
  deskHolo.rotation.y += dt * 0.9;
  deskHolo.rotation.x += dt * 0.35;
  deskHolo.position.y = DESK2.top + 0.2 + Math.sin(t * 1.5) * 0.012;
  ring.material.color.copy(glow(CYAN, 2.0 + Math.sin(t * 1.2) * 0.15));

  const arr = dustGeo.attributes.position.array;
  for (let i = 0; i < dustCount; i++) {
    arr[i * 3 + 1] += Math.sin(t * 0.5 + i) * 0.0007 + 0.0005;
    arr[i * 3] += Math.cos(t * 0.3 + i * 1.7) * 0.0005;
    if (arr[i * 3 + 1] > 4.1) arr[i * 3 + 1] = 0.2;
  }
  dustGeo.attributes.position.needsUpdate = true;

  if (flicker <= 0 && Math.random() < dt * 0.08) flicker = rand(0.12, 0.4);
  if (flicker > 0) {
    flicker -= dt;
    signMat.color.copy(signBase).multiplyScalar(Math.random() < 0.5 ? 0.35 : 1);
  } else {
    signMat.color.copy(signBase);
  }

  composer.render();

  if (!started) {
    started = true;
    camera.position.copy(camBase).add(new THREE.Vector3(0, 0.4, 2.2));
    document.getElementById('lab-curtain').classList.add('up');
  }
});
