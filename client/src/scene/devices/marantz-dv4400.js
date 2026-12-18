// Marantz DV4400 Super Audio CD / DVD Player - procedural Three.js model.
// Pure browser ES module, no imports. +Z = front, +Y = up, centered at origin.
// Proportions are taken from the owner's manual (440 x 211 x 75 mm) and product photos.

export const DEVICE_META = { id: 'marantz-dv4400', title: 'Marantz DV4400', brand: 'Marantz', category: 'audio_gear', setupGroup: 'Audio Devices', year: 2003, subFormat: 'Hi-Fi DVD / CD Player', notes: 'Slimline Marantz DV4400 DVD and CD transport with brushed aluminum front fascia and VFD display.', dimensionsMm: { w: 440, d: 211, h: 75 }, accentColor: '#38bdf8' };

const MM = 1.8 / 440;            // scene units per millimetre (largest dimension ~1.8)
const W = 440, D = 211, H = 75;  // mm
const FOOT_H = 5.5;              // feet height, included in the 75 mm overall height
const BODY_H = H - FOOT_H;       // 69.5 mm chassis height
const FASCIA_T = 7;              // front panel thickness
const Z_FRONT = D / 2;           // front face plane (mm, model space before centering shift)
const GOLD = '#ecd39a';
const GOLD_DIM = '#e0c58a';

function hasDOM() { return typeof document !== 'undefined' && typeof document.createElement === 'function'; }

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function canvasTexture(THREE, canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// Deterministic pseudo random for repeatable grain.
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------------------------------------------------------------- front fascia texture
// Canvas covers the 440 x 69.5 mm front panel. x mm -> px, y mm (from top) -> px.
const FP_W = 2640, FP_H = 417;
const fx = (mm) => mm / W * FP_W;
const fy = (mm) => mm / BODY_H * FP_H;

function drawBrushed(ctx, w, h, base, seed, strength) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const r = rng(seed);
  // long horizontal hairlines
  for (let i = 0; i < 2600; i++) {
    const y = r() * h;
    const x = r() * w;
    const len = 60 + r() * 700;
    const light = r() > 0.5;
    ctx.strokeStyle = light ? 'rgba(255,255,255,' + (0.02 + r() * strength) + ')' : 'rgba(0,0,0,' + (0.04 + r() * strength) + ')';
    ctx.lineWidth = 0.6 + r() * 1.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (r() - 0.5) * 0.6); ctx.stroke();
  }
  // fine continuous grain lines
  for (let y = 0; y < h; y += 2) {
    ctx.strokeStyle = 'rgba(255,255,255,' + (r() * 0.025) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
}

function goldText(ctx, text, x, y, sizePx, opts = {}) {
  ctx.save();
  ctx.font = (opts.weight || '600') + ' ' + sizePx + 'px ' + (opts.family || 'Arial, Helvetica, sans-serif');
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'middle';
  const g = ctx.createLinearGradient(0, y - sizePx / 2, 0, y + sizePx / 2);
  g.addColorStop(0, '#fbe9bd'); g.addColorStop(0.5, GOLD); g.addColorStop(1, '#d2b273');
  ctx.fillStyle = opts.color || g;
  if (opts.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = opts.spacing + 'px';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function marantzWordmark(ctx, x, y, sizePx) {
  // lowercase serif wordmark, slightly condensed and heavy like the printed logo
  ctx.save();
  ctx.font = '700 ' + sizePx + 'px "Times New Roman", Times, Georgia, serif';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const g = ctx.createLinearGradient(0, y - sizePx, 0, y + sizePx * 0.2);
  g.addColorStop(0, '#f3e0ae'); g.addColorStop(0.55, '#dcc089'); g.addColorStop(1, '#c4a566');
  ctx.fillStyle = g;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.0, 1.0);
  ctx.fillText('marantz', 0, 0);
  ctx.restore();
  ctx.restore();
}

function badge(ctx, x0, y0, x1, y1, lines, opts = {}) {
  const px0 = fx(x0), py0 = fy(y0), pw = fx(x1) - fx(x0), ph = fy(y1) - fy(y0);
  ctx.save();
  if (opts.fill) {
    ctx.fillStyle = opts.fill;
    ctx.fillRect(px0, py0, pw, ph);
  }
  ctx.strokeStyle = opts.stroke || GOLD_DIM;
  ctx.lineWidth = opts.lw || 2.2;
  ctx.strokeRect(px0, py0, pw, ph);
  const n = lines.length;
  lines.forEach((ln, i) => {
    const yy = py0 + ph * (i + 0.5) / n;
    ctx.font = (ln.weight || '700') + ' ' + ln.size + 'px ' + (ln.family || 'Arial, Helvetica, sans-serif');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = ln.color || (opts.fill ? '#1a1a1a' : GOLD);
    ctx.fillText(ln.text, px0 + pw / 2, yy);
  });
  ctx.restore();
}

function frontPanelCanvas() {
  const c = makeCanvas(FP_W, FP_H);
  const ctx = c.getContext('2d');
  drawBrushed(ctx, FP_W, FP_H, '#3a3f48', 7, 0.09);
  // subtle vertical shading: slightly lighter middle band from studio light
  const vg = ctx.createLinearGradient(0, 0, 0, FP_H);
  vg.addColorStop(0, 'rgba(255,255,255,0.03)'); vg.addColorStop(0.5, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, FP_W, FP_H);

  // Left: marantz wordmark + "DVD PLAYER DV4400"
  marantzWordmark(ctx, fx(26.5), fy(13.2), Math.round(fy(8.4)));
  goldText(ctx, 'DVD PLAYER DV4400', fx(76.5), fy(10.6), Math.round(fy(2.9)), { weight: '700', spacing: 1.5 });

  // Power section
  goldText(ctx, 'STANDBY', fx(40), fy(31.2), Math.round(fy(2.4)), { align: 'center', weight: '700', spacing: 1 });
  goldText(ctx, 'POWER ON/STANDBY', fx(40), fy(38.3), Math.round(fy(2.5)), { align: 'center', weight: '700', spacing: 0.8 });

  // FL OFF indicator (left of tray)
  goldText(ctx, 'FL OFF', fx(121.5), fy(33.3), Math.round(fy(2.3)), { align: 'center', weight: '700' });

  // Format badges
  badge(ctx, 80.5, 50.2, 91.5, 56.6, [
    { text: 'DOLBY', size: Math.round(fy(2.6)) },
    { text: 'D I G I T A L', size: Math.round(fy(1.7)) },
  ]);
  badge(ctx, 98.0, 49.6, 109.8, 56.8, [
    { text: 'dts', size: Math.round(fy(4.6)), family: '"Times New Roman", Times, serif' },
    { text: 'DIGITAL OUT', size: Math.round(fy(1.5)) },
  ]);
  badge(ctx, 116.0, 49.8, 127.8, 56.8, [
    { text: 'disc', size: Math.round(fy(3.4)), family: '"Times New Roman", Times, serif' },
    { text: 'DIGITAL VIDEO', size: Math.round(fy(1.4)) },
  ]);

  // Right side labels
  const lab = (t, x, y, s = 2.3) => goldText(ctx, t, fx(x), fy(y), Math.round(fy(s)), { align: 'center', weight: '700', spacing: 0.6 });
  lab('\u25B6 PLAY', 322.5, 11.8);
  lab('\u25A0 STOP', 347.5, 11.8);
  lab('\u2759\u2759 PAUSE', 372.5, 11.8);
  lab('FL OFF', 296.5, 45.6, 2.1);
  lab('\u25B2', 322.5, 43.6, 2.2);
  lab('OPEN/CLOSE', 322.5, 46.4, 2.1);
  lab('\u25C0\u25C0 / \u25C0', 347.5, 45.6, 2.1);
  lab('\u25B6\u25B6 / \u25B6', 372.5, 45.6, 2.1);
  lab('MENU', 424.5, 46.2, 2.1);

  // cursor ring direction marks (small grey triangles around the ring)
  ctx.save();
  ctx.fillStyle = '#8d8f93';
  const ccx = fx(411.5), ccy = fy(31.5);
  const rrx = fx(411.5 + 13.6) - fx(411.5), rry = fy(31.5 + 13.6) - fy(31.5);
  const tri = (ang) => {
    ctx.save();
    ctx.translate(ccx + Math.cos(ang) * rrx, ccy + Math.sin(ang) * rry);
    ctx.rotate(ang + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(4.5, 3.5); ctx.lineTo(-4.5, 3.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  tri(-Math.PI / 2); tri(Math.PI / 2); tri(0); tri(Math.PI);
  ctx.restore();
  return c;
}

// ---------------------------------------------------------------- tray face texture (DVD VIDEO badge)
function trayCanvas() {
  const c = makeCanvas(1024, 64);
  const ctx = c.getContext('2d');
  drawBrushed(ctx, 1024, 64, '#383d45', 11, 0.06);
  // gold square badge
  const s = 40, cx = 512, cy = 32;
  const g = ctx.createLinearGradient(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2);
  g.addColorStop(0, '#f0dcae'); g.addColorStop(1, '#c8a868');
  ctx.fillStyle = g; ctx.fillRect(cx - s / 2, cy - s / 2 - 2, s, s + 2);
  ctx.fillStyle = '#1a1a1a';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 17px Arial, Helvetica, sans-serif';
  ctx.fillText('DVD', cx, cy - 6);
  ctx.font = '700 8px Arial, Helvetica, sans-serif';
  ctx.fillText('VIDEO', cx, cy + 11);
  return c;
}

// ---------------------------------------------------------------- VFD display
const VFD_W = 1024, VFD_H = 192;

function drawVFD(ctx, t, active) {
  ctx.fillStyle = active ? '#04070a' : '#070809';
  ctx.fillRect(0, 0, VFD_W, VFD_H);
  // faint unlit segment ghosting
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#9fb6c8';
  ctx.font = '600 92px "Courier New", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('8 8:8:8 8', 560, 104);
  ctx.restore();
  if (!active) return;

  const pulse = 0.86 + 0.14 * Math.sin(t * 2.2);
  const glow = 'rgba(150,205,255,' + pulse + ')';
  ctx.save();
  ctx.shadowColor = 'rgba(90,180,255,0.95)';
  ctx.shadowBlur = 18 * pulse;
  ctx.fillStyle = glow;
  ctx.strokeStyle = glow;

  // left stacked indicators: DVD / TITLE / CHP
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '700 22px Arial, Helvetica, sans-serif';
  ctx.fillText('DVD', 250, 52);
  ctx.font = '700 16px Arial, Helvetica, sans-serif';
  ctx.fillText('TITLE', 250, 104);
  ctx.fillText('CHP', 250, 132);

  // play triangle (blinks slowly as disc-playing indicator)
  const blink = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.0));
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.beginPath(); ctx.moveTo(330, 84); ctx.lineTo(330, 124); ctx.lineTo(362, 104); ctx.closePath(); ctx.fill();
  ctx.restore();

  // time readout, counting seconds
  const secs = Math.floor(t) % 3600;
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  ctx.font = '600 96px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('0:' + mm + ':' + ss, 380, 106);

  // right indicators
  ctx.font = '700 16px Arial, Helvetica, sans-serif';
  ctx.fillText('TRK', 735, 70);
  ctx.fillStyle = glow;
  ctx.fillRect(790, 92, 26, 20);
  ctx.restore();

  // "SUPER AUDIO CD" legend printed above the window on the dark acrylic (gold)
  ctx.save();
  ctx.fillStyle = 'rgba(214,186,128,0.85)';
  ctx.font = '700 17px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  ctx.fillText('SUPER AUDIO CD', 512, 22);
  ctx.restore();
}

function vfdIdleLegend(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(190,165,112,0.55)';
  ctx.font = '700 17px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SUPER AUDIO CD', 512, 22);
  ctx.restore();
}

// ---------------------------------------------------------------- rear panel texture
function rearCanvas() {
  // viewed from behind: canvas left = unit's right side
  const c = makeCanvas(2200, 348);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a4f59'; ctx.fillRect(0, 0, 2200, 348);
  const r = rng(3);
  for (let i = 0; i < 1500; i++) { ctx.fillStyle = 'rgba(255,255,255,' + r() * 0.02 + ')'; ctx.fillRect(r() * 2200, r() * 348, 2, 2); }
  // convert: x from the front-view left (mm) -> canvas px when seen from rear
  const rx = (mmFromLeftFront) => mmFromLeftFront / W * 2200;
  const ry = (mm) => mm / BODY_H * 348;
  const label = (t, x, y, s = 11, color = '#c9cacc', align = 'center') => {
    ctx.font = '600 ' + s + 'px Arial, Helvetica, sans-serif'; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.fillText(t, rx(x), ry(y));
  };
  const box = (x0, y0, x1, y1) => { ctx.strokeStyle = '#8b8d90'; ctx.lineWidth = 2; ctx.strokeRect(rx(x0), ry(y0), rx(x1) - rx(x0), ry(y1) - ry(y0)); };

  label('AC IN', 22, 8, 12);
  box(62, 20, 128, 60);
  label('WARNING : SHOCK HAZARD - DO NOT OPEN', 95, 12, 9);
  label('AVIS : RISQUE DE CHOC ELECTRIQUE', 95, 16.5, 8);
  label('- NE PAS OUVRIR.', 95, 20, 8);

  box(66, 24, 100, 62);
  label('DIGITAL OUT', 83, 28, 10);
  label('(PCM/BITSTREAM)', 83, 32, 8);
  label('OPTICAL', 83, 55, 8);
  label('COAXIAL', 92, 36, 8);

  box(103, 21, 128, 62);
  label('2ch AUDIO OUT', 115, 25, 9);

  box(132, 21, 176, 62);
  label('COMPONENT', 146, 25, 9);
  label('VIDEO OUT', 146, 28.5, 8);
  label('VIDEO OUT', 165, 30, 8);
  label('S-VIDEO', 165, 33.5, 8);
  label('OUT', 165, 37, 8);

  // regulatory text block
  ctx.textAlign = 'left';
  const lines = [
    'DVD and VCD Digital Out are trademarks of Digital Theater Systems, Inc.',
    'Manufactured under license from Dolby Laboratories.',
    '"Dolby" and the double-D symbol are trademarks of Dolby Laboratories.',
  ];
  lines.forEach((t, i) => label(t, 181, 25 + i * 3.2, 8, '#b9babc', 'left'));

  // model sticker
  ctx.fillStyle = '#0b0b0c'; ctx.fillRect(rx(288), ry(14), rx(352) - rx(288), ry(33) - ry(14));
  ctx.strokeStyle = '#d8d8d8'; ctx.lineWidth = 2; ctx.strokeRect(rx(288), ry(14), rx(352) - rx(288), ry(33) - ry(14));
  ctx.fillStyle = '#eeeeee'; ctx.textAlign = 'center';
  ctx.font = '700 30px "Times New Roman", Times, serif'; ctx.fillText('marantz', rx(320), ry(20));
  ctx.font = '600 10px Arial'; ctx.fillText('MODEL NO. DV4400', rx(320), ry(27));
  ctx.fillText('120V ~ 60Hz 11W', rx(320), ry(30.5));
  // serial label
  ctx.fillStyle = '#e8e8e6'; ctx.fillRect(rx(300), ry(40), rx(352) - rx(300), ry(56) - ry(40));
  ctx.fillStyle = '#222'; ctx.font = '600 10px Arial'; ctx.fillText('SERIAL NO.', rx(326), ry(44));
  return c;
}

// ---------------------------------------------------------------- top cover texture (fine powder-coat speckle)
function topCanvas() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#262930'; ctx.fillRect(0, 0, 1024, 512);
  const r = rng(21);
  for (let i = 0; i < 9000; i++) {
    const a = r() * 0.05;
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a * 1.5 + ')';
    ctx.fillRect(r() * 1024, r() * 512, 1.5, 1.5);
  }
  return c;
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

function roundedBoxGeometry(THREE, w, h, d, r, bevel = 0.6) {
  const shape = roundedRectShape(THREE, w - 2 * bevel, h - 2 * bevel, Math.max(0.5, r - bevel));
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(d - 2 * bevel) / 2);
  return g;
}

// Planar UV projection in mm for extruded front panel so the texture maps exactly.
function planarUV(THREE, geo, w, h) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5; // canvas top = panel top; flipY default true
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function createDeviceModel(THREE) {
  const root = new THREE.Group();
  root.name = 'marantz-dv4400';
  const M = new THREE.Group(); // millimetre space
  root.add(M);

  const disposables = [];
  const useTex = hasDOM();

  // vertical centering: overall from y=0 (floor under feet) to y=75; center at 37.5
  const yBase = FOOT_H;                 // bottom of chassis
  const yMid = yBase + BODY_H / 2;      // chassis vertical middle
  const zFrontFace = Z_FRONT;           // front surface of fascia

  // materials
  const frontTex = useTex ? canvasTexture(THREE, frontPanelCanvas()) : null;
  const fasciaMat = new THREE.MeshPhysicalMaterial({ color: frontTex ? 0xffffff : 0x1b1c1f, map: frontTex, metalness: 0.32, roughness: 0.46, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const fasciaEdgeMat = new THREE.MeshPhysicalMaterial({ color: 0x25282f, metalness: 0.3, roughness: 0.5 });
  const coverMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: useTex ? canvasTexture(THREE, topCanvas()) : null, metalness: 0.2, roughness: 0.55 });
  if (!useTex) coverMat.color.set(0x1a1b1d);
  const blackPlastic = new THREE.MeshPhysicalMaterial({ color: 0x1c1e23, metalness: 0.1, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const blackPlasticMatte = new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.1, roughness: 0.6 });
  const buttonMat = new THREE.MeshPhysicalMaterial({ color: 0x22252b, metalness: 0.12, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.18 });
  const recessMat = new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0.1, roughness: 0.8 });
  const trayTex = useTex ? canvasTexture(THREE, trayCanvas()) : null;
  const trayMat = new THREE.MeshPhysicalMaterial({ color: trayTex ? 0xffffff : 0x262930, map: trayTex, metalness: 0.25, roughness: 0.46 });
  const screwMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.8, roughness: 0.4 });

  // ---- chassis: top cover (lid wraps top + sides), set slightly in from the fascia edges
  const lidW = W - 1.2, lidH = BODY_H - 0.6;
  const lidD = D - FASCIA_T;
  const lid = new THREE.Mesh(roundedBoxGeometry(THREE, lidW, lidH, lidD, 2.0, 0.8), coverMat);
  lid.position.set(0, yMid - 0.3, Z_FRONT - FASCIA_T - lidD / 2);
  M.add(lid);

  // ---- front fascia with rounded corners (sculpted edge bevel)
  const fasciaGeo = roundedBoxGeometry(THREE, W, BODY_H, FASCIA_T, 7.5, 0.9);
  planarUV(THREE, fasciaGeo, W, BODY_H);
  const fascia = new THREE.Mesh(fasciaGeo, [fasciaMat, fasciaEdgeMat]);
  fascia.position.set(0, yMid, zFrontFace - FASCIA_T / 2);
  M.add(fascia);

  const F = zFrontFace; // front surface z
  const yTop = yBase + BODY_H; // top of fascia (69.5 above floor)
  const Y = (mmFromTop) => yTop - mmFromTop; // helper: y from top of fascia
  const X = (mmFromLeft) => mmFromLeft - W / 2;

  // ---- center module: recessed surround, tray door, display window
  // surround recess
  const surround = new THREE.Mesh(roundedBoxGeometry(THREE, 288.6 - 135.2, Y(15.4) - Y(58.4), 1.2, 1.5, 0.2), recessMat);
  surround.position.set(X((135.2 + 288.6) / 2), (Y(15.4) + Y(58.4)) / 2, F - 0.5);
  M.add(surround);

  // tray door (upper thin bar)
  const trayW = 288.2 - 150.9, trayH = 27.2 - 19.8;
  const trayGeo = roundedBoxGeometry(THREE, trayW, trayH, 2.0, 0.8, 0.25);
  planarUV(THREE, trayGeo, trayW, trayH);
  const trayDoor = new THREE.Mesh(trayGeo, trayMat);
  trayDoor.position.set(X((150.9 + 288.2) / 2), (Y(19.8) + Y(27.2)) / 2, F - 0.55);
  trayDoor.name = "dv4400-tray";
  M.add(trayDoor);
  // thin dark slot above the tray door
  const slot = new THREE.Mesh(new THREE.BoxGeometry(trayW + 1, 1.2, 0.6), recessMat);
  slot.position.set(trayDoor.position.x, Y(18.6), F - 0.7);
  M.add(slot);

  // display window bezel (recessed dark acrylic)
  const dwW = 286.3 - 152.7, dwH = 56.5 - 30.6;
  const bezel = new THREE.Mesh(roundedBoxGeometry(THREE, dwW + 3, dwH + 3, 1.6, 2.2, 0.3), blackPlasticMatte);
  bezel.position.set(X((152.7 + 286.3) / 2), (Y(30.6) + Y(56.5)) / 2, F - 0.6);
  M.add(bezel);

  const vfdCanvas = useTex ? makeCanvas(VFD_W, VFD_H) : null;
  const vfdTex = vfdCanvas ? canvasTexture(THREE, vfdCanvas) : null;
  if (vfdCanvas) { const cx = vfdCanvas.getContext('2d'); drawVFD(cx, 0, false); vfdIdleLegend(cx); vfdTex.needsUpdate = true; }
  const vfdMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: vfdTex, emissive: 0xffffff, emissiveMap: vfdTex, emissiveIntensity: 0.0, roughness: 0.08, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.05 });
  if (!vfdTex) { vfdMat.color.set(0x050608); vfdMat.emissive.set(0x000000); }
  const display = new THREE.Mesh(new THREE.PlaneGeometry(dwW, dwH), vfdMat);
  display.position.set(bezel.position.x, bezel.position.y, F + 0.24);
  M.add(display);
  // glossy acrylic cover slightly in front of the VFD
  const acrylic = new THREE.Mesh(new THREE.PlaneGeometry(dwW, dwH), new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, transparent: true, opacity: 0.08, roughness: 0.03, metalness: 0, clearcoat: 1 }));
  acrylic.position.set(display.position.x, display.position.y, F + 0.27);
  M.add(acrylic);

  // ---- buttons
  function roundButton(xmm, ymm, dia, proud = 1.6) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(dia / 2 + 0.5, 0.45, 8, 40), recessMat);
    ring.position.set(X(xmm), Y(ymm), F + 0.05);
    M.add(ring);
    const geo = new THREE.CylinderGeometry(dia / 2, dia / 2 * 0.97, proud + 0.8, 40);
    geo.rotateX(Math.PI / 2);
    const b = new THREE.Mesh(geo, buttonMat);
    b.position.set(X(xmm), Y(ymm), F + proud / 2 - 0.2);
    M.add(b);
    // subtle concave top
    const cap = new THREE.Mesh(new THREE.SphereGeometry(dia / 2 * 0.92, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.18), new THREE.MeshPhysicalMaterial({ color: 0x23262c, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15 }));
    cap.rotation.x = Math.PI / 2 + Math.PI; // dome facing? keep flat look: hide by scaling
    cap.scale.set(1, 0.12, 1);
    cap.position.set(X(xmm), Y(ymm), F + proud - 0.1);
    cap.rotation.x = -Math.PI / 2;
    M.add(cap);
    return b;
  }
  // power
  roundButton(40, 50.5, 16.5, 1.8);
  // standby LED
  const standbyMat = new THREE.MeshStandardMaterial({ color: 0x3a0d0d, emissive: 0xff2a1a, emissiveIntensity: 0.0, roughness: 0.3 });
  const standby = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.6, 16).rotateX(Math.PI / 2), standbyMat);
  standby.position.set(X(40), Y(34.6), F + 0.2);
  M.add(standby);
  // FL OFF indicator dot
  const flDot = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.5, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x222426, roughness: 0.4 }));
  flDot.position.set(X(121.5), Y(38.2), F + 0.15);
  M.add(flDot);

  // transport buttons
  roundButton(322.5, 22.5, 15.5);
  roundButton(347.5, 22.5, 15.5);
  roundButton(372.5, 22.5, 15.5);
  // lower small buttons
  roundButton(296.5, 50.8, 5.6, 1.2);
  roundButton(322.5, 50.8, 6.2, 1.2);
  roundButton(347.5, 50.8, 6.2, 1.2);
  roundButton(372.5, 50.8, 6.2, 1.2);
  roundButton(424.5, 50.8, 5.4, 1.2);

  // cursor ring + ENTER
  const ringOuter = 14.2, ringInner = 9.2;
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, ringOuter, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(0, 0, ringInner, 0, Math.PI * 2, true);
  ringShape.holes.push(hole);
  const ringGeo = new THREE.ExtrudeGeometry(ringShape, { depth: 1.4, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 3, curveSegments: 48 });
  const cursorRing = new THREE.Mesh(ringGeo, buttonMat);
  cursorRing.position.set(X(411.5), Y(31.5), F - 0.2);
  M.add(cursorRing);
  // direction grooves moulded into the cursor ring at 12/3/6/9 o'clock (seen in reference photos)
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x34383f, metalness: 0.1, roughness: 0.6 });
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const gr = new THREE.Mesh(new THREE.BoxGeometry(ringOuter - ringInner - 1.2, 0.55, 0.25), grooveMat);
    const rm = (ringOuter + ringInner) / 2;
    gr.position.set(X(411.5) + Math.cos(a) * rm, Y(31.5) + Math.sin(a) * rm, F + 1.95);
    gr.rotation.z = a;
    M.add(gr);
  }
  const ringSeat = new THREE.Mesh(new THREE.TorusGeometry(ringOuter + 0.6, 0.5, 8, 60), recessMat);
  ringSeat.position.set(X(411.5), Y(31.5), F + 0.05);
  M.add(ringSeat);
  const enterGeo = new THREE.CylinderGeometry(7.6, 7.4, 2.2, 40); enterGeo.rotateX(Math.PI / 2);
  const enter = new THREE.Mesh(enterGeo, buttonMat);
  enter.position.set(X(411.5), Y(31.5), F + 0.9);
  M.add(enter);
  if (useTex) {
    const ec = makeCanvas(128, 128); const ex = ec.getContext('2d');
    ex.clearRect(0, 0, 128, 128);
    ex.font = '700 22px Arial, Helvetica, sans-serif'; ex.fillStyle = GOLD; ex.textAlign = 'center'; ex.textBaseline = 'middle';
    ex.fillText('ENTER', 64, 66);
    const et = canvasTexture(THREE, ec);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: et, transparent: true }));
    lab.position.set(X(411.5), Y(31.5), F + 2.05);
    M.add(lab);
  }

  // ---- feet (4 round hi-fi feet)
  const footMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.85, metalness: 0.0 });
  [[45, 32], [W - 45, 32], [45, D - 32], [W - 45, D - 32]].forEach(([xmm, zmm]) => {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, FOOT_H, 32), footMat);
    f.position.set(X(xmm), FOOT_H / 2, Z_FRONT - zmm);
    M.add(f);
  });

  // ---- side screws (two per side, low on the lid)
  [[-1], [1]].forEach(([sx]) => {
    [28, D - 40].forEach((zmm) => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.8, 20).rotateZ(Math.PI / 2), screwMat);
      s.position.set(sx * (lidW / 2 + 0.2), yBase + 13, Z_FRONT - zmm);
      M.add(s);
      const slotH = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 3.6), recessMat);
      slotH.position.set(sx * (lidW / 2 + 0.65), yBase + 13, Z_FRONT - zmm);
      M.add(slotH);
    });
  });

  // ---- rear panel
  const rearTex = useTex ? canvasTexture(THREE, rearCanvas()) : null;
  const rearMat = new THREE.MeshStandardMaterial({ color: rearTex ? 0xffffff : 0x262930, map: rearTex, metalness: 0.3, roughness: 0.55 });
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(lidW - 2, lidH - 2), rearMat);
  rear.rotation.y = Math.PI;
  rear.position.set(0, yMid - 0.3, Z_FRONT - D - 0.05);
  M.add(rear);
  const ZR = Z_FRONT - D; // rear surface
  const R = new THREE.Group(); R.scale.x = -1; M.add(R); // rear hardware mirrored: cord sits on the left when viewed from behind

  // RCA jack: colored ring + metal shell + center pin, protruding backward (-Z)
  function rca(xmm, ymm, color) {
    const g = new THREE.Group();
    const ringM = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 1.2, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05 }));
    ringM.position.z = -0.6;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 6.5, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8c9cc, metalness: 0.95, roughness: 0.25 }));
    shell.position.z = -4.2;
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.4, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
    ins.position.z = -7.3;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.6, 12).rotateX(Math.PI / 2), recessMat);
    pin.position.z = -7.5;
    g.add(ringM, shell, ins, pin);
    g.position.set(X(xmm), Y(ymm), ZR);
    R.add(g);
  }
  rca(92, 38, 0xd8742a);   // coaxial digital out (orange)
  rca(110, 50, 0xe8e6df);  // audio L (white)
  rca(121, 50, 0xb4202a);  // audio R (red)
  rca(141, 31, 0x2f8f4e);  // component Y (green)
  rca(141, 41, 0x2451b5);  // component Cb (blue)
  rca(141, 51, 0xb4202a);  // component Cr (red)
  rca(152, 51, 0xd8b323);  // composite video (yellow)

  // optical digital out (square socket with shutter)
  const opt = new THREE.Group();
  const optBody = new THREE.Mesh(new THREE.BoxGeometry(9, 9.5, 1.4), blackPlastic);
  optBody.position.z = -0.7;
  const optHole = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 0.6), recessMat);
  optHole.position.set(0, -0.6, -1.3);
  const optDoor = new THREE.Mesh(new THREE.BoxGeometry(5.0, 4.4, 0.3), new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.5 }));
  optDoor.position.set(0, -0.6, -1.5);
  opt.add(optBody, optHole, optDoor);
  opt.position.set(X(83), Y(52), ZR);
  R.add(opt);

  // S-video mini-DIN
  const sv = new THREE.Group();
  const svRing = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1.2, 28).rotateX(Math.PI / 2), blackPlastic);
  svRing.position.z = -0.6;
  const svShell = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 3.5, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8b9bc, metalness: 0.9, roughness: 0.3 }));
  svShell.position.z = -2.8;
  const svIn = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.5, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x202124, roughness: 0.5 }));
  svIn.position.z = -4.4;
  sv.add(svRing, svShell, svIn);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + i * Math.PI * 0.5;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.6, 8).rotateX(Math.PI / 2), screwMat);
    p.position.set(Math.cos(a) * 1.6, Math.sin(a) * 1.6 - 0.3, -4.6);
    sv.add(p);
  }
  sv.position.set(X(165), Y(51), ZR);
  R.add(sv);

  // captive AC power cord (US version) with strain relief, curving away
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.7 });
  const strain = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 9, 24).rotateX(Math.PI / 2), cordMat);
  strain.position.set(X(22), Y(14), ZR - 4.5);
  R.add(strain);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(X(22), Y(14), ZR - 8),
    new THREE.Vector3(X(20), Y(15), ZR - 22),
    new THREE.Vector3(X(12), Y(14), ZR - 34),
    new THREE.Vector3(X(2), Y(10), ZR - 40),
  ]);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 2.6, 12, false), cordMat);
  R.add(cord);

  // rear panel screws
  [[8, 8], [W - 8, 8], [8, 62], [W - 8, 62], [220, 4]].forEach(([xmm, ymm]) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.8, 18).rotateX(Math.PI / 2), screwMat);
    s.position.set(X(xmm), Y(ymm), ZR - 0.3);
    R.add(s);
  });

  // ---- center and scale
  M.position.set(0, -H / 2, 0);
  root.scale.setScalar(MM);

  // ---- animation state
  let lastDraw = -1;
  let lastActive = null;
  function animate(timeSec, isActive) {
    const t = timeSec || 0;
    const active = !!isActive;
    if (vfdCanvas) {
      // redraw ~20 fps while active, and once on state change
      if (active !== lastActive || (active && t - lastDraw > 0.05)) {
        const cx = vfdCanvas.getContext('2d');
        drawVFD(cx, t, active);
        if (!active) vfdIdleLegend(cx);
        vfdTex.needsUpdate = true;
        lastDraw = t;
      }
    }
    vfdMat.emissiveIntensity = active ? 1.9 + 0.15 * Math.sin(t * 2.2) : 0.0;
    standbyMat.emissiveIntensity = active ? 0.0 : 1.4;
    lastActive = active;
  }
  animate(0, false);

  root.userData.device = DEVICE_META;
  root.userData.disposables = disposables;
  return { group: root, animate };
}

export default createDeviceModel;
