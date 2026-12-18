// Stanton M.203 2-channel battle DJ mixer
// Pure browser ES module, zero imports. Pass the THREE namespace to createDeviceModel.
// Layout traced from the official top-panel photo and the Stanton M.203 user manual diagrams.
// Geometry is built in millimetres, then scaled so the largest dimension is ~1.7 units.
// +Z is the front (crossfader / DJ side), +Y is up.
//
// Published spec: 250 W x 352.6 D x 108.2 H mm (H x W x D = 108.2 x 250 x 352.6).
// The spec depth includes the connectors and the front headphone jack, which stick out past the
// steel chassis. The chassis itself measures 250 W x 323 D (manual drawings and the top photo
// both give a chassis ratio of about 0.775), with a top plate about 86 mm above the feet.
// DEVICE_META keeps the requested nominal footprint.

export const DEVICE_META = { id: 'stanton-m203', title: 'Stanton M.203', brand: 'Stanton', category: 'audio_gear', setupGroup: 'Audio Devices', year: 2010, subFormat: '2-Channel Battle DJ Mixer', notes: 'Compact rugged 2-channel Stanton M.203 DJ mixer with 3-band EQ per channel and replaceable crossfader.', dimensionsMm: { w: 230, d: 268, h: 87 }, accentColor: '#22c55e' };

const W = 250;          // chassis width
const D = 323;          // chassis depth
const FOOT_H = 7;       // rubber feet
const TOP = 86;         // top plate height above the table
const PLATE_T = 2.2;
const TARGET = 1.7;     // largest dimension in scene units

// Top-plate layout in mm. u = from left edge, v = from rear edge.
const L = {
  panel: { u0: 59.7, u1: 190.5, v0: 11.2, v1: 316.2, r: 14 },
  ch1: 85.0,
  ch2: 165.8,
  left: 33.9,
  right: 217.1,
  phonoV: 23.5,
  gainV: 60.2,
  hiV: 89.5,
  midV: 118.4,
  lowV: 145.8,
  micV: 58.3,
  toneV: 86.3,
  masterV: 58.3,
  phonesV: 85.7,
  powerLed: { u: 124.9, v: 88.3 },
  cueMaster: { u: 217.0, v: 114.0 },
  cuePan: { u: 217.0, v: 141.8 },
  meterSw: { u: 125.1, v: 172.5 },
  faderV0: 180.2, faderV1: 244.1,
  meterL: 116.6, meterR: 133.6, meterV0: 185.3, meterV1: 239.0,
  faderStartV: 168.5,
  curve: { u: 125.1, v: 254.0 },
  xfV: 290.8,
  screws: [[16.0, 14.3], [232.7, 14.5], [16.5, 168.0], [233.0, 168.0], [17.0, 305.0], [233.5, 305.0]],
};

const COL = {
  black: '#232325',
  blackSide: '#1d1d1f',
  grey: '#a39e96',
  greyHi: '#aaa59d',
  ink: '#f1f1ef',
  inkSoft: '#dcdcd8',
  knob: '#1b1b1d',
};

function makeCanvas(w, h) {
  const c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

// ---------------------------------------------------------------- faceplate texture
function drawFaceplate() {
  const S = 6; // px per mm
  const cw = Math.round(W * S), ch = Math.round(D * S);
  const c = makeCanvas(cw, ch);
  const ctx = c.getContext('2d');
  const X = (u) => u * S, Y = (v) => v * S;

  // black steel top plate with faint brushed grain
  ctx.fillStyle = COL.black;
  ctx.fillRect(0, 0, cw, ch);
  for (let i = 0; i < 2600; i++) {
    const y = Math.random() * ch;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.05)';
    ctx.lineWidth = 1;
    const x0 = Math.random() * cw;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + 20 + Math.random() * 90, y); ctx.stroke();
  }

  // grey centre panel: warm grey, slightly lighter toward the top, thin darker rim
  const p = L.panel;
  const grad = ctx.createLinearGradient(0, Y(p.v0), 0, Y(p.v1));
  grad.addColorStop(0, '#aaa59d');
  grad.addColorStop(0.5, '#a39e96');
  grad.addColorStop(1, '#9b968e');
  rr(ctx, X(p.u0) - 3, Y(p.v0) - 3, X(p.u1 - p.u0) + 6, Y(p.v1 - p.v0) + 6, X(p.r) + 3);
  ctx.fillStyle = '#151517'; ctx.fill();
  rr(ctx, X(p.u0), Y(p.v0), X(p.u1 - p.u0), Y(p.v1 - p.v0), X(p.r));
  ctx.fillStyle = grad; ctx.fill();

  const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  const text = (s, u, v, size, color, weight = '600', align = 'center', spacing = 0) => {
    ctx.save();
    ctx.font = weight + ' ' + (size * S) + 'px ' + FONT;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = (spacing * S) + 'px';
    ctx.fillText(s, X(u), Y(v));
    ctx.restore();
  };
  const line = (u0, v0, u1, v1, w, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = w * S; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(X(u0), Y(v0)); ctx.lineTo(X(u1), Y(v1)); ctx.stroke();
  };

  // radial knob scale: ticks from -140deg to +140deg, "0" at lower left, "10" at lower right
  const knobScale = (u, v, R, ink, labels, labelSize = 3.0) => {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (-140 + (280 * i) / (n - 1)) * Math.PI / 180; // 0 = up, clockwise positive
      const major = i === 0 || i === 5 || i === 10;
      const r0 = R, r1 = R + (major ? 3.4 : 2.6);
      const sx = u + Math.sin(a) * r0, sy = v - Math.cos(a) * r0;
      const ex = u + Math.sin(a) * r1, ey = v - Math.cos(a) * r1;
      line(sx, sy, ex, ey, major ? 0.75 : 0.55, ink);
    }
    const lr = R + 6.2;
    const aL = -140 * Math.PI / 180, aR = 140 * Math.PI / 180;
    text(labels[0], u + Math.sin(aL) * lr - 0.6, v - Math.cos(aL) * lr + 0.4, labelSize, ink, '600');
    text(labels[1], u + Math.sin(aR) * lr + 0.6, v - Math.cos(aR) * lr + 0.4, labelSize, ink, '600');
  };

  const G = COL.ink, K = '#1c1c1e';

  // ---- channel strips on the grey panel
  for (const [u, idx] of [[L.ch1, 1], [L.ch2, 2]]) {
    // phono / line slide switch recess is 3D; labels:
    text('PH' + idx, u - 10.5, L.phonoV + 7.2, 3.0, K, '700');
    text('LINE' + idx, u + 10.5, L.phonoV + 7.2, 3.0, K, '700');
    knobScale(u, L.gainV, 12.2, K, ['0', '10']);
    text('GAIN', u, L.gainV + 15.2, 3.1, K, '700');
    knobScale(u, L.hiV, 12.2, K, ['-\u221e', '+10']);
    text('HI', u, L.hiV + 15.2, 3.1, K, '700');
    knobScale(u, L.midV, 12.2, K, ['-\u221e', '+10']);
    text('MID', u, L.midV + 15.2, 3.1, K, '700');
    knobScale(u, L.lowV, 12.2, K, ['-\u221e', '+10']);
    text('LOW', u, L.lowV + 15.2, 3.1, K, '700');
  }

  // power LED label
  text('POWER', L.powerLed.u, L.powerLed.v + 5.0, 2.9, K, '700');

  // meter switch
  text('METER', L.meterSw.u, L.meterSw.v - 4.6, 2.7, K, '700');
  text('CUE', L.meterSw.u - 12.0, L.meterSw.v, 2.9, K, '700');
  text('MASTER', L.meterSw.u + 14.0, L.meterSw.v, 2.9, K, '700');

  // ---- channel faders
  const fv0 = L.faderV0, fv1 = L.faderV1;
  const marks = [['+6', 0.0], ['', 0.1], ['', 0.2], ['0', 0.3], ['', 0.4], ['', 0.5], ['', 0.6], ['', 0.7], ['', 0.8], ['', 0.9], ['OFF', 1.0]];
  for (const [u, side] of [[L.ch1, 1], [L.ch2, -1]]) {
    for (const [lab, t] of marks) {
      const v = fv0 + (fv1 - fv0) * t;
      const long = lab !== '';
      const inner = u + side * 4.2, outer = u + side * (long ? 19.5 : 15.5);
      line(inner, v, outer, v, long ? 0.8 : 0.45, K);
      if (lab === '0') text('0', u + side * 22.5, v, 2.8, K, '700');
      if (lab === '+6') text('+6', u + side * 22.8, v, 2.8, K, '700');
      if (lab === 'OFF') text('OFF', u + side * 24.0, v, 2.8, K, '700');
    }
    // slot outline
    rr(ctx, X(u - 1.9), Y(fv0 - 2.5), X(3.8), Y(fv1 - fv0 + 5), X(1.9));
    ctx.fillStyle = '#0b0b0c'; ctx.fill();
  }

  // fader curve
  text('CUT', L.curve.u - 12.0, L.curve.v, 2.9, K, '700');
  text('MIX', L.curve.u + 12.0, L.curve.v, 2.9, K, '700');
  text('FADER CURVE', L.curve.u, L.curve.v + 5.0, 2.9, K, '700');

  // ---- crossfader
  const xv = L.xfV;
  for (let i = -5; i <= 5; i++) {
    const u = 125.0 + i * 6.6;
    if (i === 0) continue;
    const end = Math.abs(i) === 5;
    line(u, xv - (end ? 16 : 12.5), u, xv + (end ? 16 : 12.5), end ? 1.1 : 0.5, K);
  }
  rr(ctx, X(125.0 - 27), Y(xv - 1.9), X(54), Y(3.8), X(1.9));
  ctx.fillStyle = '#0b0b0c'; ctx.fill();
  text('1', 80.5, xv + 1.0, 7.0, K, '500');
  text('2', 169.5, xv + 1.0, 7.0, K, '500');

  // ---- left black side: mic, tone, fader start
  knobScale(L.left, L.micV, 12.2, G, ['0', '10']);
  text('MIC', L.left, L.micV + 15.4, 3.1, G, '700');
  knobScale(L.left, L.toneV, 12.2, G, ['LOW', 'HI'], 2.7);
  text('TONE', L.left, L.toneV + 15.4, 3.1, G, '700');
  text('ON', L.left - 14.5, L.faderStartV - 5.2, 2.9, G, '700');
  text('OFF', L.left + 14.5, L.faderStartV - 5.2, 2.9, G, '700');
  text('FADER START', L.left, L.faderStartV + 6.4, 3.0, G, '700');

  // ---- right black side: logo, master, headphones, cue, cue pan, fader start
  ctx.save();
  ctx.fillStyle = '#d9d9d6';
  ctx.font = '800 ' + (9.2 * S) + 'px ' + FONT;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('stanton', X(199.5), Y(12.6));
  ctx.restore();
  // small triangle over the logo
  ctx.fillStyle = '#d9d9d6';
  ctx.beginPath(); ctx.moveTo(X(214.5), Y(1.9)); ctx.lineTo(X(216.3), Y(3.6)); ctx.lineTo(X(212.7), Y(3.6)); ctx.closePath(); ctx.fill();
  text('POWER', 208.5, 2.8, 2.0, '#cfcfca', '600', 'center', 0.2);
  text('M.203', 210.5, 17.2, 4.2, '#e6e6e2', '800');

  knobScale(L.right, L.masterV, 12.2, G, ['0', '10']);
  text('MASTER', L.right, L.masterV + 15.4, 3.1, G, '700');
  knobScale(L.right, L.phonesV, 12.2, G, ['0', '10']);
  text('HEADPHONES', L.right, L.phonesV + 15.4, 3.1, G, '700');
  text('CUE', L.cueMaster.u - 15.0, L.cueMaster.v, 2.9, G, '700');
  text('MASTER', L.cueMaster.u + 16.5, L.cueMaster.v, 2.9, G, '700');
  text('CH-1', L.cuePan.u - 12.5, L.cuePan.v + 6.6, 2.8, G, '700');
  text('CH-2', L.cuePan.u + 12.5, L.cuePan.v + 6.6, 2.8, G, '700');
  text('CUE PAN', L.cuePan.u, L.cuePan.v + 10.6, 3.0, G, '700');
  text('ON', L.right - 14.5, L.faderStartV - 5.2, 2.9, G, '700');
  text('OFF', L.right + 14.5, L.faderStartV - 5.2, 2.9, G, '700');
  text('FADER START', L.right, L.faderStartV + 6.4, 3.0, G, '700');
  text('HEADPHONES', 224.0, 316.0, 2.7, G, '700');
  ctx.fillStyle = G;
  ctx.beginPath(); ctx.moveTo(X(222.2), Y(319.0)); ctx.lineTo(X(225.8), Y(319.0)); ctx.lineTo(X(224.0), Y(321.0)); ctx.closePath(); ctx.fill();

  return c;
}

// ---------------------------------------------------------------- rear panel texture
function drawRear() {
  const S = 6;
  const cw = Math.round(W * S), chh = Math.round((TOP - FOOT_H) * S);
  const c = makeCanvas(cw, chh);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a2a2c'; ctx.fillRect(0, 0, cw, chh);
  const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  // canvas y: 0 = top of rear plate. Rear seen from behind: left of canvas = mixer's right side.
  const text = (s, x, y, size, weight = '600') => {
    ctx.font = weight + ' ' + (size * S) + 'px ' + FONT;
    ctx.fillStyle = '#e4e4e0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s, x * S, y * S);
  };
  ctx.save();
  // plane is rotated 180deg about Y, so canvas x already reads correctly from behind // mirror so labels read correctly when viewed from behind
  ctx.fillStyle = '#d9d9d6';
  ctx.font = '800 ' + (7 * S) + 'px ' + FONT; ctx.textAlign = 'left';
  ctx.fillText('stanton', 60 * S, 22 * S);
  ctx.font = '800 ' + (3.6 * S) + 'px ' + FONT;
  ctx.fillText('M.203', 66 * S, 28 * S);
  ctx.restore();
  return c;
}

// ---------------------------------------------------------------- geometry helpers
function roundedRectShape(THREE, w, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Extruded rounded rectangle lying flat (XZ), from y=0 up to y=h. Optional bevel.
function roundedSlab(THREE, w, d, h, r, bevel = 0) {
  const shape = roundedRectShape(THREE, w, d, r);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, h - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

function stadiumShape(THREE, len, wid) {
  const s = new THREE.Shape();
  const r = wid / 2, hl = len / 2 - r;
  s.moveTo(-hl, -r);
  s.lineTo(hl, -r);
  s.absarc(hl, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-hl, r);
  s.absarc(-hl, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  return s;
}

export function createDeviceModel(THREE) {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  // mm -> model local coords (chassis centred on origin in XZ)
  const mx = (u) => u - W / 2;
  const mz = (v) => v - D / 2;

  const matBlackSteel = new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.48, metalness: 0.55 });
  const matSide = new THREE.MeshStandardMaterial({ color: 0x1f1f22, roughness: 0.55, metalness: 0.5 });
  const matKnob = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.78, metalness: 0.05 });
  const matKnobTop = new THREE.MeshStandardMaterial({ color: 0x202023, roughness: 0.6, metalness: 0.05 });
  const matPointer = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4 });
  const matSlot = new THREE.MeshStandardMaterial({ color: 0x070708, roughness: 0.9 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xc9cbd0, roughness: 0.25, metalness: 0.95 });
  const matScrew = new THREE.MeshStandardMaterial({ color: 0x8d8f93, roughness: 0.35, metalness: 0.9 });
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.95 });
  const matSwitchBody = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6 });
  const matSwitchKnob = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.35, metalness: 0.4 });

  // ---- chassis
  const bodyH = TOP - FOOT_H - PLATE_T + 0.6;
  const body = new THREE.Mesh(roundedSlab(THREE, W - 1.2, D - 1.2, bodyH, 6.5, 0.6), matSide);
  body.position.y = FOOT_H;
  model.add(body);

  const faceCanvas = drawFaceplate();
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 8;
  const plateGeo = roundedSlab(THREE, W, D, PLATE_T, 7.0, 0.5);
  // remap top-face UVs of the extruded slab to planar projection
  {
    const pos = plateGeo.attributes.position;
    const uv = plateGeo.attributes.uv;
    const nrm = plateGeo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      if (nrm.getY(i) > 0.5) uv.setXY(i, pos.getX(i) / W + 0.5, 0.5 - pos.getZ(i) / D);
    }
    uv.needsUpdate = true;
  }
  const plateMats = [
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5, metalness: 0.35 }),
    matBlackSteel,
  ];
  const plate = new THREE.Mesh(plateGeo, plateMats);
  plate.position.y = TOP - PLATE_T;
  model.add(plate);

  // ---- rubber feet
  for (const [u, v] of [[22, 24], [W - 22, 24], [22, D - 24], [W - 22, D - 24]]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.6, FOOT_H, 24), matRubber);
    f.position.set(mx(u), FOOT_H / 2, mz(v));
    model.add(f);
  }

  // ---- screws on the top plate
  for (const [u, v] of L.screws) {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.7, 24), matScrew);
    head.position.set(mx(u), TOP + 0.15, mz(v));
    model.add(head);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 0.7), matSlot);
    s1.position.set(mx(u), TOP + 0.5, mz(v));
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 4.6), matSlot);
    s2.position.set(mx(u), TOP + 0.5, mz(v));
    const rot = ((u * 7 + v * 3) % 90) * Math.PI / 180;
    s1.rotation.y = rot; s2.rotation.y = rot;
    model.add(s1, s2);
  }

  // ---- knobs
  function addKnob(u, v, radius = 9.2, height = 15.5, angleDeg = 0) {
    const g = new THREE.Group();
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.6, radius + 1.0, 1.6, 40), matKnob);
    skirt.position.y = 0.8;
    g.add(skirt);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.4, radius, height - 1.2, 48), matKnob);
    body.position.y = 1.2 + (height - 1.2) / 2;
    g.add(body);
    // fine vertical grip ribs
    const ribs = 36;
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.55, height - 3.2, 0.5), matKnobTop);
      const rr2 = radius - 0.05;
      rib.position.set(Math.sin(a) * rr2, 1.6 + (height - 3.2) / 2, Math.cos(a) * rr2);
      rib.rotation.y = a;
      g.add(rib);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius - 1.3, radius - 0.5, 1.0, 48), matKnobTop);
    cap.position.y = height + 0.3;
    g.add(cap);
    const ptr = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, radius - 2.2), matPointer);
    ptr.position.set(0, height + 0.95, -(radius - 2.2) / 2 - 0.4);
    g.add(ptr);
    const ptrSide = new THREE.Mesh(new THREE.BoxGeometry(1.5, height * 0.55, 0.45), matPointer);
    ptrSide.position.set(0, height - height * 0.27, -(radius - 0.1));
    g.add(ptrSide);
    g.rotation.y = angleDeg * Math.PI / 180;
    g.position.set(mx(u), TOP, mz(v));
    model.add(g);
    return g;
  }

  for (const u of [L.ch1, L.ch2]) {
    addKnob(u, L.gainV);
    addKnob(u, L.hiV);
    addKnob(u, L.midV);
    addKnob(u, L.lowV);
  }
  addKnob(L.left, L.micV, 9.2, 15.5, -40);
  addKnob(L.left, L.toneV);
  addKnob(L.right, L.masterV, 9.2, 15.5, 30);
  addKnob(L.right, L.phonesV, 9.2, 15.5, -20);

  // cue pan: small vertical slider-style lever (black slot with a silver-white lever)
  {
    const u = L.cuePan.u, v = L.cuePan.v;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(20, 1.2, 6.2), matSwitchBody);
    slot.position.set(mx(u), TOP + 0.3, mz(v));
    model.add(slot);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(3.0, 9.5, 4.6), new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.45, metalness: 0.3 }));
    lever.position.set(mx(u), TOP + 5.0, mz(v));
    model.add(lever);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8.0, 4.8), matPointer);
    tip.position.set(mx(u), TOP + 5.6, mz(v));
    model.add(tip);
  }

  // ---- slide switches: pill recess with a small slider
  function addSlideSwitch(u, v, horizontal = true, pos = 0, len = 21, wid = 7.6) {
    const g = new THREE.Group();
    const recessGeo = new THREE.ExtrudeGeometry(stadiumShape(THREE, len, wid), { depth: 1.0, bevelEnabled: false, curveSegments: 10 });
    recessGeo.rotateX(-Math.PI / 2);
    if (!horizontal) recessGeo.rotateY(Math.PI / 2);
    const recess = new THREE.Mesh(recessGeo, matSwitchBody);
    recess.position.y = -0.2;
    g.add(recess);
    const slider = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? 6.2 : 4.6, 3.2, horizontal ? 5.2 : 6.2), matSwitchKnob);
    const travel = (len - 9) / 2;
    if (horizontal) slider.position.set(pos * travel, 1.9, 0); else slider.position.set(0, 1.9, pos * travel);
    g.add(slider);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? 1.0 : 4.0, 0.4, horizontal ? 4.6 : 1.0), matPointer);
    ridge.position.copy(slider.position); ridge.position.y = 3.6;
    g.add(ridge);
    g.position.set(mx(u), TOP, mz(v));
    model.add(g);
  }
  addSlideSwitch(L.ch1, L.phonoV, true, -1, 22);
  addSlideSwitch(L.ch2, L.phonoV, true, -1, 22);
  addSlideSwitch(L.meterSw.u, L.meterSw.v, true, 1, 13.5, 6.2);
  addSlideSwitch(L.curve.u, L.curve.v, true, -1, 13.5, 6.2);
  addSlideSwitch(L.cueMaster.u, L.cueMaster.v, true, -1, 22);
  addSlideSwitch(L.left, L.faderStartV, true, -1, 28, 6.4);
  addSlideSwitch(L.right, L.faderStartV, true, -1, 28, 6.4);

  // ---- power LED (white/blue-white)
  const powerMat = new THREE.MeshStandardMaterial({ color: 0xdfe8ff, emissive: 0xbfd4ff, emissiveIntensity: 1.6, roughness: 0.3 });
  const powerLed = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.0, 20), powerMat);
  powerLed.position.set(mx(L.powerLed.u), TOP + 0.4, mz(L.powerLed.v));
  model.add(powerLed);
  const powerRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.45, 8, 24), matChrome);
  powerRing.rotation.x = Math.PI / 2;
  powerRing.position.set(mx(L.powerLed.u), TOP + 0.3, mz(L.powerLed.v));
  model.add(powerRing);

  // ---- LED level meters: two columns of 10 segments in black rounded frames
  const SEGMENTS = 10;
  const meterAnims = [];
  const segColors = [];
  for (let i = 0; i < SEGMENTS; i++) {
    // i = 0 bottom ... 9 top: 7 green, 1 amber, 2 red
    segColors.push(i >= 8 ? 0xff3b30 : i === 7 ? 0xffb020 : 0x2fe06a);
  }
  for (const u of [L.meterL, L.meterR]) {
    const v0 = L.meterV0, v1 = L.meterV1;
    const frameGeo = new THREE.ExtrudeGeometry(roundedRectShape(THREE, 13.0, v1 - v0 + 2.4, 5.2), { depth: 1.4, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2, curveSegments: 10 });
    frameGeo.rotateX(-Math.PI / 2);
    const frame = new THREE.Mesh(frameGeo, new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.35, metalness: 0.2 }));
    frame.position.set(mx(u), TOP - 0.2, mz((v0 + v1) / 2));
    model.add(frame);
    const col = [];
    for (let i = 0; i < SEGMENTS; i++) {
      const t = (i + 0.5) / SEGMENTS;
      const v = (v1 - 2.2) - t * (v1 - v0 - 4.4);
      const mat = new THREE.MeshStandardMaterial({ color: segColors[i], emissive: segColors[i], emissiveIntensity: 0.15, roughness: 0.35 });
      const sg = new THREE.ExtrudeGeometry(stadiumShape(THREE, 7.4, 3.1), { depth: 0.6, bevelEnabled: false, curveSegments: 8 });
      sg.rotateX(-Math.PI / 2);
      const seg = new THREE.Mesh(sg, mat);
      seg.position.set(mx(u), TOP + 1.4, mz(v));
      model.add(seg);
      col.push(mat);
    }
    meterAnims.push(col);
  }

  // ---- channel faders
  const capMat = new THREE.MeshStandardMaterial({ color: 0x4a4b4f, roughness: 0.55, metalness: 0.15 });
  const capGroove = new THREE.MeshStandardMaterial({ color: 0x2c2d30, roughness: 0.6 });
  function addFaderCap(u, v, w, d, h) {
    const g = new THREE.Group();
    const cap = new THREE.Mesh(roundedSlab(THREE, w, d, h, 1.6, 0.6), capMat);
    g.add(cap);
    for (let i = -2; i <= 2; i++) {
      const gr = new THREE.Mesh(new THREE.BoxGeometry(w - 2.0, 0.35, 0.7), capGroove);
      gr.position.set(0, h + 0.05, i * (d / 6));
      g.add(gr);
    }
    const idx = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.4, 0.9), matPointer);
    idx.position.set(0, h + 0.1, 0);
    g.add(idx);
    g.position.set(mx(u), TOP + 0.2, mz(v));
    model.add(g);
    return g;
  }
  // channel faders: slots run along v, caps wide across u
  addFaderCap(L.ch1, L.faderV0 + 0.3 * (L.faderV1 - L.faderV0) + 3.0, 23.5, 13.0, 7.0);
  addFaderCap(L.ch2, L.faderV0 + 0.3 * (L.faderV1 - L.faderV0) + 3.0, 23.5, 13.0, 7.0);

  // crossfader cap: tall along v, narrow along u, ridged
  const xf = new THREE.Group();
  {
    const cap = new THREE.Mesh(roundedSlab(THREE, 8.6, 25.0, 11.0, 2.2, 0.8), new THREE.MeshStandardMaterial({ color: 0x3c3d41, roughness: 0.5, metalness: 0.15 }));
    xf.add(cap);
    for (let i = -4; i <= 4; i++) {
      const gr = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.35, 0.6), capGroove);
      gr.position.set(0, 11.05, i * 2.4);
      xf.add(gr);
    }
    const idx = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 24.0), matPointer);
    idx.position.set(0, 11.1, 0);
    xf.add(idx);
    xf.position.set(mx(125.0), TOP + 0.2, mz(L.xfV));
    model.add(xf);
  }
  const xfBaseX = xf.position.x;

  // ---- front panel: 1/4" headphone jack at the front right
  {
    const u = 224.0;
    const zFront = D / 2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 9.0, 28), matChrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(mx(u), FOOT_H + 30, zFront + 3.5);
    model.add(barrel);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 2.4, 6), matChrome);
    nut.rotation.x = Math.PI / 2;
    nut.position.set(mx(u), FOOT_H + 30, zFront + 1.2);
    model.add(nut);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.6, 24), matSlot);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(mx(u), FOOT_H + 30, zFront + 8.0);
    model.add(hole);
  }

  // ---- rear panel details
  {
    const zRear = -D / 2;
    const rearTex = new THREE.CanvasTexture(drawRear());
    rearTex.colorSpace = THREE.SRGBColorSpace;
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(W - 4, TOP - FOOT_H - 2), new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.55, metalness: 0.45 }));
    rearPlate.rotation.y = Math.PI;
    rearPlate.position.set(0, FOOT_H + (TOP - FOOT_H) / 2, zRear - 0.65);
    model.add(rearPlate);

    // positions given as seen from behind: bx = distance from the rear-view left edge
    const rx = (bx) => W / 2 - bx;
    const addRCA = (bx, y, color) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 1.2, 24), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(rx(bx), y, zRear - 1.2);
      model.add(ring);
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 6.0, 24), matChrome);
      shell.rotation.x = Math.PI / 2;
      shell.position.set(rx(bx), y, zRear - 3.6);
      model.add(shell);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 16), matSlot);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(rx(bx), y, zRear - 6.7);
      model.add(hole);
    };
    const yTop = FOOT_H + 50, yBot = FOOT_H + 34;
    // rear view left->right: power, dc, master L/R, rec L/R, ch2 line/ph, ch1 line/ph, mic
    const pwr = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 3), new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.5 }));
    pwr.position.set(rx(30), FOOT_H + 40, zRear - 2.0);
    model.add(pwr);
    const dc = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 5, 20), matSlot);
    dc.rotation.x = Math.PI / 2; dc.position.set(rx(40), FOOT_H + 20, zRear - 3.0);
    model.add(dc);
    for (const bx of [78, 92]) { addRCA(bx, yTop, 0xe8e8e4); addRCA(bx + 14 * 0, yBot, 0xd23a30); }
    for (const bx of [128, 142]) { addRCA(bx, yTop, 0xe8e8e4); addRCA(bx, yBot, 0xd23a30); }
    for (const bx of [172, 186]) { addRCA(bx, yTop, 0xe8e8e4); addRCA(bx, yBot, 0xd23a30); }
    for (const bx of [160, 204]) {
      const gnd = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 5, 18), matSlot);
      gnd.rotation.x = Math.PI / 2; gnd.position.set(rx(bx), yTop - 2, zRear - 3.0);
      model.add(gnd);
    }
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 7, 28), matChrome);
    mic.rotation.x = Math.PI / 2; mic.position.set(rx(224), yTop - 4, zRear - 4.0);
    model.add(mic);
    const micHole = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.6, 20), matSlot);
    micHole.rotation.x = Math.PI / 2; micHole.position.set(rx(224), yTop - 4, zRear - 7.6);
    model.add(micHole);
    // fader start 3.5mm jacks on top row
    for (const bx of [104, 122]) {
      const j = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 3, 18), matSlot);
      j.rotation.x = Math.PI / 2; j.position.set(rx(bx), FOOT_H + 64, zRear - 2.0);
      model.add(j);
    }
  }

  // ---- centre and scale
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3(); box.getSize(size);
  const center = new THREE.Vector3(); box.getCenter(center);
  model.position.sub(center);
  const s = TARGET / Math.max(size.x, size.y, size.z);
  root.scale.setScalar(s);

  function setMeter(col, level) {
    for (let i = 0; i < col.length; i++) {
      const th = (i + 0.5) / col.length;
      const on = level >= th - 0.04;
      const partial = Math.max(0, Math.min(1, (level - (th - 0.1)) / 0.1));
      col[i].emissiveIntensity = on ? 2.2 : 0.05 + 0.2 * partial;
      // unlit segments read as dark tinted lenses, lit ones glow in their colour
      col[i].color.setHex(segColors[i]).multiplyScalar(on ? 1.0 : 0.22);
    }
  }

  function animate(timeSec, isActive) {
    const t = timeSec || 0;
    if (isActive) {
      const l1 = 0.55 + 0.32 * Math.sin(t * 5.1) * Math.sin(t * 2.3 + 0.7) + 0.08 * Math.sin(t * 11.0);
      const l2 = 0.55 + 0.32 * Math.sin(t * 4.6 + 1.9) * Math.sin(t * 2.7) + 0.08 * Math.sin(t * 9.3 + 1.0);
      setMeter(meterAnims[0], Math.max(0.08, Math.min(1, l1)));
      setMeter(meterAnims[1], Math.max(0.08, Math.min(1, l2)));
      // gentle scratch-like slide of the crossfader, about +/- 9 mm
      xf.position.x = xfBaseX + 9 * Math.sin(t * 3.2) * (0.6 + 0.4 * Math.sin(t * 1.3));
      powerMat.emissiveIntensity = 1.6;
    } else {
      setMeter(meterAnims[0], 0.0);
      setMeter(meterAnims[1], 0.0);
      xf.position.x = xfBaseX;
    }
  }
  animate(0, false);

  return { group: root, animate };
}
