// Klipsch ProMedia Heritage 2.1: satellite, 8-inch subwoofer, and wireless remote.
// Pure browser ES module, zero imports. Three.js is passed in by the caller.
// Units: METRES. Each returned group has its origin at the bottom centre (y = 0),
// front faces +Z, +Y up. The listening room uses 1 unit = 0.889 m, so scale by
// ROOM_UNITS_PER_METRE (1 / 0.889) when dropping these into the room (see ROOM_SCALE export).
// Axes follow the brief: satellite ~0.140 W x 0.203 H x 0.165 D, subwoofer ~0.254 W x 0.305 H x 0.381 D.

export const ROOM_UNITS_PER_METRE = 1 / 0.889;

export const KLIPSCH_DIMENSIONS_M = {
  satellite: { w: 0.14, h: 0.203, d: 0.165 },
  subwoofer: { w: 0.254, h: 0.305, d: 0.381 },
  remote: { w: 0.04, h: 0.012, d: 0.135 },
};

// ---------------------------------------------------------------- canvas helpers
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

function toTexture(THREE, canvas, { repeat = [1, 1], srgb = true } = {}) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

// Warm dark walnut veneer, vertical grain.
function walnutCanvas(seed = 11) {
  const W = 512, H = 512;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(seed);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#5a3822');
  g.addColorStop(0.35, '#6e4629');
  g.addColorStop(0.62, '#613d23');
  g.addColorStop(1, '#523220');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // broad cathedral figure
  for (let i = 0; i < 7; i++) {
    const x = r() * W;
    ctx.strokeStyle = 'rgba(26,14,7,' + (0.12 + r() * 0.16).toFixed(3) + ')';
    ctx.lineWidth = 6 + r() * 14;
    ctx.beginPath();
    for (let y = 0; y <= H; y += 8) {
      const dx = Math.sin(y * 0.012 + i) * (10 + i * 3) + Math.sin(y * 0.031 + i * 2) * 4;
      if (y === 0) ctx.moveTo(x + dx, y); else ctx.lineTo(x + dx, y);
    }
    ctx.stroke();
  }
  // fine grain lines
  for (let i = 0; i < 260; i++) {
    const x = r() * W;
    const dark = r() > 0.35;
    ctx.strokeStyle = dark
      ? 'rgba(22,11,5,' + (0.12 + r() * 0.3).toFixed(3) + ')'
      : 'rgba(150,98,58,' + (0.06 + r() * 0.14).toFixed(3) + ')';
    ctx.lineWidth = 0.4 + r() * 1.4;
    const wob = 1.5 + r() * 5;
    const ph = r() * 6.28;
    ctx.beginPath();
    for (let y = 0; y <= H; y += 6) {
      const dx = Math.sin(y * 0.02 + ph) * wob;
      if (y === 0) ctx.moveTo(x + dx, y); else ctx.lineTo(x + dx, y);
    }
    ctx.stroke();
  }
  // pores
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = 'rgba(18,9,4,' + (0.08 + r() * 0.2).toFixed(3) + ')';
    ctx.fillRect(r() * W, r() * H, 0.6 + r() * 0.8, 1.5 + r() * 4);
  }
  return c;
}

function walnutBumpCanvas(seed = 5) {
  const W = 256, H = 256;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 180; i++) {
    const x = r() * W;
    ctx.strokeStyle = r() > 0.5 ? 'rgba(40,40,40,0.35)' : 'rgba(210,210,210,0.25)';
    ctx.lineWidth = 0.5 + r() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= H; y += 8) ctx.lineTo(x + Math.sin(y * 0.03 + i) * 2, y);
    ctx.stroke();
  }
  return c;
}

// Woven dark-charcoal / salt-and-pepper heather grille cloth.
function grilleCanvas(seed = 3) {
  const S = 256;
  const c = makeCanvas(S, S);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = '#2c2c30';
  ctx.fillRect(0, 0, S, S);
  const pitch = 4;
  for (let y = 0; y < S; y += pitch) {
    for (let x = 0; x < S; x += pitch) {
      const horiz = ((x / pitch + y / pitch) & 1) === 0;
      const speck = r();
      const base = 46 + Math.floor(speck * 30);
      const light = speck > 0.82 ? 110 + Math.floor(r() * 60) : base;
      ctx.fillStyle = 'rgb(' + light + ',' + light + ',' + (light + 3) + ')';
      if (horiz) ctx.fillRect(x, y + 1, pitch, pitch - 2);
      else ctx.fillRect(x + 1, y, pitch - 2, pitch);
      // thread highlight
      ctx.fillStyle = 'rgba(190,190,195,' + (speck > 0.9 ? 0.28 : 0.07).toFixed(3) + ')';
      if (horiz) ctx.fillRect(x, y + 1, pitch, 1);
      else ctx.fillRect(x + 1, y, 1, pitch);
      // shadow gap
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      if (horiz) ctx.fillRect(x, y + pitch - 1, pitch, 1);
      else ctx.fillRect(x + pitch - 1, y, 1, pitch);
    }
  }
  return c;
}

// Brushed metal streaks (horizontal).
function brushedCanvas(seed = 9, light = 190) {
  const W = 256, H = 64;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = 'rgb(' + light + ',' + light + ',' + light + ')';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 700; i++) {
    const y = r() * H;
    const v = r() > 0.5 ? 255 : 90;
    ctx.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.05 + r() * 0.18).toFixed(3) + ')';
    ctx.lineWidth = 0.4 + r() * 0.8;
    const x = r() * W;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 20 + r() * 120, y);
    ctx.stroke();
  }
  return c;
}

// Heritage badge: brushed silver plate with copper trim and KLIPSCH wordmark.
function badgeCanvas() {
  const W = 512, H = 160;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  const brushed = brushedCanvas(4, 196);
  if (brushed) ctx.drawImage(brushed, 0, 0, W, H);
  else { ctx.fillStyle = '#c4c4c4'; ctx.fillRect(0, 0, W, H); }
  ctx.strokeStyle = '#b26a3c';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = 'rgba(60,60,64,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, W - 36, H - 36);
  ctx.fillStyle = '#1d1d20';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 70px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('KLIPSCH', W / 2, H / 2 - 8);
  ctx.fillStyle = '#8a4f2c';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('H E R I T A G E', W / 2, H / 2 + 44);
  return c;
}

// Rear amplifier plate artwork for the subwoofer.
function ampPlateCanvas() {
  const W = 512, H = 640;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#161618';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#2c2c30';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.fillStyle = '#c9c6bf';
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText('KLIPSCH', W / 2, 64);
  ctx.fillStyle = '#b26a3c';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('PROMEDIA HERITAGE 2.1', W / 2, 92);
  ctx.fillStyle = '#9a9893';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('SUBWOOFER', 128, 176);
  ctx.fillText('GAIN', 384, 176);
  // speaker output labels along the lower band
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = '#a6a39d';
  ctx.fillText('LEFT', 150, 420);
  ctx.fillText('RIGHT', 362, 420);
  ctx.fillStyle = '#7d7b77';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('SPEAKER OUTPUT', W / 2, 398);
  ctx.fillText('POWER', 110, 600);
  ctx.fillText('AC IN', 400, 600);
  return c;
}

// Remote top face: circular directional pad plus labeled buttons.
function remoteCanvas() {
  const W = 256, H = 864;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1b1d';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // wordmark near the top
  ctx.fillStyle = '#b9b6b0';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('KLIPSCH', W / 2, 60);
  // d-pad ring
  const cx = W / 2, cy = 250, R = 96;
  ctx.strokeStyle = '#34343a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#d8d6d0';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('+', cx, cy - R + 22);
  ctx.fillText('-', cx, cy + R - 22);
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('SUB', cx - R + 30, cy);
  ctx.fillText('SUB', cx + R - 30, cy);
  ctx.fillStyle = '#8f8d88';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('VOL', cx, cy - 12);
  // lower buttons labels
  const labels = [['INPUT', 470], ['MUTE', 560], ['BT', 650]];
  ctx.fillStyle = '#cfccc6';
  ctx.font = 'bold 22px Arial, sans-serif';
  for (const [t, y] of labels) ctx.fillText(t, W / 2, y + 52);
  ctx.fillStyle = '#b26a3c';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('HERITAGE', W / 2, 820);
  return c;
}

// ---------------------------------------------------------------- materials
function buildMaterials(THREE) {
  const walnutMap = toTexture(THREE, walnutCanvas());
  const walnutBump = toTexture(THREE, walnutBumpCanvas(), { srgb: false });
  const grilleMap = toTexture(THREE, grilleCanvas(), { repeat: [5, 7] });
  const grilleBump = toTexture(THREE, grilleCanvas(8), { repeat: [5, 7], srgb: false });
  return {
    walnut: new THREE.MeshStandardMaterial({ color: walnutMap ? 0xffffff : 0x3f2718, map: walnutMap, bumpMap: walnutBump, bumpScale: 0.0006, roughness: 0.46, metalness: 0.0 }),
    grille: new THREE.MeshStandardMaterial({ color: grilleMap ? 0xffffff : 0x2a2a2d, map: grilleMap, bumpMap: grilleBump, bumpScale: 0.0008, roughness: 0.96, metalness: 0 }),
    grilleFrame: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.7, metalness: 0.05 }),
    blackMatte: new THREE.MeshStandardMaterial({ color: 0x171719, roughness: 0.78, metalness: 0.04 }),
    blackSoft: new THREE.MeshStandardMaterial({ color: 0x1f1f22, roughness: 0.6, metalness: 0.08 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.92, metalness: 0 }),
    port: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xc8c8cc, map: toTexture(THREE, brushedCanvas()), roughness: 0.32, metalness: 0.85 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb26a3c, roughness: 0.35, metalness: 0.8 }),
    badge: new THREE.MeshStandardMaterial({ color: 0xffffff, map: toTexture(THREE, badgeCanvas()), emissive: 0xffffff, emissiveMap: toTexture(THREE, badgeCanvas()), emissiveIntensity: 0.18, roughness: 0.34, metalness: 0.55 }),
    red: new THREE.MeshStandardMaterial({ color: 0xa3221d, roughness: 0.45 }),
    led: new THREE.MeshStandardMaterial({ color: 0x3a7bff, emissive: 0x2f6bff, emissiveIntensity: 1.6, roughness: 0.3 }),
    knobMark: new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.5 }),
  };
}

function mesh(THREE, geo, mat, name, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function badge(THREE, mats, w, h, name) {
  const g = new THREE.Group();
  g.name = name;
  const plate = mesh(THREE, new THREE.BoxGeometry(w, h, 0.0012), mats.badge, name + '-plate');
  g.add(plate);
  const trim = mesh(THREE, new THREE.BoxGeometry(w + 0.0016, h + 0.0016, 0.0008), mats.copper, name + '-trim', 0, 0, -0.0004);
  g.add(trim);
  return g;
}

function bindingPost(THREE, mats, color, name) {
  const g = new THREE.Group();
  g.name = name;
  const base = mesh(THREE, new THREE.CylinderGeometry(0.0045, 0.005, 0.004, 16), mats.blackSoft, name + '-base');
  base.rotation.x = Math.PI / 2;
  g.add(base);
  const cap = mesh(THREE, new THREE.CylinderGeometry(0.0038, 0.0038, 0.009, 16), color === 'red' ? mats.red : mats.blackMatte, name + '-cap', 0, 0, -0.006);
  cap.rotation.x = Math.PI / 2;
  g.add(cap);
  const pin = mesh(THREE, new THREE.CylinderGeometry(0.0022, 0.0022, 0.012, 12), mats.silver, name + '-pin', 0, 0, -0.004);
  pin.rotation.x = Math.PI / 2;
  g.add(pin);
  return g;
}

// ---------------------------------------------------------------- satellite
export function createKlipschSatellite(THREE) {
  const { w: W, h: H, d: D } = KLIPSCH_DIMENSIONS_M.satellite;
  const group = new THREE.Group();
  group.name = 'klipsch-heritage-satellite';
  const mats = buildMaterials(THREE);

  // matte-black desktop pedestal: low slab with a slight forward slope, wedge-like
  const pedH = 0.016;
  const ped = mesh(THREE, new THREE.BoxGeometry(W * 0.9, pedH, D * 0.72), mats.blackMatte, 'satellite-pedestal', 0, pedH / 2, -D * 0.04);
  group.add(ped);
  const pedLip = mesh(THREE, new THREE.BoxGeometry(W * 0.92, 0.004, D * 0.2), mats.blackSoft, 'satellite-pedestal-front-lip', 0, 0.003, D * 0.26);
  pedLip.rotation.x = -0.12;
  pedLip.position.y = 0.004;
  group.add(pedLip);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    group.add(mesh(THREE, new THREE.CylinderGeometry(0.006, 0.0065, 0.002, 14), mats.rubber, 'satellite-pedestal-foot', sx * W * 0.36, 0.001, -D * 0.04 + sz * D * 0.26));
  }

  // cabinet, tilted back slightly so the front faces a touch upward
  const tilt = THREE.MathUtils.degToRad(4);
  const cabH = H - pedH - 0.004;
  const cabD = D * 0.86;
  const cab = new THREE.Group();
  cab.name = 'satellite-cabinet';
  cab.position.set(0, pedH - 0.001, -D * 0.02);
  cab.rotation.x = -tilt;
  group.add(cab);

  const body = mesh(THREE, new THREE.BoxGeometry(W, cabH, cabD), mats.walnut, 'satellite-body', 0, cabH / 2, 0);
  cab.add(body);

  // front baffle: thin black frame, recessed woven grille
  const front = cabD / 2;
  const frameT = 0.006;
  const baffle = mesh(THREE, new THREE.BoxGeometry(W - 0.002, cabH - 0.002, 0.003), mats.grilleFrame, 'satellite-baffle', 0, cabH / 2, front + 0.0012);
  cab.add(baffle);
  const grilleW = W - frameT * 2 - 0.004;
  const grilleH = cabH - frameT * 2 - 0.004;
  const grille = mesh(THREE, new THREE.BoxGeometry(grilleW, grilleH, 0.002), mats.grille, 'satellite-grille', 0, cabH / 2 - 0.001, front - 0.0015);
  cab.add(grille);
  // recess shadow lip around the grille
  const lipMat = mats.rubber;
  cab.add(mesh(THREE, new THREE.BoxGeometry(grilleW + 0.003, 0.0025, 0.004), lipMat, 'satellite-grille-lip-top', 0, cabH / 2 + grilleH / 2 + 0.0005, front + 0.0005));
  cab.add(mesh(THREE, new THREE.BoxGeometry(grilleW + 0.003, 0.0025, 0.004), lipMat, 'satellite-grille-lip-bottom', 0, cabH / 2 - grilleH / 2 - 0.0015, front + 0.0005));
  cab.add(mesh(THREE, new THREE.BoxGeometry(0.0025, grilleH + 0.003, 0.004), lipMat, 'satellite-grille-lip-left', -grilleW / 2 - 0.0012, cabH / 2 - 0.001, front + 0.0005));
  cab.add(mesh(THREE, new THREE.BoxGeometry(0.0025, grilleH + 0.003, 0.004), lipMat, 'satellite-grille-lip-right', grilleW / 2 + 0.0012, cabH / 2 - 0.001, front + 0.0005));

  // Heritage badge centered near the bottom of the grille
  const b = badge(THREE, mats, 0.04, 0.0125, 'satellite-badge');
  b.position.set(0, cabH / 2 - grilleH / 2 + 0.012, front - 0.0002);
  cab.add(b);

  // rear: bass-reflex port and binding posts
  const rear = -cabD / 2;
  const portRing = mesh(THREE, new THREE.CylinderGeometry(0.019, 0.019, 0.004, 28), mats.blackSoft, 'satellite-port-flare', 0, cabH * 0.68, rear - 0.001);
  portRing.rotation.x = Math.PI / 2;
  cab.add(portRing);
  const portHole = mesh(THREE, new THREE.CylinderGeometry(0.0145, 0.0145, 0.006, 28), mats.port, 'satellite-port', 0, cabH * 0.68, rear - 0.0015);
  portHole.rotation.x = Math.PI / 2;
  cab.add(portHole);
  const cup = mesh(THREE, new THREE.BoxGeometry(0.05, 0.034, 0.003), mats.blackMatte, 'satellite-terminal-cup', 0, cabH * 0.3, rear - 0.0012);
  cab.add(cup);
  const red = bindingPost(THREE, mats, 'red', 'satellite-terminal-red');
  red.position.set(-0.012, cabH * 0.3, rear - 0.002);
  cab.add(red);
  const blk = bindingPost(THREE, mats, 'black', 'satellite-terminal-black');
  blk.position.set(0.012, cabH * 0.3, rear - 0.002);
  cab.add(blk);

  group.userData.dimensionsM = { ...KLIPSCH_DIMENSIONS_M.satellite };
  centreFootprint(THREE, group);
  group.userData.roomScale = ROOM_UNITS_PER_METRE;
  return group;
}

// ---------------------------------------------------------------- subwoofer
export function createKlipschSubwoofer(THREE) {
  const { w: W, h: H, d: D } = KLIPSCH_DIMENSIONS_M.subwoofer;
  const group = new THREE.Group();
  group.name = 'klipsch-heritage-subwoofer';
  const mats = buildMaterials(THREE);

  const footH = 0.012;
  const cabH = H - footH;
  const cab = mesh(THREE, new THREE.BoxGeometry(W, cabH, D), mats.walnut, 'subwoofer-body', 0, footH + cabH / 2, 0);
  group.add(cab);

  // four small black rubber feet
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    group.add(mesh(THREE, new THREE.CylinderGeometry(0.016, 0.018, footH, 20), mats.rubber, 'subwoofer-foot', sx * (W / 2 - 0.032), footH / 2, sz * (D / 2 - 0.04)));
  }

  // front: recessed woven charcoal grille framed by walnut edges
  const front = D / 2;
  const edge = 0.012;
  const grilleW = W - edge * 2;
  const grilleH = cabH - edge * 2;
  const cy = footH + cabH / 2;
  group.add(mesh(THREE, new THREE.BoxGeometry(grilleW + 0.004, grilleH + 0.004, 0.004), mats.grilleFrame, 'subwoofer-grille-recess', 0, cy, front - 0.002));
  group.add(mesh(THREE, new THREE.BoxGeometry(grilleW, grilleH, 0.003), mats.grille, 'subwoofer-grille', 0, cy, front + 0.0005));
  const sb = badge(THREE, mats, 0.056, 0.0175, 'subwoofer-badge');
  sb.position.set(0, cy - grilleH / 2 + 0.018, front + 0.0026);
  group.add(sb);

  // rear: matte-black amplifier plate with knobs and power LED
  const rear = -D / 2;
  const plateW = W * 0.78;
  const plateH = cabH * 0.82;
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: toTexture(THREE, ampPlateCanvas()), roughness: 0.72, metalness: 0.1 });
  if (!plateMat.map) plateMat.color.set(0x161618);
  const plate = mesh(THREE, new THREE.BoxGeometry(plateW, plateH, 0.003), plateMat, 'subwoofer-amp-plate', 0, footH + cabH * 0.52, rear - 0.0012);
  plate.rotation.y = Math.PI; // face -Z
  group.add(plate);

  const knob = (x, y, r, name) => {
    const k = new THREE.Group();
    k.name = name;
    const body = mesh(THREE, new THREE.CylinderGeometry(r, r * 1.05, 0.016, 28), mats.blackSoft, name + '-body');
    body.rotation.x = Math.PI / 2;
    k.add(body);
    const capTop = mesh(THREE, new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.002, 28), mats.blackMatte, name + '-cap', 0, 0, -0.0085);
    capTop.rotation.x = Math.PI / 2;
    k.add(capTop);
    const mark = mesh(THREE, new THREE.BoxGeometry(0.0016, r * 0.7, 0.001), mats.knobMark, name + '-mark', 0, r * 0.45, -0.0098);
    k.add(mark);
    k.position.set(x, y, rear - 0.003);
    return k;
  };
  const ky = footH + cabH * 0.66;
  group.add(knob(-plateW * 0.25, ky, 0.017, 'subwoofer-knob-sub'));
  group.add(knob(plateW * 0.25, ky, 0.017, 'subwoofer-knob-gain'));

  // spring-clip speaker outputs for the satellites
  for (const [sx, col, nm] of [[-1, 'red', 'left'], [1, 'red', 'right']]) {
    for (const dx of [-0.008, 0.008]) {
      const clip = mesh(THREE, new THREE.BoxGeometry(0.009, 0.012, 0.008), dx < 0 ? mats.red : mats.blackMatte, 'subwoofer-output-' + nm + (dx < 0 ? '-red' : '-black'), sx * plateW * 0.25 + dx * 2.2, footH + cabH * 0.3, rear - 0.005);
      group.add(clip);
    }
  }
  // power rocker and blue power LED
  group.add(mesh(THREE, new THREE.BoxGeometry(0.02, 0.028, 0.006), mats.blackSoft, 'subwoofer-power-switch', -plateW * 0.28, footH + cabH * 0.1, rear - 0.004));
  const socket = mesh(THREE, new THREE.CylinderGeometry(0.012, 0.012, 0.006, 8), mats.blackMatte, 'subwoofer-ac-inlet', plateW * 0.28, footH + cabH * 0.1, rear - 0.003);
  socket.rotation.x = Math.PI / 2;
  group.add(socket);
  const led = mesh(THREE, new THREE.CylinderGeometry(0.0025, 0.0025, 0.003, 14), mats.led, 'subwoofer-power-led', 0, footH + cabH * 0.1, rear - 0.003);
  led.rotation.x = Math.PI / 2;
  led.castShadow = false;
  group.add(led);

  group.userData.dimensionsM = { ...KLIPSCH_DIMENSIONS_M.subwoofer };
  centreFootprint(THREE, group);
  group.userData.roomScale = ROOM_UNITS_PER_METRE;
  group.userData.topY = H; // handy for resting the remote on top
  return group;
}

// ---------------------------------------------------------------- remote
export function createKlipschRemote(THREE) {
  const { w: W, h: H, d: D } = KLIPSCH_DIMENSIONS_M.remote;
  const group = new THREE.Group();
  group.name = 'klipsch-heritage-remote';
  const mats = buildMaterials(THREE);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.72, metalness: 0.05 });
  const body = mesh(THREE, new THREE.BoxGeometry(W, H * 0.8, D), bodyMat, 'remote-body', 0, H * 0.4, 0);
  group.add(body);
  // softly rounded top shell
  const topMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: toTexture(THREE, remoteCanvas()), roughness: 0.66, metalness: 0.04 });
  if (!topMat.map) topMat.color.set(0x1b1b1d);
  const top = mesh(THREE, new THREE.BoxGeometry(W - 0.001, H * 0.2, D - 0.001), topMat, 'remote-top', 0, H * 0.9, 0);
  group.add(top);
  // bottom shell slightly narrower
  group.add(mesh(THREE, new THREE.BoxGeometry(W - 0.004, H * 0.12, D - 0.006), mats.blackMatte, 'remote-bottom', 0, H * 0.06, 0));

  // raised circular directional pad (volume up/down, sub -/+ left/right)
  const padZ = -D / 2 + D * 0.29;
  const ring = mesh(THREE, new THREE.CylinderGeometry(0.0155, 0.0155, 0.0018, 40), mats.blackSoft, 'remote-dpad', 0, H + 0.0009, padZ);
  group.add(ring);
  const center = mesh(THREE, new THREE.CylinderGeometry(0.0062, 0.0062, 0.0022, 32), bodyMat, 'remote-dpad-center', 0, H + 0.0011, padZ);
  group.add(center);

  // three subtle oval buttons below the pad
  for (let i = 0; i < 3; i++) {
    const z = -D / 2 + D * (0.545 + i * 0.104);
    const btn = mesh(THREE, new THREE.CylinderGeometry(1, 1, 0.0016, 28), mats.blackSoft, 'remote-button-' + i, 0, H + 0.0008, z);
    btn.scale.set(0.011, 1, 0.005);
    group.add(btn);
  }
  // IR window at the front tip
  group.add(mesh(THREE, new THREE.BoxGeometry(W * 0.6, H * 0.35, 0.001), new THREE.MeshStandardMaterial({ color: 0x2a1216, roughness: 0.2, metalness: 0.1 }), 'remote-ir-window', 0, H * 0.5, D / 2 + 0.0003));
  // battery door seam on the underside
  group.add(mesh(THREE, new THREE.BoxGeometry(W - 0.008, 0.0004, D * 0.45), mats.blackSoft, 'remote-battery-door', 0, 0.0002, -D * 0.2));

  group.userData.dimensionsM = { ...KLIPSCH_DIMENSIONS_M.remote };
  centreFootprint(THREE, group);
  group.userData.roomScale = ROOM_UNITS_PER_METRE;
  return group;
}

// Shift children so the footprint is centred on x = 0, z = 0 and rests on y = 0.
function centreFootprint(THREE, group) {
  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(group);
  const c = bb.getCenter(new THREE.Vector3());
  for (const child of group.children) {
    child.position.x -= c.x;
    child.position.z -= c.z;
    child.position.y -= bb.min.y;
  }
}

export default createKlipschSatellite;
