// Marantz PM6006 integrated amplifier - procedural Three.js model.
// Pure browser ES module, zero external imports. Units: 1 unit = 440/1.8 mm.
// +Z is the front, +Y is up, the group is centered at the origin.

export const DEVICE_META = { id: 'marantz-pm6006', title: 'Marantz PM6006', brand: 'Marantz', category: 'audio_gear', setupGroup: 'Audio Devices', year: 2016, subFormat: 'Integrated Stereo Amplifier', notes: 'Symmetrical Marantz PM6006 hi-fi integrated amplifier with toroidal transformer, built-in DAC, and phono stage.', dimensionsMm: { w: 440, d: 370, h: 105 }, accentColor: '#60a5fa' };

const MM = 1.8 / 440; // mm -> scene units
const mm = (v) => v * MM;

// ---------------------------------------------------------------- helpers
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Horizontal brushed-aluminum finish on a near-black anodised surface.
function brushedFill(ctx, w, h, base, seed, strength) {
  const rnd = seededRandom(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.00)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.035)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.06)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.02)');
  g.addColorStop(1, 'rgba(255,255,255,0.00)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < h * 3; i++) {
    const y = rnd() * h;
    const a = rnd() * strength;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a * 1.4 + ')';
    ctx.lineWidth = 0.6 + rnd() * 1.2;
    const x0 = rnd() * w * 0.6;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + w * (0.3 + rnd() * 0.7), y + (rnd() - 0.5) * 0.8);
    ctx.stroke();
  }
}

function radialBrush(ctx, cx, cy, r, base) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = base; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const rnd = seededRandom(7);
  for (let i = 0; i < 1400; i++) {
    const a = rnd() * Math.PI * 2;
    const r0 = rnd() * r * 0.3;
    const r1 = r0 + r * (0.3 + rnd() * 0.7);
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + (rnd() * 0.10) + ')' : 'rgba(0,0,0,' + (rnd() * 0.18) + ')';
    ctx.lineWidth = 0.8 + rnd();
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, 'rgba(255,255,255,0.10)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

function tex(THREE, canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb !== false && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function star(ctx, cx, cy, rOuter, rInner, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function label(ctx, text, x, y, px, color, weight, spacing) {
  ctx.save();
  ctx.fillStyle = color || '#d9d9d9';
  ctx.font = (weight || '600') + ' ' + px + 'px "Arimo", "Nimbus Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(text, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- layout (mm, front view, origin at panel centre)
const PANEL_W = 284, PANEL_H = 94;      // brushed aluminium centre faceplate
const CHEEK_W = 78;                      // each moulded side cheek
const FACE_TOP = 46.5;                   // top of the front fascia above origin
const FACE_BOT = -47.5;
const FRONT_Z = 185;                     // front face of the centre panel
const CHEEK_FRONT_Z = 187;
const INPUTS = ['PHONO', 'CD', 'NETWORK', 'TUNER', 'RECORDER', 'COAXIAL', 'OPTICAL 1', 'OPTICAL 2'];

// ---------------------------------------------------------------- textures
function frontTexture(THREE) {
  const S = 8; // px per mm
  const W = PANEL_W * S, H = PANEL_H * S;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  brushedFill(ctx, W, H, '#272b34', 11, 0.09);
  // mm -> px (x from left edge, y from top edge of panel)
  const X = (xmm) => (xmm + PANEL_W / 2) * S;
  const Y = (ymm) => (FACE_TOP - ymm) * S;

  // marantz wordmark
  ctx.save();
  ctx.fillStyle = '#f4e3b2';
  ctx.font = '700 ' + (8.2 * S) + 'px "Abhaya Libre ExtraBold", "Abhaya Libre", "Tinos", serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('marantz', X(0), Y(39.2));
  ctx.restore();
  label(ctx, 'INTEGRATED AMPLIFIER PM6006', X(0), Y(33.4), 2.0 * S, '#f1f1ee', '600', 0.25 * S);
  ctx.fillStyle = '#f4e3b2';
  star(ctx, X(0), Y(29.4), 1.9 * S, 0.75 * S, 6);
  ctx.fill();

  // input indicator window
  const winL = -62, winR = 66, winT = 25.6, winB = 18.0;
  roundRect(ctx, X(winL), Y(winT), (winR - winL) * S, (winT - winB) * S, 3.6 * S);
  ctx.fillStyle = '#07080a'; ctx.fill();
  ctx.lineWidth = 0.35 * S; ctx.strokeStyle = 'rgba(120,124,130,0.55)'; ctx.stroke();
  roundRect(ctx, X(winL) + 1.5, Y(winT) + 1.5, (winR - winL) * S - 3, (winT - winB) * S - 3, 3.4 * S);
  ctx.lineWidth = 0.2 * S; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.stroke();

  const n = INPUTS.length;
  const ix0 = -57, ix1 = 61;
  const pos = INPUTS.map((_, i) => ix0 + ((ix1 - ix0) * i) / (n - 1));
  INPUTS.forEach((name, i) => label(ctx, name, X(pos[i]), Y(28.6), 1.85 * S, '#f2f2ef', '600', 0.1 * S));

  label(ctx, 'INPUT SELECTOR', X(-81), Y(20.8), 1.9 * S, '#f2f2ef', '600', 0.1 * S);
  label(ctx, 'VOLUME', X(87), Y(22.5), 1.9 * S, '#f2f2ef', '600', 0.1 * S);

  label(ctx, 'SOURCE DIRECT', X(-30.5), Y(10.2), 1.9 * S, '#f2f2ef', '600', 0.1 * S);
  label(ctx, 'A', X(-10.2), Y(10.2), 1.9 * S, '#f2f2ef', '600');
  label(ctx, 'SPEAKERS', X(0), Y(10.2), 1.9 * S, '#f2f2ef', '600', 0.1 * S);
  label(ctx, 'B', X(10.2), Y(10.2), 1.9 * S, '#f2f2ef', '600');
  label(ctx, 'LOUDNESS', X(31), Y(10.2), 1.9 * S, '#f2f2ef', '600', 0.1 * S);

  label(ctx, 'PHONES', X(-89), Y(-22.3), 1.8 * S, '#f2f2ef', '600', 0.1 * S);
  label(ctx, 'BASS', X(-51), Y(-22.3), 1.8 * S, '#f2f2ef', '600', 0.1 * S);
  label(ctx, 'TREBLE', X(-2), Y(-22.3), 1.8 * S, '#f2f2ef', '600', 0.1 * S);
  label(ctx, 'BALANCE', X(44), Y(-22.3), 1.8 * S, '#f2f2ef', '600', 0.1 * S);
  label(ctx, 'MIN', X(77.5), Y(-30), 1.6 * S, '#e8e8e4', '600');
  ctx.fillStyle = '#e8e8e4';
  ctx.beginPath(); ctx.moveTo(X(81.5), Y(-30) - 0.8 * S); ctx.lineTo(X(83), Y(-30)); ctx.lineTo(X(81.5), Y(-30) + 0.8 * S); ctx.closePath(); ctx.fill();
  label(ctx, 'MAX', X(105), Y(-30), 1.6 * S, '#e8e8e4', '600');
  ctx.beginPath(); ctx.moveTo(X(101), Y(-30) - 0.8 * S); ctx.lineTo(X(99.5), Y(-30)); ctx.lineTo(X(101), Y(-30) + 0.8 * S); ctx.closePath(); ctx.fill();

  // scale dots around the tone knobs
  const toneY = -33;
  const dots = (cx, kind) => {
    const ring = [];
    for (let k = 0; k <= 10; k++) ring.push(k);
    ring.forEach((k) => {
      const a = Math.PI * (0.72 + (0.56 * k) / 10) + Math.PI / 2; // sweep lower arc? see below
    });
  };
  void dots; void toneY;
  const knobDots = (cx, labels) => {
    // 11 dots spanning from lower-left (~215deg) through bottom to lower-right (~-35deg)
    const count = 11;
    for (let k = 0; k < count; k++) {
      const deg = 232 - (k * 284) / (count - 1); // 232 -> -52
      const a = (deg * Math.PI) / 180;
      const r = 11.2;
      const x = cx + Math.cos(a) * r, y = toneY + Math.sin(a) * r;
      ctx.fillStyle = k === 5 ? '#e6e6e6' : '#d6d6d2';
      ctx.beginPath(); ctx.arc(X(x), Y(y), (k === 5 ? 0.55 : 0.38) * S, 0, Math.PI * 2); ctx.fill();
    }
    labels.forEach(([txt, deg]) => {
      const a = (deg * Math.PI) / 180;
      const r = 13.6;
      label(ctx, txt, X(cx + Math.cos(a) * r), Y(toneY + Math.sin(a) * r), 1.7 * S, '#e8e8e4', '600');
    });
  };
  knobDots(-51, [['-', 232], ['+', -52]]);
  knobDots(-2, [['-', 232], ['+', -52]]);
  knobDots(44, [['L', 232], ['R', -52]]);

  return { texture: tex(THREE, c), inputX: pos };
}

function topTexture(THREE) {
  // top cover: 440 wide x ~355 deep (the front 15 mm is the sloped fascia lip)
  const S = 4;
  const Wm = 440, Dm = 356;
  const c = makeCanvas(Wm * S, Dm * S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#17181a'; ctx.fillRect(0, 0, c.width, c.height);
  const rnd = seededRandom(3);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rnd() * c.width, rnd() * c.height, 1.5, 1.5);
  }
  // vent field: rows of short slots. Canvas y=0 is the back edge.
  const slot = (xmm, zmm, wmm, hmm) => {
    roundRect(ctx, (xmm + Wm / 2) * S, zmm * S, wmm * S, hmm * S, (hmm * S) / 2);
    ctx.fillStyle = '#050506'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1; ctx.stroke();
  };
  const rows = [42, 62, 82, 150, 170, 190, 262, 282, 302];
  rows.forEach((z) => {
    for (let x = -150; x <= 150; x += 7.5) slot(x - 1.6, z, 3.2, 11);
  });
  // central recessed plate suggestion
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
  ctx.strokeRect((-95 + Wm / 2) * S, 112 * S, 190 * S, 30 * S);
  return tex(THREE, c);
}

function rearTexture(THREE) {
  // drawn as seen from behind: image right = unit's left (-X)
  const S = 6;
  const Wm = 440, Hm = 94;
  const c = makeCanvas(Wm * S, Hm * S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#262a32'; ctx.fillRect(0, 0, c.width, c.height);
  // convert unit coords (x mm from centre, y mm from fascia centre) to image: viewer behind sees +X on the left
  const X = (x) => (Wm / 2 - x) * S;
  const Y = (y) => (FACE_TOP - y) * S;
  const box = (x0, x1, y0, y1, title) => {
    const l = Math.min(X(x0), X(x1)), r = Math.max(X(x0), X(x1));
    roundRect(ctx, l, Y(y1), r - l, (y1 - y0) * S, 2 * S);
    ctx.strokeStyle = '#b9bcc0'; ctx.lineWidth = 0.45 * S; ctx.stroke();
    if (title) {
      ctx.fillStyle = '#262a32';
      const tw = ctx.measureText(title).width;
      void tw;
      label(ctx, title, (l + r) / 2, Y(y1), 2.6 * S, '#d4d6d8', '700', 0.2 * S);
      // knock out the border behind the title
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.font = '700 ' + 2.6 * S + 'px "Arimo", Arial, sans-serif';
      const w = ctx.measureText(title).width + 3 * S;
      ctx.fillRect((l + r) / 2 - w / 2, Y(y1) - 1.8 * S, w, 3.6 * S);
      ctx.restore();
      label(ctx, title, (l + r) / 2, Y(y1), 2.6 * S, '#d4d6d8', '700', 0.2 * S);
    }
  };
  box(205, 92, 14, 41, 'DIGITAL AUDIO IN');
  box(205, 150, -42, 6, null);
  box(145, 94, -42, 6, null);
  box(88, 36, -42, 6, null);
  box(30, -52, -42, 41, 'SPEAKERS');
  label(ctx, 'COAXIAL', X(190), Y(33), 2.3 * S, '#d4d6d8', '600');
  label(ctx, '1  OPTICAL  2', X(128), Y(33), 2.3 * S, '#d4d6d8', '600');
  label(ctx, 'PHONO', X(181), Y(1), 2.2 * S, '#d4d6d8', '600');
  label(ctx, 'TUNER    CD    NETWORK   RECORDER', X(122), Y(1), 2.0 * S, '#d4d6d8', '600');
  label(ctx, 'RECORDER', X(63), Y(1), 2.2 * S, '#d4d6d8', '600');
  label(ctx, 'AUDIO IN', X(160), Y(-39), 2.2 * S, '#c8cacc', '600', 0.2 * S);
  label(ctx, 'AUDIO OUT', X(63), Y(-39), 2.2 * S, '#c8cacc', '600', 0.2 * S);
  label(ctx, 'SIGNAL GND', X(208), Y(-8), 1.8 * S, '#c8cacc', '600');
  label(ctx, 'IMPEDANCE : A', X(-31), Y(33), 1.9 * S, '#c8cacc', '600');
  label(ctx, '4-16Ω', X(-44), Y(28.5), 1.8 * S, '#c8cacc', '600');
  label(ctx, 'B', X(-31), Y(8), 1.9 * S, '#c8cacc', '600');
  label(ctx, '8-16Ω', X(-44), Y(4), 1.8 * S, '#c8cacc', '600');
  label(ctx, 'marantz', X(-95), Y(34), 5.5 * S, '#e8e8e8', '700');
  label(ctx, 'MODEL NO. PM6006', X(-97), Y(28), 2.2 * S, '#d0d0d0', '600');
  label(ctx, '230V ~ 50/60Hz', X(-99), Y(23.5), 2.0 * S, '#d0d0d0', '600');
  label(ctx, '155W', X(-99), Y(19.5), 2.0 * S, '#d0d0d0', '600');
  // serial sticker
  ctx.fillStyle = '#e9e9e6'; ctx.fillRect(X(-120), Y(27), 44 * S, 7 * S);
  for (let i = 0; i < 34; i++) { ctx.fillStyle = '#111'; const bw = (i % 3 === 0 ? 0.7 : 0.35) * S; ctx.fillRect(X(-120) + (3 + i * 1.15) * S, Y(27) + 1 * S, bw, 4 * S); }
  label(ctx, 'REMOTE CONTROL', X(-150), Y(-8), 2.0 * S, '#c8cacc', '600');
  label(ctx, 'IN                        OUT', X(-150), Y(-33), 2.0 * S, '#c8cacc', '600');
  label(ctx, 'Designed,Engineered and Produced under supervision by Marantz', X(-11), Y(-40), 1.8 * S, '#c8cacc', '500');
  label(ctx, 'AC IN', X(-206), Y(36), 2.0 * S, '#c8cacc', '600');
  return tex(THREE, c);
}

function knobTopTexture(THREE, marker) {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  radialBrush(ctx, S / 2, S / 2, S / 2, '#26282d');
  if (marker) {
    // small lens-shaped indicator near the top edge
    ctx.save();
    ctx.translate(S / 2, S * 0.13);
    ctx.fillStyle = '#d8dade';
    ctx.beginPath(); ctx.ellipse(0, 0, S * 0.018, S * 0.055, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(-S * 0.004, -S * 0.01, S * 0.006, S * 0.03, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  return tex(THREE, c);
}

function smallKnobTopTexture(THREE) {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  radialBrush(ctx, S / 2, S / 2, S / 2, '#4a4d53');
  // pointer groove from centre to top edge
  ctx.strokeStyle = '#0c0c0d'; ctx.lineWidth = S * 0.035; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(S / 2, S * 0.5); ctx.lineTo(S / 2, S * 0.08); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = S * 0.01;
  ctx.beginPath(); ctx.moveTo(S / 2 + S * 0.02, S * 0.5); ctx.lineTo(S / 2 + S * 0.02, S * 0.09); ctx.stroke();
  return tex(THREE, c);
}

// ---------------------------------------------------------------- geometry helpers
function roundedRectShape(THREE, w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function extrudedPlate(THREE, w, h, r, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(roundedRectShape(THREE, mm(w), mm(h), mm(r)), {
    depth: mm(depth), bevelEnabled: bevel > 0, bevelThickness: mm(bevel), bevelSize: mm(bevel), bevelSegments: 3, curveSegments: 10,
  });
  return g;
}

// ---------------------------------------------------------------- main factory
export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'marantz-pm6006';

  const matBody = new THREE.MeshStandardMaterial({ color: 0x2f333d, roughness: 0.55, metalness: 0.3 });
  const matTop = new THREE.MeshStandardMaterial({ color: 0x2c3039, roughness: 0.52, metalness: 0.3 });
  const matCheek = new THREE.MeshPhysicalMaterial({ color: 0x22252c, roughness: 0.3, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const front = frontTexture(THREE);
  const matFront = new THREE.MeshStandardMaterial({ color: 0xffffff, map: front.texture, roughness: 0.45, metalness: 0.6 });
  const matRear = new THREE.MeshStandardMaterial({ color: 0xffffff, map: rearTexture(THREE), roughness: 0.55, metalness: 0.3 });
  const matKnobSide = new THREE.MeshPhysicalMaterial({ color: 0x1d1f24, roughness: 0.22, metalness: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xe2e5ea, roughness: 0.14, metalness: 1.0 });
  const matDarkChrome = new THREE.MeshStandardMaterial({ color: 0xa9adb4, roughness: 0.24, metalness: 0.95 });
  const matBlackBtn = new THREE.MeshPhysicalMaterial({ color: 0x23262c, roughness: 0.3, metalness: 0.1, clearcoat: 0.8 });
  const matFoot = new THREE.MeshStandardMaterial({ color: 0xb9bbbe, roughness: 0.35, metalness: 0.85 });
  const matFootPad = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9, metalness: 0.0 });
  const matHole = new THREE.MeshStandardMaterial({ color: 0x020202, roughness: 0.9, metalness: 0.0 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xd4af5a, roughness: 0.25, metalness: 1.0 });
  const matRedCap = new THREE.MeshPhysicalMaterial({ color: 0xb3121b, roughness: 0.3, metalness: 0.0, transparent: true, opacity: 0.92, clearcoat: 0.6 });
  const matBlackCap = new THREE.MeshPhysicalMaterial({ color: 0x151517, roughness: 0.3, metalness: 0.0, clearcoat: 0.6 });
  const matScrew = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 0.9 });

  const fasciaCY = (FACE_TOP + FACE_BOT) / 2; // -0.5

  // ---- chassis: main steel body behind the fascia
  const bodyD = 352; // from rear z=-185 to z=167
  const body = new THREE.Mesh(new THREE.BoxGeometry(mm(436), mm(FACE_TOP - FACE_BOT - 1), mm(bodyD)), matBody);
  body.position.set(0, mm(fasciaCY), mm(-185 + bodyD / 2));
  group.add(body);

  // top cover with vents (slightly wider look is avoided; flush 440 is fine)
  const topDepth = 372;
  const top = new THREE.Mesh(new THREE.BoxGeometry(mm(440), mm(2.2), mm(topDepth)), matTop);
  top.position.set(0, mm(FACE_TOP - 1.1), mm(-185 + topDepth / 2));
  group.add(top);

  // top heat-sink vents: 9 rows of short punched slots, 3 bands (matches the top reference photo)
  {
    const slotGeo = new THREE.BoxGeometry(mm(3.2), mm(0.6), mm(11));
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.9, metalness: 0.1 });
    const rows = [42, 62, 82, 150, 170, 190, 262, 282, 302];
    const xs = [];
    for (let x = -150; x <= 150.01; x += 7.5) xs.push(x);
    const vents = new THREE.InstancedMesh(slotGeo, slotMat, rows.length * xs.length);
    const m4 = new THREE.Matrix4();
    let i = 0;
    rows.forEach((zr) => xs.forEach((x) => {
      m4.makeTranslation(mm(x), mm(FACE_TOP - 0.15), mm(-185 + zr + 5.5));
      vents.setMatrixAt(i++, m4);
    }));
    vents.instanceMatrix.needsUpdate = true;
    group.add(vents);
  }

  // bottom plate
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(mm(436), mm(2), mm(350)), matBody);
  bottom.position.set(0, mm(FACE_BOT + 1), mm(-9));
  group.add(bottom);

  // ---- centre faceplate
  const plateDepth = 6;
  const plate = new THREE.Mesh(extrudedPlate(THREE, PANEL_W, PANEL_H, 1.2, plateDepth, 0.3), matFront);
  plate.position.set(0, mm(fasciaCY), mm(FRONT_Z - plateDepth - 0.3));
  // the extruded geometry's front cap uses the shape UVs; remap to 0..1 so the texture fits the plate
  {
    const g = plate.geometry;
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    const hw = mm(PANEL_W) / 2, hh = mm(PANEL_H) / 2;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + hw) / (2 * hw), (pos.getY(i) + hh) / (2 * hh));
    }
    uv.needsUpdate = true;
  }
  group.add(plate);

  // ---- side cheeks: moulded, glossy, bowing forward toward the centre and wrapping the corners
  const cheekShape = (side) => {
    // plan profile (x, z) for the left cheek; mirrored for the right
    const s = new THREE.Shape();
    const x0 = -220, x1 = -PANEL_W / 2 + 0.5; // outer edge .. seam
    s.moveTo(x0 + 14, 160);
    s.lineTo(x1, 160);
    s.lineTo(x1, CHEEK_FRONT_Z);
    s.bezierCurveTo(x1 - 30, CHEEK_FRONT_Z + 0.2, x0 + 26, CHEEK_FRONT_Z - 1.5, x0 + 9, CHEEK_FRONT_Z - 9);
    s.quadraticCurveTo(x0 + 1, CHEEK_FRONT_Z - 17, x0, CHEEK_FRONT_Z - 30);
    s.lineTo(x0, 168);
    s.quadraticCurveTo(x0, 160, x0 + 14, 160);
    if (side < 0) return s;
    const pts = s.getPoints(24).map((p) => new THREE.Vector2(-p.x, p.y));
    const m = new THREE.Shape(pts.reverse());
    return m;
  };
  [-1, 1].forEach((side) => {
    const g = new THREE.ExtrudeGeometry(cheekShape(side), { depth: (FACE_TOP - FACE_BOT - 0.6), bevelEnabled: false, bevelThickness: 0.8, bevelSize: mm(0.8), bevelSegments: 2, curveSegments: 24 });
    g.rotateX(Math.PI / 2); // shape (x, y=z) -> world (x, z); extrusion goes down -Y
    g.scale(MM, MM, MM);
    g.translate(0, mm(FACE_TOP - 0.8), 0); // cheek top sits under the lid (no coplanar z-fighting)
    const cheek = new THREE.Mesh(g, matCheek);
    group.add(cheek);
  });

  // ---- feet: 4 silver isolation feet
  [[-170, -140], [170, -140], [-170, 135], [170, 135]].forEach(([fx, fz]) => {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(mm(21), mm(22), mm(10), 40), matFoot);
    f.position.set(mm(fx), mm(-52.5 + 5 + 1.2), mm(fz));
    group.add(f);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(mm(20), mm(20), mm(1.4), 40), matFootPad);
    pad.position.set(mm(fx), mm(-52.5 + 0.7), mm(fz));
    group.add(pad);
  });

  // ---- front controls
  const leds = { power: null, inputs: [], sourceDirect: null, speakers: [], loudness: null };
  const zFace = FRONT_Z;

  const bigKnobTop = knobTopTexture(THREE, true);
  const makeBigKnob = (cx, cy) => {
    const k = new THREE.Group();
    const R = 26.5;
    const depth = 22;
    // body: glossy black cylinder with a slight taper
    const bodyK = new THREE.Mesh(new THREE.CylinderGeometry(mm(R - 0.6), mm(R), mm(depth), 72), matKnobSide);
    bodyK.rotation.x = Math.PI / 2;
    bodyK.position.z = mm(depth / 2);
    k.add(bodyK);
    // chamfered metallic rim ring around the front edge
    const rim = new THREE.Mesh(new THREE.TorusGeometry(mm(R - 2.2), mm(1.9), 16, 96), matChrome);
    rim.position.z = mm(depth - 0.6);
    k.add(rim);
    const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(mm(R - 0.5), mm(0.9), 10, 96), matDarkChrome);
    rimOuter.position.z = mm(depth - 2.4);
    k.add(rimOuter);
    // top face
    const topK = new THREE.Mesh(new THREE.CircleGeometry(mm(R - 3.6), 72), new THREE.MeshStandardMaterial({ map: bigKnobTop, color: 0xffffff, roughness: 0.32, metalness: 0.7 }));
    topK.position.z = mm(depth + 0.05);
    k.add(topK);
    // subtle recessed ring just inside the rim
    const inner = new THREE.Mesh(new THREE.TorusGeometry(mm(R - 4.0), mm(0.45), 8, 96), matDarkChrome);
    inner.position.z = mm(depth + 0.1);
    k.add(inner);
    k.position.set(mm(cx), mm(cy), mm(zFace - 1));
    return k;
  };
  const inputKnob = makeBigKnob(-96, 0.5);
  inputKnob.name = 'input-selector';
  group.add(inputKnob);
  const volumeKnob = makeBigKnob(96, 0.5);
  volumeKnob.name = 'volume';
  // volume marker sits lower-right-ish; rotate so the marker points to about 7 o'clock (low volume)
  volumeKnob.rotation.z = Math.PI * 0.72;
  group.add(volumeKnob);

  // power button on the left cheek
  {
    const p = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(mm(7.2), mm(0.9), 12, 48), matDarkChrome);
    ring.position.z = mm(1.2);
    p.add(ring);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.6), mm(6.9), mm(3.2), 48), matBlackBtn);
    btn.rotation.x = Math.PI / 2;
    btn.position.z = mm(1.6);
    p.add(btn);
    const face = new THREE.Mesh(new THREE.CircleGeometry(mm(6.4), 48), new THREE.MeshPhysicalMaterial({ color: 0x101113, roughness: 0.2, clearcoat: 1 }));
    face.position.z = mm(3.25);
    p.add(face);
    // power symbol
    const sym = new THREE.Mesh(new THREE.TorusGeometry(mm(2.0), mm(0.28), 8, 32, Math.PI * 1.55), new THREE.MeshStandardMaterial({ color: 0xd0d0d0, roughness: 0.5 }));
    sym.rotation.z = Math.PI * 0.725 + Math.PI / 2 - Math.PI * 0.0;
    sym.position.z = mm(3.3);
    p.add(sym);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(mm(0.55), mm(2.4), mm(0.2)), new THREE.MeshStandardMaterial({ color: 0xd0d0d0, roughness: 0.5 }));
    bar.position.set(0, mm(1.3), mm(3.3));
    p.add(bar);
    p.position.set(mm(-176), mm(-34), mm(185.9 - 0.4));
    p.rotation.y = -0.12;
    group.add(p);
    // power indicator LED above the button
    const led = new THREE.Mesh(new THREE.SphereGeometry(mm(1.1), 16, 12), new THREE.MeshStandardMaterial({ color: 0x3a0a0a, emissive: 0xff2a2a, emissiveIntensity: 0.0, roughness: 0.3 }));
    led.position.set(mm(-176), mm(-21.5), mm(185.9 - 0.3));
    group.add(led);
    leds.power = led;
  }

  // small push buttons (Source Direct, Speakers A/B, Loudness): chrome ring + black cap with LED
  const smallButton = (cx, cy, ledStore) => {
    const b = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(mm(3.6), mm(0.55), 10, 40), matDarkChrome);
    ring.position.z = mm(0.6);
    b.add(ring);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.2), mm(3.3), mm(1.8), 40), matBlackBtn);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = mm(0.9);
    b.add(cap);
    const led = new THREE.Mesh(new THREE.CircleGeometry(mm(1.25), 24), new THREE.MeshStandardMaterial({ color: 0x0a1a33, emissive: 0x4f9dff, emissiveIntensity: 0.0, roughness: 0.3 }));
    led.position.z = mm(1.85);
    b.add(led);
    const dot = new THREE.Mesh(new THREE.TorusGeometry(mm(1.45), mm(0.18), 6, 24), matDarkChrome);
    dot.position.z = mm(1.86);
    b.add(dot);
    b.position.set(mm(cx), mm(cy), mm(zFace));
    group.add(b);
    ledStore.push(led);
    return led;
  };
  const sd = [];
  smallButton(-30.5, 3.2, sd); leds.sourceDirect = sd[0];
  smallButton(-5.2, 3.2, leds.speakers);
  smallButton(5.2, 3.2, leds.speakers);
  smallButton(31, 3.2, leds.loudness ? [leds.loudness] : (leds.loudness = [], leds.loudness));

  // headphone jack
  {
    const j = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.2), mm(5.4), mm(1.6), 40), matChrome);
    ring.rotation.x = Math.PI / 2; ring.position.z = mm(0.8);
    j.add(ring);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(mm(3.9), mm(0.35), 8, 40), matDarkChrome);
    innerRing.position.z = mm(1.65);
    j.add(innerRing);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(mm(3.6), 40), matHole);
    hole.position.z = mm(1.62);
    j.add(hole);
    j.position.set(mm(-89), mm(-33), mm(zFace));
    group.add(j);
  }

  // tone / balance knobs
  const smallTop = smallKnobTopTexture(THREE);
  const makeSmallKnob = (cx, cy) => {
    const k = new THREE.Group();
    const R = 8.6, depth = 13;
    const bodyK = new THREE.Mesh(new THREE.CylinderGeometry(mm(R - 0.4), mm(R), mm(depth), 56), matKnobSide);
    bodyK.rotation.x = Math.PI / 2; bodyK.position.z = mm(depth / 2);
    k.add(bodyK);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(mm(R - 1.0), mm(0.8), 10, 56), matChrome);
    rim.position.z = mm(depth - 0.4);
    k.add(rim);
    const topK = new THREE.Mesh(new THREE.CircleGeometry(mm(R - 1.4), 56), new THREE.MeshStandardMaterial({ map: smallTop, roughness: 0.3, metalness: 0.85 }));
    topK.position.z = mm(depth + 0.05);
    k.add(topK);
    k.position.set(mm(cx), mm(cy), mm(zFace - 0.5));
    group.add(k);
    return k;
  };
  makeSmallKnob(-51, -33);
  makeSmallKnob(-2, -33);
  makeSmallKnob(44, -33);

  // remote sensor window
  {
    const s = new THREE.Mesh(new THREE.CircleGeometry(mm(5.2), 40), new THREE.MeshPhysicalMaterial({ color: 0x1a0d10, roughness: 0.08, metalness: 0.0, clearcoat: 1 }));
    s.position.set(mm(76), mm(-33), mm(zFace + 0.15));
    group.add(s);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(mm(5.3), mm(0.3), 8, 40), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.4, metalness: 0.6 }));
    rim.position.set(mm(76), mm(-33), mm(zFace + 0.15));
    group.add(rim);
  }

  // input LEDs inside the window
  front.inputX.forEach((xmm, i) => {
    const led = new THREE.Mesh(new THREE.CircleGeometry(mm(0.95), 20), new THREE.MeshStandardMaterial({ color: 0x0b1a30, emissive: 0x4f9dff, emissiveIntensity: 0.0, roughness: 0.25 }));
    led.position.set(mm(xmm), mm(21.6), mm(zFace + 0.12));
    group.add(led);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(mm(1.05), mm(0.15), 6, 20), new THREE.MeshStandardMaterial({ color: 0x303338, roughness: 0.5, metalness: 0.5 }));
    bezel.position.set(mm(xmm), mm(21.6), mm(zFace + 0.12));
    group.add(bezel);
    leds.inputs.push(led);
    void i;
  });

  // ---- rear panel
  const rearZ = -185;
  {
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(mm(436), mm(FACE_TOP - FACE_BOT - 1)), matRear);
    rear.rotation.y = Math.PI;
    rear.position.set(0, mm(fasciaCY), mm(rearZ - 0.05));
    group.add(rear);
  }
  const rca = (x, y, color) => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(mm(4.2), mm(4.2), mm(3), 28), color === 'gold' ? matGold : matChrome);
    ring.rotation.x = Math.PI / 2; g.add(ring);
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.1), mm(3.1), mm(3.2), 28), new THREE.MeshStandardMaterial({ color: color === 'red' ? 0xb0181c : 0xe8e6df, roughness: 0.45 }));
    ins.rotation.x = Math.PI / 2; ins.position.z = mm(-0.2); g.add(ins);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(mm(1.0), mm(1.0), mm(3.4), 16), matGold);
    pin.rotation.x = Math.PI / 2; pin.position.z = mm(-0.3); g.add(pin);
    g.position.set(mm(x), mm(y), mm(rearZ - 1.5));
    group.add(g);
  };
  // analog inputs (as seen from behind: left of image = unit right)
  rca(181, -12, 'white'); rca(181, -22, 'red');          // PHONO
  [140, 122, 104, 86].forEach((x) => { rca(x + 4, -12, 'white'); rca(x + 4, -22, 'red'); }); // TUNER CD NETWORK RECORDER in
  rca(67, -12, 'white'); rca(67, -22, 'red');            // RECORDER out
  rca(190, -27 + 25, 'gold');                             // coaxial digital
  // ground post
  {
    const gp = new THREE.Mesh(new THREE.CylinderGeometry(mm(3), mm(3), mm(6), 20), matChrome);
    gp.rotation.x = Math.PI / 2; gp.position.set(mm(207), mm(-20), mm(rearZ - 3));
    group.add(gp);
  }
  // optical inputs
  [133, 113].forEach((x) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(mm(9), mm(8), mm(3)), matBlackBtn);
    o.position.set(mm(x), mm(23), mm(rearZ - 1.5));
    group.add(o);
    const oh = new THREE.Mesh(new THREE.BoxGeometry(mm(5), mm(4), mm(0.5)), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0x330000 }));
    oh.position.set(mm(x), mm(23), mm(rearZ - 3.1));
    group.add(oh);
  });
  // speaker binding posts: 4 pairs (A L/R, B L/R)
  const post = (x, y, red) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.5), mm(5.5), mm(3), 28), matBlackBtn);
    base.rotation.x = Math.PI / 2; g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.6), mm(3.6), mm(12), 28), matGold);
    shaft.rotation.x = Math.PI / 2; shaft.position.z = mm(-6); g.add(shaft);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.2), mm(5.2), mm(9), 28), red ? matRedCap : matBlackCap);
    cap.rotation.x = Math.PI / 2; cap.position.z = mm(-8); g.add(cap);
    const capEnd = new THREE.Mesh(new THREE.SphereGeometry(mm(5.2), 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red ? matRedCap : matBlackCap);
    capEnd.rotation.x = -Math.PI / 2; capEnd.position.z = mm(-12.5); g.add(capEnd);
    g.position.set(mm(x), mm(y), mm(rearZ - 1.5));
    group.add(g);
  };
  [-2, -19, -36, -53].forEach((x) => { post(x + 14, 22, true); post(x, 22, false); post(x + 14, -8, true); post(x, -8, false); });
  // remote control jacks
  rca(-140, -22, 'gold'); rca(-160, -22, 'gold');
  // IEC inlet
  {
    const iec = new THREE.Mesh(new THREE.BoxGeometry(mm(28), mm(22), mm(3)), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.5, metalness: 0.3 }));
    iec.position.set(mm(-200), mm(20), mm(rearZ - 2.2));
    group.add(iec);
    [[-3.5, 3], [3.5, 3], [0, -4]].forEach(([dx, dy]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(mm(1.6), mm(5), mm(4)), matChrome);
      p.position.set(mm(-200 + dx), mm(20 + dy), mm(rearZ - 3.6));
      group.add(p);
    });
  }
  // copper rear screws
  [[-212, 42], [212, 42], [-212, -42], [212, -42], [0, 43], [-100, -43], [100, -43]].forEach(([x, y]) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.2), mm(2.2), mm(1), 16), matScrew);
    s.rotation.x = Math.PI / 2; s.position.set(mm(x), mm(y), mm(rearZ - 0.5));
    group.add(s);
  });

  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const activeInput = 1; // CD
  function animate(timeSec, isActive) {
    const t = timeSec || 0;
    if (isActive) {
      const glow = 2.0 + 0.4 * Math.sin(t * 1.6);
      leds.inputs.forEach((l, i) => { l.material.emissiveIntensity = i === activeInput ? glow : 0.0; l.material.color.setHex(i === activeInput ? 0x4f9dff : 0x0b1a30); });
      leds.sourceDirect.material.emissiveIntensity = 1.6 + 1.2 * (0.5 + 0.5 * Math.sin(t * 1.1));
      leds.speakers.forEach((l) => { l.material.emissiveIntensity = 2.4; });
      leds.loudness.forEach((l) => { l.material.emissiveIntensity = 0.0; });
      leds.power.material.emissive.setHex(0x4f9dff);
      leds.power.material.emissiveIntensity = 2.6 + 0.5 * Math.sin(t * 1.6);
    } else {
      leds.inputs.forEach((l) => { l.material.emissiveIntensity = 0.0; });
      leds.sourceDirect.material.emissiveIntensity = 0.0;
      leds.speakers.forEach((l) => { l.material.emissiveIntensity = 0.0; });
      leds.loudness.forEach((l) => { l.material.emissiveIntensity = 0.0; });
      // standby: red power indicator
      leds.power.material.emissive.setHex(0xff2a2a);
      leds.power.material.emissiveIntensity = 1.8;
    }
  }
  animate(0, true);

  return { group, animate };
}
