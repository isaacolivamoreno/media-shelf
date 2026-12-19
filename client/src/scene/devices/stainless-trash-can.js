// Rectangular brushed stainless-steel step/pedal trash can.
// Pure browser ES module, zero imports. Three.js is passed in by the caller.
// Units: METRES. Origin at bottom centre (y = 0), front (pedal side) faces +Z, +Y up.
// Proportions ~0.30 W x 0.44 H x 0.22 D. The listening room uses 1 unit = 0.889 m,
// so scale by ROOM_UNITS_PER_METRE (1 / 0.889) when dropping it into the room.

export const ROOM_UNITS_PER_METRE = 1 / 0.889;

export const TRASH_CAN_DIMENSIONS_M = { w: 0.3, h: 0.44, d: 0.22 };

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Vertical brushed grain (brushed finish runs top to bottom on most step cans).
function brushedSteelCanvas(seed = 21) {
  const W = 512, H = 512;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(seed);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#dfe2e6');
  g.addColorStop(0.5, '#f0f2f4');
  g.addColorStop(1, '#dcdfe3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    const x = r() * W;
    const v = r() > 0.5 ? 255 : 120;
    ctx.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.04 + r() * 0.16).toFixed(3) + ')';
    ctx.lineWidth = 0.4 + r() * 1.1;
    const y = r() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 1.2, y + 40 + r() * 220);
    ctx.stroke();
  }
  return c;
}

function brushedRoughnessCanvas(seed = 33) {
  const W = 256, H = 256;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) {
    const x = r() * W;
    const v = 70 + Math.floor(r() * 60);
    ctx.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.35)';
    ctx.lineWidth = 0.5 + r();
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  return c;
}

function toTexture(THREE, canvas, srgb = true) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function mesh(THREE, geo, mat, name, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function createStainlessTrashCan(THREE) {
  const { w: W, h: H, d: D } = TRASH_CAN_DIMENSIONS_M;
  const group = new THREE.Group();
  group.name = 'stainless-step-trash-can';

  const steelMap = toTexture(THREE, brushedSteelCanvas());
  const roughMap = toTexture(THREE, brushedRoughnessCanvas(), false);
  const steel = new THREE.MeshStandardMaterial({ color: steelMap ? 0xffffff : 0xd6dade, map: steelMap, roughnessMap: roughMap, roughness: 0.32, metalness: 0.72 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0xd4d8dc, map: steelMap, roughness: 0.36, metalness: 0.7 });
  const blackMatte = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.74, metalness: 0.06 });
  const blackSoft = new THREE.MeshStandardMaterial({ color: 0x222225, roughness: 0.6, metalness: 0.1 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95, metalness: 0 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.9, metalness: 0 });
  const pedalSteel = new THREE.MeshStandardMaterial({ color: 0xd2d5da, map: steelMap, roughness: 0.3, metalness: 0.94 });

  // base plinth: slightly inset black foot with small rubber pads
  const plinthH = 0.012;
  group.add(mesh(THREE, new THREE.BoxGeometry(W - 0.012, plinthH, D - 0.012), blackMatte, 'trash-base-plinth', 0, plinthH / 2, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    group.add(mesh(THREE, new THREE.BoxGeometry(0.03, 0.003, 0.03), rubber, 'trash-foot-pad', sx * (W / 2 - 0.03), 0.0015, sz * (D / 2 - 0.03)));
  }

  // body: brushed steel, with subtle vertical corner seams suggested by thin darker edge strips
  const rimH = 0.026;
  const lidH = 0.03;
  const bodyTop = H - rimH - lidH + 0.004;
  const bodyH = bodyTop - plinthH;
  group.add(mesh(THREE, new THREE.BoxGeometry(W, bodyH, D), steel, 'trash-body', 0, plinthH + bodyH / 2, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      group.add(mesh(THREE, new THREE.BoxGeometry(0.004, bodyH, 0.004), steelDark, 'trash-corner-seam', sx * (W / 2 - 0.001), plinthH + bodyH / 2, sz * (D / 2 - 0.001)));
    }
  }

  // matte-black top rim, slightly proud of the body
  const rimY = bodyTop + rimH / 2 - 0.002;
  const rimOuterW = W + 0.006, rimOuterD = D + 0.006;
  const wall = 0.018;
  group.add(mesh(THREE, new THREE.BoxGeometry(rimOuterW, rimH, wall), blackMatte, 'trash-rim-front', 0, rimY, rimOuterD / 2 - wall / 2));
  group.add(mesh(THREE, new THREE.BoxGeometry(rimOuterW, rimH, wall), blackMatte, 'trash-rim-back', 0, rimY, -rimOuterD / 2 + wall / 2));
  group.add(mesh(THREE, new THREE.BoxGeometry(wall, rimH, rimOuterD - wall * 2), blackMatte, 'trash-rim-left', -rimOuterW / 2 + wall / 2, rimY, 0));
  group.add(mesh(THREE, new THREE.BoxGeometry(wall, rimH, rimOuterD - wall * 2), blackMatte, 'trash-rim-right', rimOuterW / 2 - wall / 2, rimY, 0));
  // dark recessed inner rim / bin opening
  const openW = rimOuterW - wall * 2, openD = rimOuterD - wall * 2;
  group.add(mesh(THREE, new THREE.BoxGeometry(openW, 0.002, openD), inner, 'trash-inner-opening', 0, bodyTop - 0.03, 0));
  const liner = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9, side: THREE.BackSide });
  const shaft = mesh(THREE, new THREE.BoxGeometry(openW, 0.03, openD), liner, 'trash-inner-rim-shaft', 0, bodyTop - 0.015, 0);
  shaft.castShadow = false;
  group.add(shaft);

  // soft-close hinged lid: brushed steel top with a thin black edge band, hinged at the rear
  const lidBottom = H - lidH;
  const lid = new THREE.Group();
  lid.name = 'trash-lid';
  lid.add(mesh(THREE, new THREE.BoxGeometry(rimOuterW, lidH * 0.72, rimOuterD), steel, 'trash-lid-top', 0, lidH * 0.36 + lidH * 0.28, 0));
  lid.add(mesh(THREE, new THREE.BoxGeometry(rimOuterW + 0.001, lidH * 0.28, rimOuterD + 0.001), blackMatte, 'trash-lid-edge-band', 0, lidH * 0.14, 0));
  // gentle crown: a thin raised panel on the lid top
  lid.add(mesh(THREE, new THREE.BoxGeometry(rimOuterW - 0.03, 0.002, rimOuterD - 0.03), steelDark, 'trash-lid-crown', 0, lidH + 0.001, 0));
  lid.position.set(0, lidBottom, 0);
  group.add(lid);

  // subtle black rear hinge block and hinge pins
  const hinge = mesh(THREE, new THREE.BoxGeometry(W * 0.42, 0.022, 0.016), blackSoft, 'trash-rear-hinge-block', 0, lidBottom + 0.004, -rimOuterD / 2 - 0.006);
  group.add(hinge);
  for (const sx of [-1, 1]) {
    const pin = mesh(THREE, new THREE.CylinderGeometry(0.004, 0.004, 0.012, 14), blackMatte, 'trash-hinge-pin', sx * W * 0.23, lidBottom + 0.004, -rimOuterD / 2 - 0.006);
    pin.rotation.z = Math.PI / 2;
    group.add(pin);
  }
  // soft-close damper hint on the rear inner side
  group.add(mesh(THREE, new THREE.BoxGeometry(0.03, 0.012, 0.01), blackMatte, 'trash-soft-close-damper', W * 0.3, lidBottom - 0.012, -rimOuterD / 2 + 0.002));

  // wide low-profile foot pedal centered at the bottom front: steel tread with black end caps
  const pedalW = W * 0.62;
  const pedal = new THREE.Group();
  pedal.name = 'trash-pedal';
  const tread = mesh(THREE, new THREE.BoxGeometry(pedalW, 0.008, 0.05), pedalSteel, 'trash-pedal-tread', 0, 0.012, 0.012);
  tread.rotation.x = -0.08;
  pedal.add(tread);
  for (let i = 0; i < 4; i++) {
    pedal.add(mesh(THREE, new THREE.BoxGeometry(pedalW - 0.02, 0.0012, 0.002), blackSoft, 'trash-pedal-groove', 0, 0.0165, -0.004 + i * 0.011));
  }
  for (const sx of [-1, 1]) {
    pedal.add(mesh(THREE, new THREE.BoxGeometry(0.01, 0.014, 0.054), blackMatte, 'trash-pedal-end-cap', sx * (pedalW / 2 + 0.004), 0.009, 0.012));
  }
  // pedal arm running back under the body
  pedal.add(mesh(THREE, new THREE.BoxGeometry(0.03, 0.006, 0.05), blackMatte, 'trash-pedal-arm', 0, 0.005, -0.02));
  pedal.position.set(0, 0, D / 2 + 0.012);
  group.add(pedal);

  group.updateMatrixWorld(true);
  {
    const bb = new THREE.Box3().setFromObject(group);
    const c = bb.getCenter(new THREE.Vector3());
    for (const child of group.children) {
      child.position.x -= c.x;
      child.position.z -= c.z;
      child.position.y -= bb.min.y;
    }
  }
  group.userData.dimensionsM = { ...TRASH_CAN_DIMENSIONS_M };
  group.userData.roomScale = ROOM_UNITS_PER_METRE;
  group.userData.lid = lid;
  return group;
}

export default createStainlessTrashCan;
