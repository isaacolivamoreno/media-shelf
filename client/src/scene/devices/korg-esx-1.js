// Korg Electribe SX (ESX-1), red. Procedural Three.js model.
// Pure browser ES module, zero imports. Pass the THREE namespace to createDeviceModel.
// Coordinates: +Y up, +Z front. Largest dimension (width) = 1.8 units. 1 unit = 198.9 mm.

export const DEVICE_META = { id: 'korg-esx-1', title: 'Korg Electribe SX (ESX-1)', brand: 'Korg', category: 'audio_gear', setupGroup: 'Audio Devices', year: 2003, subFormat: 'Valve Force Music Production Sampler (Red)', notes: 'Iconic red Korg ESX-1 groovebox with twin Valve Force vacuum tubes, 16-step sequencer, and ribbon controller.', dimensionsMm: { w: 358, d: 256, h: 62 }, accentColor: '#dc2626' };

const MM = 1.8 / 358;
const W = 358 * MM;
const D = 256 * MM;
const H = 62 * MM;

// Reference top-view photo is 560 x 404 px. Layout coordinates below are in those pixels.
const RW = 560;
const RH = 404;
const px = (x) => (x / RW - 0.5) * W;
const pz = (y) => (y / RH - 0.5) * D;
const ps = (p) => (p / RW) * W; // horizontal pixel length -> units
const psz = (p) => (p / RH) * D;

const FONT = '"Archivo Narrow", "Roboto Condensed", "Arial Narrow", Arial, sans-serif';

function canUseDOM() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(THREE, canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- faceplate
function brushedRed(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c8172f');
  g.addColorStop(0.45, '#c2142c');
  g.addColorStop(1, '#b5112a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // horizontal brushed streaks
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const y = rnd() * h;
    const x = rnd() * w;
    const len = 60 + rnd() * 600;
    const light = rnd() > 0.5;
    ctx.strokeStyle = light ? 'rgba(255,190,190,' + (0.03 + rnd() * 0.07) + ')' : 'rgba(60,0,10,' + (0.03 + rnd() * 0.08) + ')';
    ctx.lineWidth = 0.6 + rnd() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rnd() - 0.5) * 1.2);
    ctx.stroke();
  }
  // soft sheen band
  const s = ctx.createLinearGradient(0, 0, w, h);
  s.addColorStop(0, 'rgba(255,255,255,0.05)');
  s.addColorStop(0.5, 'rgba(255,255,255,0)');
  s.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, w, h);
}

function drawFaceplate(THREE) {
  const K = 4; // canvas px per reference px
  const c = makeCanvas(RW * K, RH * K);
  const ctx = c.getContext('2d');
  ctx.scale(K, K);
  brushedRed(ctx, RW, RH);

  const WHITE = '#f2f2f0';
  const SILVER = '#e6e6e4';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const text = (s, x, y, size, opt = {}) => {
    ctx.save();
    ctx.fillStyle = opt.color || WHITE;
    ctx.font = (opt.weight || '700') + ' ' + size + 'px ' + (opt.font || FONT);
    ctx.textAlign = opt.align || 'center';
    ctx.textBaseline = opt.base || 'middle';
    if (opt.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = opt.spacing + 'px';
    if (opt.scaleX) { ctx.translate(x, y); ctx.scale(opt.scaleX, 1); ctx.fillText(s, 0, 0); }
    else ctx.fillText(s, x, y);
    ctx.restore();
  };
  const line = (pts, color = WHITE, lw = 0.7) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    ctx.restore();
  };
  const rrect = (x, y, w, h, r) => {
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
  };
  const strokeRR = (x, y, w, h, r, color = WHITE, lw = 0.7) => {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw; rrect(x, y, w, h, r); ctx.stroke(); ctx.restore();
  };
  const fillRR = (x, y, w, h, r, color) => {
    ctx.save(); ctx.fillStyle = color; rrect(x, y, w, h, r); ctx.fill(); ctx.restore();
  };
  // knob tick ring: ticks from a0 to a1 degrees (0 = up, clockwise)
  const ticks = (cx, cy, r, n, a0 = -135, a1 = 135, len = 1.6) => {
    ctx.save();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 0.45;
    for (let i = 0; i < n; i++) {
      const a = ((a0 + (a1 - a0) * (n === 1 ? 0 : i / (n - 1))) - 90) * Math.PI / 180 + Math.PI / 2;
      const x0 = cx + Math.cos(a) * r, y0 = cy + Math.sin(a) * r;
      const x1 = cx + Math.cos(a) * (r + len), y1 = cy + Math.sin(a) * (r + len);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    ctx.restore();
  };
  const arc = (cx, cy, r, a0, a1) => {
    ctx.save(); ctx.strokeStyle = WHITE; ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, r, (a0 - 90) * Math.PI / 180, (a1 - 90) * Math.PI / 180);
    ctx.stroke(); ctx.restore();
  };
  const led = (x, y, r = 1.5, color = '#2a0508') => {
    ctx.save();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.35; ctx.stroke();
    ctx.restore();
  };

  // ---------------- rear-edge labels (jack labels printed along the back edge)
  const rear = (label, x, sub) => {
    text(label, x, 9.5, 3.4, { spacing: 0.2 });
    if (sub) text(sub, x, 13.2, 2.8, { weight: '600' });
  };
  line([[50, 7.5], [50, 12], [92, 12], [92, 7.5]], WHITE, 0.5);
  rear('L/MONO', 58); rear('R', 86);
  text('OUTPUT', 71, 5.2, 3.2);
  line([[104, 7.5], [104, 12], [150, 12], [150, 7.5]], WHITE, 0.5);
  rear('LEVEL', 114); rear('AUDIO IN', 138);
  text('MIDI', 212, 5.6, 3.2);
  line([[190, 8], [190, 12], [236, 12], [236, 8]], WHITE, 0.5);
  rear('IN', 196); rear('OUT', 212); rear('THRU', 229);
  line([[372, 8], [372, 12], [424, 12], [424, 8]], WHITE, 0.5);
  rear('OUT', 380); rear('THRU', 416);
  text('MIDI', 398, 5.6, 3.2);
  line([[462, 8], [462, 12], [476, 12]], WHITE, 0.5);
  rear('STANDBY', 469); rear('ON', 486);
  text('AC9V', 512, 9.5, 3.2);

  // ---------------- outer frame lines
  const OL = 15, OR = 545;
  // left section outline: top line from left, then curves down around the valve window to the display's right
  ctx.save();
  ctx.strokeStyle = WHITE; ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(OL, 214);
  ctx.lineTo(OL, 48); ctx.quadraticCurveTo(OL, 41, OL + 7, 41);
  ctx.lineTo(181, 41);
  ctx.bezierCurveTo(196, 41, 200, 62, 214, 86);
  ctx.bezierCurveTo(230, 112, 262, 112, 281, 112);
  ctx.stroke();
  // right section outline
  ctx.beginPath();
  ctx.moveTo(381, 41);
  ctx.lineTo(OR - 7, 41); ctx.quadraticCurveTo(OR, 41, OR, 48);
  ctx.lineTo(OR, 252);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(381, 41);
  ctx.bezierCurveTo(366, 41, 362, 62, 348, 86);
  ctx.bezierCurveTo(332, 112, 300, 112, 281, 112);
  ctx.stroke();
  ctx.restore();

  // ---------------- logo
  text('KORG', 50, 54, 17, { weight: '800', scaleX: 1.08, spacing: 0.3 });
  // ELECTRIBE boxed
  strokeRR(80, 48.5, 46, 11, 1.2, WHITE, 0.8);
  text('ELEC', 91, 54.3, 6.2, { weight: '800', spacing: 0.4 });
  ctx.save(); ctx.fillStyle = WHITE; ctx.beginPath();
  ctx.moveTo(103, 50.5); ctx.lineTo(108, 54.3); ctx.lineTo(103, 58.1); ctx.closePath(); ctx.fill(); ctx.restore();
  text('RIBE', 116.5, 54.3, 6.2, { weight: '800', spacing: 0.4 });
  text('SX', 138, 54, 16, { weight: '800', scaleX: 1.05 });

  // knob labels top-left
  text('MASTER VOLUME', 42, 68.5, 3.6);
  text('TUBE GAIN', 88, 68.5, 3.6);
  text('AUDIO IN LEVEL', 148, 68.5, 3.6);
  [[42, 80], [88, 80], [148, 80]].forEach(([x, y]) => { ticks(x, y, 9.2, 11); arc(x, y, 9.2, -135, 135); });
  text('MIN', 34.5, 88.5, 2.8); text('MAX', 49.5, 88.5, 2.8);

  // ---------------- VALVE FORCE
  text('VALVE', 269, 17.5, 8.5, { weight: '800', font: 'Georgia, "Times New Roman", serif', spacing: 0.3 });
  text('FORCE', 299, 17.5, 8.5, { weight: '500', font: 'Georgia, "Times New Roman", serif', spacing: 0.6 });

  // ---------------- display surround (silver)
  ctx.save();
  const dg = ctx.createLinearGradient(0, 101, 0, 169);
  dg.addColorStop(0, '#d9dbd8'); dg.addColorStop(0.5, '#ececea'); dg.addColorStop(1, '#cfd1cf');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(35, 101); ctx.lineTo(226, 101); ctx.lineTo(247, 124); ctx.lineTo(247, 163);
  ctx.quadraticCurveTo(247, 169, 241, 169); ctx.lineTo(35, 169); ctx.quadraticCurveTo(29, 169, 29, 163);
  ctx.lineTo(29, 107); ctx.quadraticCurveTo(29, 101, 35, 101); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9a9c9a'; ctx.lineWidth = 0.6; ctx.stroke();
  ctx.restore();
  text('ESX-1 Music Production Sampler', 81, 107.5, 4.6, { color: '#1d1d1f', weight: '700' });
  // LCD bezel
  fillRR(45, 112.5, 70, 44.5, 1.5, '#2b2d2a');
  // step number row under LCD
  const nums = '1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16'.split(' ');
  nums.forEach((n, i) => text(n, 48 + i * 4.25, 160.5, 3.2, { color: '#1d1d1f', weight: '700' }));
  text('AUDIO IN THRU', 154, 107.5, 3.6, { color: '#b3122a' });
  text('BEAT', 190, 107.5, 3.6, { color: '#1d1d1f' });
  // mode buttons printed
  [['TEMPO LOCK', 121], ['AUTO BPM SCAN', 131.5], ['WRITE', 143]].forEach(() => {});
  text('TEMPO LOCK', 154, 121, 3.8, { color: '#1d1d1f' });
  text('AUTO BPM SCAN', 154, 131.5, 3.8, { color: '#1d1d1f' });
  text('WRITE', 154, 153.5, 3.8, { color: '#1d1d1f' });

  // cursor up/down labels
  text('1. PATTERN', 50, 178, 3.8, { align: 'left' });
  ['TEMPO', 'SWING', 'LENGTH', 'BEAT', 'OUTPUT BUS', 'LAST STEP', 'SWING SW', 'ROLL'].forEach((s, i) => text(s, 50, 183.5 + i * 3.6, 3.2, { align: 'left', weight: '600' }));

  // ---------------- mode parameter columns
  const cols = [
    [83, ['2. SAMPLE', 'START', 'END', 'SAMPLE TUNE', 'REVERSE', 'LOOP', 'TIME SLICE', 'SLICE NO.', 'STRETCH STEP']],
    [118, ['3. MOTION DEST', 'MOTION WAVE', 'DRIVE MODE', 'GATE TIME', 'ROLL TYPE', 'STEP REC', ' ']],
    [152, ['4. SONG', 'TEMPO', 'MUTE HOLD', 'NEXT SONG NO', 'EVENT REC', 'TEMPO LOCK', 'AUTO SAMPLING']],
    [187, ['5. MIDI', 'CLOCK', 'NOTE NO.', 'MIDI CH', 'MIDI DUMP', 'MIDI FILTER', 'SYNCH POL', 'SYNCH UNIT']],
    [222, ['6. UTILITY', 'CARD FORMAT', 'CARD LOAD', 'CARD SAVE', 'LCD CONTRAST', 'START/END POINT', 'STEP REC MODE', 'AUTO SAMPLING', 'PROTECT']],
  ];
  cols.forEach(([x, arr]) => {
    text(arr[0], x, 178, 3.8, { align: 'left' });
    arr.slice(1).forEach((s, i) => text(s, x, 183.5 + i * 3.6, 3.1, { align: 'left', weight: '600' }));
  });
  // mode select buttons row
  strokeRR(OL, 213.5, 277, 43, 3, WHITE, 0.7);

  // ---------------- EFFECT
  text('EFFECT', 318, 118, 6.4, { weight: '500', font: 'italic 600 6.4px Georgia, serif' });
  const fxL = ['TALKING MOD', 'RING MOD', 'CHORUS/FLG', 'PHASER', 'COMPRESSOR', 'DISTORTION', 'DECIMATOR', 'REVERB', 'BPM SYNC DELAY', 'TAPE ECHO'];
  fxL.forEach((s, i) => text(s, 296, 125 + i * 3.9, 3.2, { align: 'right', weight: '600' }));
  const fxR = ['PITCH SHIFTER', 'GRAIN SHIFTER', 'CHO/FLG', 'PHASER', 'COMPRESSOR', 'DISTORTION', 'DECIMATOR', 'REVERB', 'MOD DELAY', 'LPF'];
  fxR.forEach((s, i) => text(s, 340, 125 + i * 3.9, 3.2, { align: 'left', weight: '600' }));
  arc(318, 132, 20.5, -140, 140);
  ticks(318, 132, 20.5, 17, -140, 140, 1.8);
  text('FX EDIT 1', 291, 170.5, 3.6);
  text('FX EDIT 2', 343, 170.5, 3.6);
  [[291, 180], [343, 180]].forEach(([x, y]) => ticks(x, y, 8.6, 11));
  // FX chain / routing diagram
  line([[283, 207], [283, 214], [310, 214]], WHITE, 0.5);
  text('FX 1', 305, 203.5, 3.4);
  text('FX 2', 305, 214, 3.4);
  text('FX 3', 305, 224.5, 3.4);
  led(290, 214, 1.4); led(290, 224.5, 1.4);
  ['EDIT SELECT', 'MOTION SEQ', 'FX CHAIN', 'INIT SELECT', 'MOTION SEQ'].forEach(() => {});
  text('FX 1', 305, 236, 3.2);
  text('FX 2', 312, 236, 3.2);
  text('FX 3', 319, 236, 3.2);

  // ---------------- PART COMMON
  text('PART COMMON', 402, 47.5, 6.2, { weight: '500', font: 'italic 600 6.2px Georgia, serif' });
  text('PITCH/GLIDE', 379, 61, 3.6);
  text('PAN', 425, 61, 3.6);
  text('EG TIME', 379, 106, 3.6);
  text('LEVEL', 425, 106, 3.6);
  text('START POINT', 379, 150, 3.6);
  [[379, 73], [425, 73], [379, 119], [425, 119], [379, 163]].forEach(([x, y]) => { ticks(x, y, 9.2, 11); });
  text('L', 369, 84, 2.8); text('R', 389, 84, 2.8);
  text('EG', 369, 130, 2.8); text('A/B', 389, 130, 2.8);
  line([[402, 41], [402, 58]], WHITE, 0.6);
  line([[445, 48], [445, 196]], WHITE, 0.6);
  // AMP EG / ROLL / FX routing LEDs
  [['FX 1', 204], ['FX 2', 212.5], ['FX 3', 221]].forEach(([s, y]) => { led(372, y, 1.4); text(s, 377, y, 3.2, { align: 'left' }); });

  // ---------------- MODULATION
  text('MODULATION', 495, 47.5, 6.2, { weight: '500', font: 'italic 600 6.2px Georgia, serif' });
  text('SPEED', 471, 61, 3.6);
  text('DEPTH', 517, 61, 3.6);
  [[471, 73], [517, 73]].forEach(([x, y]) => ticks(x, y, 9.2, 11));
  const waves = [[471, 95, 'saw'], [471, 104, 'sqr'], [471, 113, 'tri'], [471, 122, 'smp'], [471, 131, 'sh']];
  waves.forEach(([x, y]) => led(x, y, 1.4));
  const wnames = ['PITCH', 'CUTOFF', 'AMP', 'PAN'];
  wnames.forEach((s, i) => { led(505, 99 + i * 8.5, 1.4); text(s, 510, 99 + i * 8.5, 3.2, { align: 'left' }); });

  // ---------------- FILTER
  text('FILTER', 495, 183, 6.2, { weight: '500', font: 'italic 600 6.2px Georgia, serif' });
  text('CUTOFF', 471, 188.5, 3.6);
  text('RESONANCE', 517, 188.5, 3.6);
  [[471, 200], [517, 200], [471, 236], [517, 236]].forEach(([x, y]) => ticks(x, y, 9.2, 11));
  text('EG INT', 471, 224.5, 3.6);
  text('TYPE', 517, 224.5, 3.6);
  line([[445, 180], [466, 180]], WHITE, 0.6);
  line([[524, 180], [545, 180]], WHITE, 0.6);
  text('LPF', 506, 249, 3.2); text('HPF', 518, 249, 3.2); text('BPF', 530, 249, 3.2);
  text('BPF+', 514, 254, 3.2);

  // ---------------- lower panel outlines
  strokeRR(OL, 260, 111, 133, 3, WHITE, 0.7);
  text('ARPEGGIATOR', 70, 266.5, 5.2, { weight: '500', font: 'italic 600 5.2px Georgia, serif' });
  // slider scale lines
  for (let i = 0; i < 11; i++) {
    const y = 292 + i * 6.3;
    const long = i % 5 === 0;
    line([[103.5, y], [long ? 111 : 107.5, y]], WHITE, 0.45);
    line([[124.5, y], [long ? 117 : 121, y]], WHITE, 0.45);
  }
  // ribbon recess drawn dark (the pad is 3D but the recess edge helps)
  fillRR(40, 275, 40, 100, 2.5, 'rgba(60,0,10,0.35)');

  strokeRR(130, 260, 415, 50, 3, WHITE, 0.7);
  text('DRUM PART', 227, 266.5, 5.2, { weight: '500', font: 'italic 600 5.2px Georgia, serif' });
  text('KEYBOARD PART', 402, 266.5, 3.6, { weight: 'italic 600', font: 'Georgia, serif' });
  text('STRETCH PART', 473, 266.5, 3.6, { weight: 'italic 600', font: 'Georgia, serif' });
  line([[363, 260], [363, 310]], WHITE, 0.6);
  line([[441, 260], [441, 310]], WHITE, 0.6);
  line([[505, 260], [505, 310]], WHITE, 0.6);

  strokeRR(130, 314, 415, 79, 3, WHITE, 0.7);
  // step key labels (bottom)
  const stepLabels = [
    ['LAST', 'STEP'], ['NOTE', 'DATA'], ['COPY', 'PART'], ['PATTERN', 'COPY'], ['CLEAR', 'MOTION'], ['CLEAR', 'PART'],
    ['INSERT', 'PATTERN'], ['INSERT', 'PATTERN'], ['DELETE', 'PATTERN'], ['CLEAR', 'SONG'], ['NORMALIZE'], ['TRUNCATE'],
    ['SAMPLE', 'EDIT'], ['TIME', 'SLICE'], ['DELETE', 'SAMPLE'], ['MIDI', 'GLOBAL', 'CARD'],
  ];
  const stepX = (i) => 146.5 + i * 24.55;
  stepLabels.forEach((arr, i) => {
    arr.forEach((s, j) => text(s, stepX(i), 378 + j * 3.5 - (arr.length - 1) * 1.2, 3.3, { weight: '600' }));
  });
  // SmartMedia logo
  text('SmartMedia', 470, 397.5, 4.2, { weight: '700', font: 'italic 700 4.2px Arial, sans-serif' });
  ctx.save(); ctx.fillStyle = WHITE; ctx.fillRect(447, 395, 5, 5); ctx.fillStyle = '#b5112a'; ctx.fillRect(448.2, 396.2, 2.6, 2.6); ctx.restore();

  // pattern set LEDs labels 1..8
  for (let i = 0; i < 8; i++) text(String(i + 1), 296 + i * 13.2, 318.5, 3.4, { color: '#f2f2f0' });
  text('A', 285, 327, 3.2); text('B', 285, 334, 3.2);

  return toTexture(THREE, c);
}

// ---------------------------------------------------------------- LCD
function drawLCD(THREE, step = -1, bpmTenths = 1200, target = null) {
  const c = target || makeCanvas(512, 320);
  const ctx = c.getContext('2d');
  // Dark red-black display glass with a bright glowing red 7-segment readout
  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, '#1a0304'); g.addColorStop(1, '#0c0102');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 320);
  const on = '#ff2a1c';
  const ghost = 'rgba(255, 50, 30, 0.10)';
  // seven segments: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g middle
  const SEG = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
    'A': 'abcefg', 'B': 'fedcg', 'P': 'abefg', 'S': 'afgcd', 'E': 'afged', 'X': 'bcefg', '-': 'g', ' ': '',
  };
  const seg7 = (ch, x, y, w, h, t) => {
    const lit = SEG[ch] ?? '';
    const hh = h / 2;
    const horiz = (yy) => [[x + t * 0.6, yy], [x + t, yy - t / 2], [x + w - t, yy - t / 2], [x + w - t * 0.6, yy], [x + w - t, yy + t / 2], [x + t, yy + t / 2]];
    const vert = (xx, y0, y1) => [[xx, y0 + t * 0.6], [xx + t / 2, y0 + t], [xx + t / 2, y1 - t], [xx, y1 - t * 0.6], [xx - t / 2, y1 - t], [xx - t / 2, y0 + t]];
    const shapes = {
      a: horiz(y), d: horiz(y + h), g: horiz(y + hh),
      f: vert(x, y, y + hh), b: vert(x + w, y, y + hh),
      e: vert(x, y + hh, y + h), c: vert(x + w, y + hh, y + h),
    };
    for (const k of 'abcdefg') {
      ctx.beginPath();
      shapes[k].forEach(([px2, py2], i) => (i ? ctx.lineTo(px2, py2) : ctx.moveTo(px2, py2)));
      ctx.closePath();
      ctx.fillStyle = lit.includes(k) ? on : ghost;
      if (lit.includes(k)) { ctx.shadowColor = '#ff3a1e'; ctx.shadowBlur = 14; }
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  };
  const text7 = (str, x, y, w, h, t, gap) => {
    let cx = x;
    for (const ch of str) {
      seg7(ch, cx + w * 0.08, y, w * 0.84, h, t);
      cx += w + gap;
    }
    return cx;
  };
  ctx.save();
  ctx.transform(1, 0, -0.08, 1, 0, 0); // slight italic slant like real 7-segment digits
  text7('ESX-1', 30, 22, 62, 92, 11, 8);
  // pattern number
  text7('A.01', 30, 150, 58, 86, 10, 8);
  ctx.fillStyle = on;
  ctx.shadowColor = '#ff3a1e'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(30 + 62 + 8 + 52, 150 + 80, 6, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // BPM readout on the right
  const bpm = (bpmTenths / 10).toFixed(1);
  const bpmStr = bpm.padStart(5, ' ');
  text7(bpmStr, 292, 84, 36, 58, 7, 4);
  ctx.restore();
  // small labels
  ctx.font = '700 22px ' + FONT;
  ctx.fillStyle = on;
  ctx.fillText('PTN', 300, 44);
  ctx.fillStyle = 'rgba(255, 60, 40, 0.35)';
  ctx.fillText('SONG', 380, 44);
  ctx.fillStyle = on;
  ctx.fillText('TEMPO', 292, 74);
  ctx.font = '700 20px ' + FONT;
  ctx.fillText('BPM', 440, 160);
  // level meters
  for (let r = 0; r < 2; r++) for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i < 7 - r * 2 ? on : 'rgba(255,50,30,0.10)';
    ctx.fillRect(300 + i * 19, 228 + r * 18, 14, 12);
  }
  // bottom step indicators, current step bright
  for (let i = 0; i < 16; i++) {
    const active = [0, 4, 8, 10, 12].includes(i);
    ctx.fillStyle = i === step ? '#ffd2c0' : active ? on : 'rgba(255,50,30,0.12)';
    ctx.fillRect(22 + i * 17, 284, 12, 14);
  }
  return c;
}

// ---------------------------------------------------------------- small textures
function brushedSilver(THREE, vertical = false) {
  const c = makeCanvas(1024, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#d5d8db'); g.addColorStop(0.5, '#e4e6e8'); g.addColorStop(1, '#c5c9cd');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 256);
  let seed = 777;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1800; i++) {
    const y = rnd() * 256, x = rnd() * 1024, len = 40 + rnd() * 400;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(70,75,80,0.12)';
    ctx.lineWidth = 0.5 + rnd();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
  const t = toTexture(THREE, c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (vertical) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; }
  return t;
}

function sideLabelTexture(THREE) {
  // left cheek: "KORG ELECTRIBE SX" in a pale outlined print
  const c = makeCanvas(1024, 200);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 200);
  ctx.fillStyle = 'rgba(120,150,175,0.55)';
  ctx.font = '800 120px ' + FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('KORG   ELECTRIBE SX', 512, 104);
  ctx.strokeStyle = 'rgba(235,245,255,0.75)'; ctx.lineWidth = 2.5;
  ctx.strokeText('KORG   ELECTRIBE SX', 512, 104);
  const t = toTexture(THREE, c);
  return t;
}

function buttonTexture(THREE, label, opt = {}) {
  const w = opt.w || 128, h = opt.h || 160;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = opt.bg || '#e9e9e6';
  ctx.fillRect(0, 0, w, h);
  const lines = Array.isArray(label) ? label : [label];
  const size = opt.size || (lines.length > 1 ? 44 : 62);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((s, i) => {
    const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.02;
    if (opt.box) {
      ctx.fillStyle = '#151517';
      ctx.fillRect(w * 0.12, y - size * 0.62, w * 0.76, size * 1.24);
      ctx.fillStyle = '#f4f4f2';
    } else ctx.fillStyle = opt.color || '#1b1b1d';
    ctx.font = '700 ' + (opt.box ? size * 0.95 : size) + 'px ' + FONT;
    ctx.fillText(s, w / 2, y + size * 0.04);
  });
  if (opt.icon) opt.icon(ctx, w, h);
  return toTexture(THREE, c);
}

function perforationTexture(THREE) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8d949a'; ctx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) for (let q = 0; q < 16; q++) {
    const x = 16 + q * 32 + (r % 2) * 16, y = 16 + r * 32;
    ctx.fillStyle = '#2b2f33';
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(x - 2, y - 2, 3, 0, Math.PI * 2); ctx.fill();
  }
  return toTexture(THREE, c);
}

// ---------------------------------------------------------------- geometry helpers
function roundedRectShape(THREE, w, d, r) {
  const s = new THREE.Shape();
  const x0 = -w / 2, y0 = -d / 2, x1 = w / 2, y1 = d / 2;
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

// Top plate in plan coordinates (X, planY=-Z), extruded upward.
function topPlateGeometry(THREE, hole) {
  const r = 9 * MM;
  const shape = roundedRectShape(THREE, W, D, r);
  if (hole) {
    const p = new THREE.Path();
    p.absellipse(hole.x, hole.y, hole.rx, hole.ry, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  const th = 3.2 * MM;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: true, bevelThickness: 0.5 * MM, bevelSize: 0.5 * MM, bevelSegments: 2, curveSegments: 24 });
  // UVs in plan coords -> normalized 0..1 (u left->right, v front->back)
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / W + 0.5, pos.getY(i) / D + 0.5);
  }
  uv.needsUpdate = true;
  geo.rotateX(-Math.PI / 2);
  return { geo, th };
}

function knobMesh(THREE, r, h, mats) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.22, r * 1.3, h * 0.18, 32), mats.nut);
  base.position.y = h * 0.09;
  g.add(base);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h * 0.86, 40), mats.knob);
  body.position.y = h * 0.18 + h * 0.43;
  g.add(body);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.92, h * 0.06, 40), mats.knobTop);
  cap.position.y = h * 1.04 + h * 0.03 - h * 0.03;
  cap.position.y = h * 1.04;
  g.add(cap);
  const ptr = new THREE.Mesh(new THREE.BoxGeometry(r * 0.16, h * 0.02, r * 0.8), mats.pointer);
  ptr.position.set(0, h * 1.075, -r * 0.45);
  g.add(ptr);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(r * 0.16, h * 0.7, r * 0.06), mats.pointer);
  stripe.position.set(0, h * 0.62, -r * 0.965);
  g.add(stripe);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------- main
export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'korg-esx-1';

  const silverTex = brushedSilver(THREE);
  const mats = {
    silver: new THREE.MeshStandardMaterial({ map: silverTex, color: 0xdfe2e5, metalness: 0.35, roughness: 0.38 }),
    silverEdge: new THREE.MeshStandardMaterial({ color: 0xc9ced2, metalness: 0.45, roughness: 0.3 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb5122a, metalness: 0.55, roughness: 0.42 }),
    redEdge: new THREE.MeshStandardMaterial({ color: 0xa9102a, metalness: 0.5, roughness: 0.4 }),
    screw: new THREE.MeshStandardMaterial({ color: 0xd8dbde, metalness: 0.5, roughness: 0.28 }),
    screwDark: new THREE.MeshStandardMaterial({ color: 0x555a5e, metalness: 0.8, roughness: 0.4 }),
    knob: new THREE.MeshStandardMaterial({ color: 0xd5d7d9, metalness: 0.3, roughness: 0.36 }),
    knobTop: new THREE.MeshStandardMaterial({ color: 0xe3e5e6, metalness: 0.3, roughness: 0.3 }),
    nut: new THREE.MeshStandardMaterial({ color: 0xbfc3c6, metalness: 0.45, roughness: 0.3 }),
    pointer: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.5 }),
    rubberWhite: new THREE.MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.62 }),
    rubberGrey: new THREE.MeshStandardMaterial({ color: 0xd2d3d0, roughness: 0.6 }),
    blackBtn: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.45 }),
    foot: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x23262a, metalness: 0.4, roughness: 0.6 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.8 }),
  };

  const footH = 3 * MM;
  const bottomY = -H / 2 + footH;
  const plateBottom = 12.5 * MM; // top plate underside
  const topY = plateBottom + 3.2 * MM + 0.5 * MM; // top surface of red plate

  // feet
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(7 * MM, 7.5 * MM, footH, 24), mats.foot);
    f.position.set(sx * (W / 2 - 22 * MM), -H / 2 + footH / 2, sz * (D / 2 - 20 * MM));
    group.add(f);
  });

  // silver chassis (sides, front, back)
  const chassisH = plateBottom - bottomY + 0.6 * MM;
  const chassisShape = roundedRectShape(THREE, W - 1.2 * MM, D - 1.2 * MM, 8 * MM);
  {
    const hp = new THREE.Path();
    hp.absellipse(px(281), -pz(67), ps(55) * 1.0, psz(41) * 1.0, 0, Math.PI * 2, true);
    chassisShape.holes.push(hp);
  }
  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, { depth: chassisH, bevelEnabled: true, bevelThickness: 0.6 * MM, bevelSize: 0.4 * MM, bevelSegments: 2, curveSegments: 16 });
  chassisGeo.rotateX(-Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, mats.silver);
  chassis.position.y = bottomY;
  chassis.castShadow = true; chassis.receiveShadow = true;
  group.add(chassis);
  // bottom plate (dark)
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(W - 6 * MM, 1 * MM, D - 6 * MM), mats.dark);
  bottom.position.y = bottomY + 0.5 * MM;
  group.add(bottom);

  // side label on the left cheek
  const sideTex = sideLabelTexture(THREE);
  const sideLabel = new THREE.Mesh(new THREE.PlaneGeometry(150 * MM, 29 * MM), new THREE.MeshStandardMaterial({ map: sideTex, transparent: true, roughness: 0.5, metalness: 0.2, depthWrite: false }));
  sideLabel.rotation.y = -Math.PI / 2;
  sideLabel.position.set(-W / 2 - 0.05 * MM, bottomY + chassisH * 0.5, 10 * MM);
  group.add(sideLabel);

  // red top plate with oval valve window hole
  const oval = { x: px(281), y: -pz(67), rx: ps(55), ry: psz(41) };
  const { geo: plateGeo } = topPlateGeometry(THREE, oval);
  const faceTex = canUseDOM() ? drawFaceplate(THREE) : null;
  const plateTopMat = new THREE.MeshStandardMaterial({ map: faceTex, color: faceTex ? 0xffffff : 0xc2142c, metalness: 0.3, roughness: 0.4 });
  const plate = new THREE.Mesh(plateGeo, [plateTopMat, mats.redEdge]);
  plate.position.y = plateBottom;
  plate.castShadow = true; plate.receiveShadow = true;
  group.add(plate);

  // screws (top)
  const screwPositions = [[13, 13], [547, 13], [13, 391], [547, 391], [203, 56], [360, 56], [14, 160], [546, 160], [281, 206], [281, 393], [203, 20]];
  screwPositions.forEach(([x, y]) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * MM, 2.6 * MM, 0.7 * MM, 20), mats.screw);
    s.position.set(px(x), topY + 0.3 * MM, pz(y));
    group.add(s);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(4.2 * MM, 0.25 * MM, 0.7 * MM), mats.screwDark);
    slot.position.set(px(x), topY + 0.68 * MM, pz(y));
    slot.rotation.y = ((x * 7 + y * 3) % 10) / 10 * Math.PI;
    group.add(slot);
    const slot2 = slot.clone();
    slot2.rotation.y += Math.PI / 2;
    group.add(slot2);
  });

  // ---------------- valve window (twin 12AX7 Valve Force tubes under one oval window)
  const wellFloorY = bottomY + 3 * MM;
  const perfTex = canUseDOM() ? perforationTexture(THREE) : null;
  // perforated metal shield standing behind the tubes
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(oval.rx * 1.9, (topY - wellFloorY) * 0.98), new THREE.MeshStandardMaterial({ map: perfTex, color: 0xc3c9ce, metalness: 0.55, roughness: 0.42 }));
  shield.position.set(oval.x, (topY + wellFloorY) / 2, -oval.y - oval.ry * 0.62);
  group.add(shield);
  const wellFloor = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color: 0x3a2c22, metalness: 0.3, roughness: 0.6 }));
  wellFloor.rotation.x = -Math.PI / 2;
  wellFloor.scale.set(oval.rx * 1.02, oval.ry * 1.02, 1);
  wellFloor.position.set(oval.x, wellFloorY, -oval.y);
  group.add(wellFloor);
  // well wall (dark inner wall of the recess)
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, topY - wellFloorY, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: 0.5, roughness: 0.5, side: THREE.BackSide }));
  wall.scale.set(oval.rx * 1.02, 1, oval.ry * 1.02);
  wall.position.set(oval.x, (topY + wellFloorY) / 2, -oval.y);
  group.add(wall);
  // warm backlight glow rising from under the tubes (amber)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), glowMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.scale.set(oval.rx * 0.9, oval.ry * 0.85, 1);
  glowDisc.position.set(oval.x, wellFloorY + 0.15 * MM, -oval.y);
  group.add(glowDisc);
  const glowBackMat = new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const glowBack = new THREE.Mesh(new THREE.PlaneGeometry(oval.rx * 1.7, (topY - wellFloorY) * 0.55), glowBackMat);
  glowBack.position.set(oval.x, wellFloorY + (topY - wellFloorY) * 0.3, -oval.y - oval.ry * 0.6);
  group.add(glowBack);

  const tubeGlowMats = [glowBackMat];
  const filaments = [];
  const tubeH = (topY - wellFloorY) - 4 * MM;
  [-1, 1].forEach((side) => {
    const tx = oval.x + side * ps(24);
    const tz = -oval.y + psz(1);
    const baseR = 8.2 * MM;
    // socket base (black phenolic)
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 1.02, baseR * 1.08, 5 * MM, 28), new THREE.MeshStandardMaterial({ color: 0x17140f, roughness: 0.55 }));
    socket.position.set(tx, wellFloorY + 2.5 * MM, tz);
    group.add(socket);
    // orange glow collar at the base of the tube (the Valve Force backlight)
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xffb050, emissive: 0xff7a10, emissiveIntensity: 2.0, roughness: 0.4 });
    tubeGlowMats.push(collarMat);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.98, baseR * 0.98, 2.2 * MM, 28), collarMat);
    collar.position.set(tx, wellFloorY + 6 * MM, tz);
    group.add(collar);
    // glass bulb: cylinder with rounded top
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe6eef2, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.24, clearcoat: 0.3, clearcoatRoughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    glassMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);\n      diffuseColor.a = clamp(diffuseColor.a + fres * 0.75, 0.0, 1.0);\n      outgoingLight += vec3(0.85, 0.92, 1.0) * fres * 0.38;\n      #include <opaque_fragment>');
    };
    const bulbBottom = wellFloorY + 6.5 * MM;
    const bulbH = tubeH - 6.5 * MM - baseR * 0.9;
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.92, baseR * 0.92, bulbH, 32, 1, true), glassMat);
    bulb.position.set(tx, bulbBottom + bulbH / 2, tz);
    bulb.renderOrder = 3;
    group.add(bulb);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.92, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
    dome.scale.y = 1.15;
    dome.position.set(tx, bulbBottom + bulbH, tz);
    dome.renderOrder = 3;
    group.add(dome);
    // glass highlight streak
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(baseR * 0.28, bulbH * 0.85), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
    streak.position.set(tx - baseR * 0.42, bulbBottom + bulbH * 0.5, tz + baseR * 0.8);
    streak.renderOrder = 4;
    group.add(streak);
    // mica spacers / internal structure
    const mica = new THREE.MeshStandardMaterial({ color: 0xc9b48c, roughness: 0.6, transparent: true, opacity: 0.7 });
    [0.08].forEach((f) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.62, baseR * 0.62, 0.5 * MM, 24), mica);
      m.position.set(tx, bulbBottom + bulbH * f, tz);
      group.add(m);
    });
    const plateM = new THREE.MeshStandardMaterial({ color: 0x8e9296, metalness: 0.7, roughness: 0.4 });
    [-1, 1].forEach((s2) => {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.5 * MM, bulbH * 0.62, baseR * 0.9), plateM);
      pl.position.set(tx + s2 * baseR * 0.5, bulbBottom + bulbH * 0.48, tz);
      group.add(pl);
    });
    // hot orange glow filling the lower half of the tube (Valve Force backlight)
    const innerGlowMat = new THREE.MeshBasicMaterial({ color: 0xffa43a, transparent: true, opacity: 0.85, depthWrite: false });
    innerGlowMat.isTubeInner = true;
    tubeGlowMats.push(innerGlowMat);
    const innerGlow = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.66, baseR * 0.76, bulbH * 0.78, 24), innerGlowMat);
    innerGlow.position.set(tx, bulbBottom + bulbH * 0.41, tz);
    group.add(innerGlow);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff1c0 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.28, baseR * 0.34, bulbH * 0.66, 16), coreMat);
    core.position.set(tx, bulbBottom + bulbH * 0.36, tz);
    group.add(core);
    // filaments (twin heaters) glowing orange
    const filMat = new THREE.MeshStandardMaterial({ color: 0xffc060, emissive: 0xff7a14, emissiveIntensity: 2.6, roughness: 0.4 });
    tubeGlowMats.push(filMat);
    [-1, 1].forEach((s2) => {
      const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * MM, 0.5 * MM, bulbH * 0.55, 8), filMat);
      fil.position.set(tx + s2 * 1.3 * MM, bulbBottom + bulbH * 0.46, tz + baseR * 0.1);
      group.add(fil);
      filaments.push(fil);
    });
    // warm halo inside the glass
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xff8a1e, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    tubeGlowMats.push(haloMat);
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 0.8, baseR * 0.8, bulbH * 0.7, 20, 1, true), haloMat);
    halo.position.set(tx, bulbBottom + bulbH * 0.42, tz);
    group.add(halo);
    const getterCap = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3b3f45, metalness: 0.85, roughness: 0.25 }));
    getterCap.scale.y = 0.45;
    getterCap.position.set(tx, bulbBottom + bulbH * 0.86, tz);
    group.add(getterCap);
    // getter flash on the glass near the top
    const getter = new THREE.Mesh(new THREE.TorusGeometry(baseR * 0.55, 0.3 * MM, 8, 28), new THREE.MeshStandardMaterial({ color: 0x4a4d52, metalness: 0.6, roughness: 0.35 }));
    getter.rotation.x = Math.PI / 2;
    getter.position.set(tx, bulbBottom + bulbH * 0.9, tz);
    group.add(getter);
  });
  const tubeLight = new THREE.PointLight(0xff8a2a, 0.0, 60 * MM, 1.6);
  tubeLight.position.set(oval.x, wellFloorY + 10 * MM, -oval.y + 6 * MM);
  group.add(tubeLight);

  // dark protective rim around the oval window, with a thin chrome inner lip
  const rimShape = new THREE.Shape();
  rimShape.absellipse(0, 0, oval.rx + 2.6 * MM, oval.ry + 2.6 * MM, 0, Math.PI * 2, false);
  const rimHole = new THREE.Path();
  rimHole.absellipse(0, 0, oval.rx - 0.2 * MM, oval.ry - 0.2 * MM, 0, Math.PI * 2, true);
  rimShape.holes.push(rimHole);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.8 * MM, bevelEnabled: true, bevelThickness: 0.3 * MM, bevelSize: 0.3 * MM, bevelSegments: 2, curveSegments: 48 });
  rimGeo.rotateX(-Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: 0x2a2c2f, metalness: 0.6, roughness: 0.35 }));
  rim.position.set(oval.x, topY, -oval.y);
  group.add(rim);
  // glass cover over the window (very subtle)
  const cover = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshPhysicalMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.07, roughness: 0.03, metalness: 0, clearcoat: 1, depthWrite: false }));
  cover.rotation.x = -Math.PI / 2;
  cover.scale.set(oval.rx, oval.ry, 1);
  cover.position.set(oval.x, topY + 0.15 * MM, -oval.y);
  group.add(cover);

  // ---------------- knobs
  const knobList = [
    [42, 80, 6.6], [88, 80, 6.6], [148, 80, 6.6],
    [318, 132, 10.5], [291, 180, 6.3], [343, 180, 6.3],
    [379, 73, 6.6], [425, 73, 6.6], [379, 119, 6.6], [425, 119, 6.6], [379, 163, 6.6],
    [471, 73, 6.6], [517, 73, 6.6],
    [471, 200, 6.6], [517, 200, 6.6], [471, 236, 6.6], [517, 236, 6.6],
  ];
  knobList.forEach(([x, y, rpx], i) => {
    const r = ps(rpx) * 0.98;
    const h = (rpx > 8 ? 15 : 13.5) * MM;
    const k = knobMesh(THREE, r, h, mats);
    k.position.set(px(x), topY, pz(y));
    k.rotation.y = (((i * 47) % 100) / 100 - 0.5) * 3.6;
    group.add(k);
  });

  // data dial (silver, knurled)
  {
    const r = ps(15.5);
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r, 8 * MM, 64), new THREE.MeshStandardMaterial({ color: 0xdfe1e3, metalness: 0.4, roughness: 0.28 }));
    body.position.y = 4 * MM;
    g.add(body);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.5 * MM, 7 * MM, 0.6 * MM), mats.silverEdge);
      ridge.position.set(Math.cos(a) * r * 0.985, 4 * MM, Math.sin(a) * r * 0.985);
      ridge.rotation.y = -a;
      g.add(ridge);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.9, 1 * MM, 64), new THREE.MeshStandardMaterial({ color: 0xeaebec, metalness: 0.35, roughness: 0.3 }));
    top.position.y = 8.4 * MM;
    g.add(top);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.35 * MM, 0.2 * MM, r * 0.14), mats.pointer);
      t.position.set(Math.cos(a) * r * 0.74, 8.95 * MM, Math.sin(a) * r * 0.74);
      t.rotation.y = -a + Math.PI / 2;
      g.add(t);
    }
    g.position.set(px(216), topY, pz(134));
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    group.add(g);
  }

  // ---------------- display panel LCD
  const lcdCanvas = canUseDOM() ? drawLCD(THREE) : null;
  const lcdTex = lcdCanvas ? toTexture(THREE, lcdCanvas) : null;
  const lcdMat = new THREE.MeshStandardMaterial({ map: lcdTex, emissive: 0xffffff, emissiveMap: lcdTex, emissiveIntensity: 1.6, color: 0xffffff, roughness: 0.25, toneMapped: false });
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(ps(66), psz(41)), lcdMat);
  lcd.rotation.x = -Math.PI / 2;
  lcd.position.set(px(80), topY + 0.12 * MM, pz(134.5));
  group.add(lcd);
  // small grey mode keys right of LCD
  const greyKey = (x, y, w, h, label) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ps(w), 1.6 * MM, psz(h)), mats.rubberGrey);
    m.position.set(px(x), topY + 0.8 * MM, pz(y));
    group.add(m);
    if (label && canUseDOM()) {
      const t = buttonTexture(THREE, label, { bg: '#d4d5d2', color: '#1d1d1f', size: 34, w: 256, h: 96 });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(ps(w) * 0.96, psz(h) * 0.94), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
      p.rotation.x = -Math.PI / 2;
      p.position.set(px(x), topY + 1.65 * MM, pz(y));
      group.add(p);
    }
  };
  greyKey(154, 121, 27, 8, 'TEMPO LOCK');
  greyKey(154, 131.5, 27, 8, 'AUTO BPM SCAN');
  greyKey(154, 153.5, 27, 8, 'WRITE');
  // BEAT led
  const beatLed = new THREE.Mesh(new THREE.SphereGeometry(1.3 * MM, 12, 8), new THREE.MeshStandardMaterial({ color: 0x44ff66, emissive: 0x22dd44, emissiveIntensity: 1.2 }));
  beatLed.scale.y = 0.4;
  beatLed.position.set(px(190), topY + 0.3 * MM, pz(114));
  group.add(beatLed);

  // ---------------- buttons
  const addButton = (x, y, wpx, hpx, label, opt = {}) => {
    const hgt = (opt.hgt || 2.6) * MM;
    const bw = ps(wpx), bd = psz(hpx);
    const shape = roundedRectShape(THREE, bw, bd, Math.min(bw, bd) * 0.16);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: hgt, bevelEnabled: true, bevelThickness: 0.35 * MM, bevelSize: 0.35 * MM, bevelSegments: 2, curveSegments: 6 });
    geo.rotateX(-Math.PI / 2);
    const mat = (opt.material || mats.rubberWhite).clone();
    if (opt.emissive !== undefined) { mat.emissive = new THREE.Color(opt.emissive); mat.emissiveIntensity = 0; }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px(x), topY, pz(y));
    mesh.castShadow = true;
    group.add(mesh);
    let topMat = null;
    if (label !== null && canUseDOM()) {
      const t = buttonTexture(THREE, label, opt.tex || {});
      topMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, transparent: false });
      if (opt.emissive !== undefined) { topMat.emissive = new THREE.Color(opt.emissive); topMat.emissiveMap = t; topMat.emissiveIntensity = 0; }
      const p = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.9, bd * 0.9), topMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(px(x), topY + hgt + 0.4 * MM, pz(y));
      group.add(p);
    }
    return { mesh, mat, topMat };
  };

  // cursor up/down (small grey)
  addButton(40, 178.5, 13, 8, null, { material: mats.rubberGrey, hgt: 2 });
  addButton(40, 190, 13, 8, null, { material: mats.rubberGrey, hgt: 2 });
  // mode buttons row under the columns
  [['PATTERN', 70], ['PART EDIT', 105], ['STEP EDIT', 140], ['SONG', 175], ['SAMPLE', 210], ['GLOBAL', 245]].forEach(([s, x]) => addButton(x, 204.5, 29, 8.5, s, { material: mats.rubberGrey, hgt: 2.2, tex: { size: 40, w: 256, h: 80 } }));

  // transport: silver strip
  {
    const stripShape = roundedRectShape(THREE, ps(276), psz(34), 3 * MM);
    const stripGeo = new THREE.ExtrudeGeometry(stripShape, { depth: 0.5 * MM, bevelEnabled: false, curveSegments: 6 });
    stripGeo.rotateX(-Math.PI / 2);
    const strip = new THREE.Mesh(stripGeo, new THREE.MeshStandardMaterial({ map: silverTex, color: 0xe8eae9, metalness: 0.3, roughness: 0.4 }));
    strip.position.set(px(153), topY, pz(238.5));
    group.add(strip);
  }
  const iconTex = (kind) => {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = kind === 'play' ? '#0f0f11' : '#101012';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#e8e8ea'; ctx.strokeStyle = '#e8e8ea';
    if (kind === 'erase') { ctx.beginPath(); ctx.moveTo(30, 64); ctx.lineTo(62, 36); ctx.lineTo(62, 92); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(98, 36); ctx.lineTo(98, 92); ctx.closePath(); ctx.fill(); ctx.fillRect(24, 36, 6, 56); }
    if (kind === 'rec') { ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(64, 64, 30, 0, Math.PI * 2); ctx.fill(); }
    if (kind === 'stop') { ctx.fillRect(38, 38, 52, 52); }
    if (kind === 'play') { ctx.fillStyle = '#39e06a'; ctx.beginPath(); ctx.moveTo(34, 32); ctx.lineTo(78, 64); ctx.lineTo(34, 96); ctx.closePath(); ctx.fill(); ctx.fillRect(86, 32, 9, 64); ctx.fillRect(100, 32, 9, 64); }
    return toTexture(THREE, c);
  };
  const transport = [['erase', 48, 26], ['rec', 80, 26], ['stop', 113, 26], ['play', 158, 44]];
  const transportMats = [];
  const partMats = [];
  transport.forEach(([kind, x, w]) => {
    const b = addButton(x, 238.5, w, 25, null, { material: mats.blackBtn, hgt: 3 });
    if (canUseDOM()) {
      const t = iconTex(kind);
      const tm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: kind === 'play' ? 1.2 : 0.45 });
      transportMats.push({ m: tm, kind });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(ps(w) * 0.86, psz(25) * 0.84), tm);
      p.rotation.x = -Math.PI / 2;
      p.position.set(px(x), topY + 3.45 * MM, pz(238.5));
      group.add(p);
    }
  });
  for (const [x, w, label, size] of [[210, 27, 'TAP', 50], [240, 20, ['PART', 'MUTE'], 32], [265, 20, 'SOLO', 34]]) {
    const b = addButton(x, 238.5, w, 25, label, { hgt: 3, emissive: 0xffb060, tex: { size } });
    partMats.push(b);
  }

  // FX / part edit buttons
  const smallBtn = (x, y, label, w = 26) => addButton(x, y, w, 8.5, label, { material: mats.rubberGrey, hgt: 2.2, tex: { size: 40, w: 256, h: 80 } });
  smallBtn(310, 204.5, 'EDIT SELECT', 30);
  smallBtn(343, 204.5, 'MOTION SEQ', 30);
  smallBtn(310, 243, 'FX CHAIN', 30);
  smallBtn(343, 243, 'MOTION SEQ', 30);
  smallBtn(378, 204.5, 'AMP EG', 28);
  smallBtn(407, 214, 'ROLL', 28);
  smallBtn(407, 204.5, 'FX SELECT', 28);
  smallBtn(378, 243, 'REVERSE', 28);
  smallBtn(407, 243, 'MOTION SEQ', 28);
  smallBtn(478, 122, 'SMOOTH', 30);
  smallBtn(478, 132, 'TRIG HOLD', 30);
  smallBtn(471, 150, 'MOTION SEQ', 30);
  smallBtn(517, 122, 'TYPE', 28);
  smallBtn(517, 141, 'BPM SYNC', 30);
  smallBtn(540 - 17, 141, 'DEST', 26);
  smallBtn(517, 150, 'DEST', 26);

  // ---------------- arpeggiator ribbon + slider
  {
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(ps(34), 0.8 * MM, psz(92)), new THREE.MeshStandardMaterial({ color: 0xb9bcbe, metalness: 0.35, roughness: 0.55 }));
    ribbon.position.set(px(60), topY + 0.1 * MM, pz(325));
    group.add(ribbon);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ps(38), 0.5 * MM, psz(96)), new THREE.MeshStandardMaterial({ color: 0xd9dad8, metalness: 0.4, roughness: 0.45 }));
    frame.position.set(px(60), topY + 0.02 * MM, pz(325));
    group.add(frame);
    ribbon.position.y = topY + 0.3 * MM;
    // slider slot
    const slot = new THREE.Mesh(new THREE.BoxGeometry(ps(3.2), 0.6 * MM, psz(64)), mats.slot);
    slot.position.set(px(114), topY + 0.2 * MM, pz(323));
    group.add(slot);
    // slider cap (white, rectangular)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(ps(22), 9 * MM, psz(13)), new THREE.MeshStandardMaterial({ color: 0xe4e4e2, roughness: 0.45 }));
    cap.position.set(px(114), topY + 4.5 * MM, pz(318));
    cap.castShadow = true;
    group.add(cap);
    const capLine = new THREE.Mesh(new THREE.BoxGeometry(ps(22.2), 0.6 * MM, 0.5 * MM), mats.pointer);
    capLine.position.set(px(114), topY + 9.05 * MM, pz(318));
    group.add(capLine);
  }

  // ---------------- drum / keyboard / stretch part pads
  const drumParts = ['1/ST.', '2/-', '3/ST.', '4/-', '5', '6A', '6B', '7A', '7B'];
  drumParts.forEach((s, i) => addButton(147.5 + i * 24.4, 284, 19.5, 27, s, { hgt: 3, tex: { size: 52 } }));
  addButton(371, 284, 17, 27, 'ACCENT', { hgt: 3, tex: { size: 26, w: 128, h: 160 } });
  addButton(400, 284, 19.5, 27, '1', { hgt: 3 });
  addButton(424, 284, 19.5, 27, '2', { hgt: 3 });
  addButton(452, 284, 19.5, 27, '1/ST.', { hgt: 3, tex: { size: 44 } });
  addButton(476, 284, 19.5, 27, '2/-', { hgt: 3, tex: { size: 48 } });
  addButton(500, 284, 19.5, 27, 'SLICE', { hgt: 3, tex: { size: 34 } });
  addButton(528, 284, 17, 27, 'AUDIO IN', { hgt: 3, tex: { size: 26 } });

  // step row controls
  addButton(146, 327, 17, 14, 'SHIFT', { material: mats.rubberGrey, hgt: 2.2, tex: { size: 34, w: 160, h: 128 } });
  addButton(173, 327, 27, 10, 'PATTERN SET', { material: mats.rubberGrey, hgt: 2.2, tex: { size: 34, w: 256, h: 80 } });
  addButton(207, 327, 27, 10, 'KEYBOARD', { material: mats.rubberGrey, hgt: 2.2, tex: { size: 34, w: 256, h: 80 } });
  addButton(241, 327, 15, 11, null, { hgt: 2.2 });
  addButton(262, 327, 15, 11, null, { hgt: 2.2 });
  if (canUseDOM()) {
    [['prev', 241], ['next', 262]].forEach(([k, x]) => {
      const c = makeCanvas(128, 96); const ctx = c.getContext('2d');
      ctx.fillStyle = '#e9e9e6'; ctx.fillRect(0, 0, 128, 96);
      ctx.fillStyle = '#1b1b1d'; ctx.beginPath();
      if (k === 'prev') { ctx.moveTo(84, 22); ctx.lineTo(44, 48); ctx.lineTo(84, 74); } else { ctx.moveTo(44, 22); ctx.lineTo(84, 48); ctx.lineTo(44, 74); }
      ctx.closePath(); ctx.fill();
      const p = new THREE.Mesh(new THREE.PlaneGeometry(ps(13), psz(9)), new THREE.MeshStandardMaterial({ map: toTexture(THREE, c), roughness: 0.55 }));
      p.rotation.x = -Math.PI / 2;
      p.position.set(px(x), topY + 2.65 * MM, pz(327));
      group.add(p);
    });
  }
  // pattern set LEDs (red row + green row)
  const patternLeds = [];
  for (let i = 0; i < 8; i++) {
    [0, 1].forEach((row) => {
      const col = row === 0 ? 0xff2a2a : 0x33ee55;
      const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.15, roughness: 0.3 });
      const l = new THREE.Mesh(new THREE.SphereGeometry(1.25 * MM, 12, 8), m);
      l.scale.y = 0.45;
      l.position.set(px(296 + i * 13.2), topY + 0.3 * MM, pz(327 + row * 7));
      group.add(l);
      patternLeds.push({ m, i, row });
    });
  }

  // ---------------- 16 step keys
  const stepKeys = [];
  const blackBoxed = new Set([2, 5, 7, 10, 12, 14]);
  for (let i = 0; i < 16; i++) {
    const x = 146.5 + i * 24.55;
    const b = addButton(x, 352.5, 19.5, 25, String(i + 1), { hgt: 3.2, emissive: 0xff2020, tex: { box: blackBoxed.has(i + 1), size: 64, color: (i + 1) % 2 === 1 && i > 0 ? '#c0182a' : '#1b1b1d' } });
    b.mat.transparent = false;
    stepKeys.push(b);
  }

  // ---------------- animation state
  const pattern = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0]; // which steps are "on" (green when played)
  const redSteps = new Set([3, 11, 14]);

  let lcdStep = -1;
  let lcdBpm = -1;
  function animate(timeSec, isActive) {
    const t = timeSec || 0;
    // Warm amber-orange valve glow, always lit, breathing gently and a bit stronger while playing
    const breathe = 0.5 + 0.5 * Math.sin(t * 1.6);
    tubeGlowMats.forEach((m) => {
      if (m.emissiveIntensity !== undefined) m.emissiveIntensity = (isActive ? 2.6 : 2.1) + 1.1 * breathe;
      else m.opacity = m.isTubeInner ? 0.72 + 0.22 * breathe : 0.18 + 0.12 * breathe;
    });
    glowMat.opacity = 0.42 + 0.22 * breathe;
    tubeLight.intensity = (isActive ? 0.55 : 0.42) + 0.15 * breathe;

    // 16-step chase, 120 BPM -> 8 sixteenth notes per second, running whenever the room is shown
    const pos = t * 8;
    const cur = Math.floor(pos) % 16;
    const frac = pos - Math.floor(pos);
    stepKeys.forEach((k, i) => {
      const on = pattern[i] === 1;
      // programmed steps glow red or green, the rest glow soft amber, the playhead flashes bright
      let color = on ? (redSteps.has(i) ? 0xff2020 : 0x22ee55) : 0xffa030;
      let inten = on ? 0.75 : 0.28;
      if (i === cur) { inten = 2.4 * (1 - frac * 0.55); color = on ? color : 0xffc060; }
      const prev = (cur + 15) % 16;
      if (i === prev) inten = Math.max(inten, 0.9 * frac);
      k.mat.emissive.setHex(color);
      k.mat.emissiveIntensity = inten;
      if (k.topMat) { k.topMat.emissive.setHex(color); k.topMat.emissiveIntensity = inten * 1.4; }
    });
    patternLeds.forEach(({ m, i, row }) => {
      const lit = i === Math.floor(cur / 2) % 8 && row === (cur % 2);
      m.emissiveIntensity = lit ? 2.2 : 0.25;
    });
    // backlit transport and part buttons: play pulses on the beat, the others glow warmly
    const beatPulse = 0.5 + 0.5 * Math.cos(t * Math.PI * 4);
    transportMats.forEach(({ m, kind }) => {
      m.emissiveIntensity = kind === 'play' ? 1.1 + 0.9 * beatPulse : 0.55;
    });
    partMats.forEach((b, i) => {
      const glow = 0.45 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.3));
      b.mat.emissiveIntensity = glow;
      if (b.topMat) b.topMat.emissiveIntensity = glow * 1.3;
    });
    beatLed.material.emissiveIntensity = cur % 4 === 0 ? 2.4 * (1 - frac * 0.7) : 0.5;
    // bright red 7-segment display, refreshed when the step or tempo readout changes
    const bpmTenths = 1200 + Math.round(Math.sin(t * 0.35) * 2);
    if (lcdCanvas && (cur !== lcdStep || bpmTenths !== lcdBpm)) {
      lcdStep = cur;
      lcdBpm = bpmTenths;
      drawLCD(null, cur, bpmTenths, lcdCanvas);
      lcdTex.needsUpdate = true;
    }
    lcdMat.emissiveIntensity = 1.7 + 0.15 * breathe;
  }
  animate(0, false);

  // center vertically: feet bottom at -H/2, knobs top ~ topY + 15mm
  group.userData.meta = DEVICE_META;
  return { group, animate };
}

export default createDeviceModel;
