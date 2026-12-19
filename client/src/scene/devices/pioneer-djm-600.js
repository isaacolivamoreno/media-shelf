// Pioneer DJM-600 4-channel club DJ mixer
// Pure browser ES module, no imports. Pass the THREE namespace to createDeviceModel.
// Units: geometry is built in millimetres (real size 320 W x 372 D x 108 H), then scaled so the
// largest dimension is 1.8 units. +Z is the front (player side), +Y is up.

export const DEVICE_META = { id: 'pioneer-djm-600', title: 'Pioneer DJM-600', brand: 'Pioneer', category: 'audio_gear', setupGroup: 'DJ Setup', year: 1998, subFormat: '4-Channel Club DJ Mixer', notes: 'Classic silver 4-channel club mixer with built-in beat effects and BPM sampler.', dimensionsMm: { w: 320, d: 372, h: 107 }, accentColor: '#f59e0b' };

const W = 320, D = 372, H = 108;
const PXW = 1500, PXH = Math.round(1500 * D / W); // faceplate texture resolution
const INK = '#1d1d1f';
const GOLD = '#b8892a';

// Panel layout in millimetres. u = from left edge, v = from rear edge.
const CH_X = [70, 111, 152, 193];          // channel strip centres
const METER_DX = -14;                      // channel meter offset from strip centre
const KNOB_DX = 4;                         // channel knob offset from strip centre
const MASTER_X = 234;
const FX_X = 283;                          // beat effects column centre
const MIC_X = 22;

function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// ---------------------------------------------------------------- faceplate silkscreen
function drawFaceplate() {
  const c = makeCanvas(PXW, PXH);
  const g = c.getContext('2d');
  const sx = PXW / W, sy = PXH / D;
  const X = (u) => u * sx, Y = (v) => v * sy;

  // Brushed silver base with fine horizontal grain
  const base = g.createLinearGradient(0, 0, PXW, PXH);
  base.addColorStop(0, '#c9cbcd'); base.addColorStop(0.35, '#d6d8da'); base.addColorStop(0.6, '#cfd1d3'); base.addColorStop(1, '#c2c4c7');
  g.fillStyle = base; g.fillRect(0, 0, PXW, PXH);
  const rnd = mulberry(600);
  for (let i = 0; i < 5200; i++) {
    const y = rnd() * PXH, x = rnd() * PXW, len = 20 + rnd() * 260;
    const light = rnd() > 0.5;
    g.strokeStyle = light ? 'rgba(255,255,255,' + (0.05 + rnd() * 0.12).toFixed(3) + ')' : 'rgba(60,64,70,' + (0.03 + rnd() * 0.08).toFixed(3) + ')';
    g.lineWidth = 0.6 + rnd() * 0.9;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 0.6); g.stroke();
  }
  // soft sheen bands
  const sheen = g.createLinearGradient(0, 0, PXW, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0.10)'); sheen.addColorStop(0.55, 'rgba(255,255,255,0.02)'); sheen.addColorStop(1, 'rgba(0,0,0,0.05)');
  g.fillStyle = sheen; g.fillRect(0, 0, PXW, PXH);

  const font = (mm, bold) => (bold ? '700 ' : '500 ') + Math.round(mm * sy) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
  const text = (s, u, v, mm, opt = {}) => {
    g.save();
    g.font = opt.font || font(mm, opt.bold !== false);
    g.fillStyle = opt.color || INK;
    g.textAlign = opt.align || 'center';
    g.textBaseline = opt.base || 'middle';
    if (opt.spacing && 'letterSpacing' in g) g.letterSpacing = opt.spacing;
    if (opt.rotate) { g.translate(X(u), Y(v)); g.rotate(opt.rotate); g.fillText(s, 0, 0); }
    else g.fillText(s, X(u), Y(v));
    g.restore();
  };
  const line = (u1, v1, u2, v2, wmm = 0.45, color = INK) => {
    g.strokeStyle = color; g.lineWidth = Math.max(1, wmm * sx); g.lineCap = 'butt';
    g.beginPath(); g.moveTo(X(u1), Y(v1)); g.lineTo(X(u2), Y(v2)); g.stroke();
  };
  const rect = (u, v, w, h, wmm = 0.45, color = INK) => {
    g.strokeStyle = color; g.lineWidth = Math.max(1, wmm * sx);
    g.strokeRect(X(u), Y(v), w * sx, h * sy);
  };
  const fillRect = (u, v, w, h, color) => { g.fillStyle = color; g.fillRect(X(u), Y(v), w * sx, h * sy); };
  const rrect = (u, v, w, h, r, color) => {
    g.fillStyle = color; g.beginPath();
    const x = X(u), y = Y(v), ww = w * sx, hh = h * sy, rr = r * sx;
    g.moveTo(x + rr, y); g.arcTo(x + ww, y, x + ww, y + hh, rr); g.arcTo(x + ww, y + hh, x, y + hh, rr); g.arcTo(x, y + hh, x, y, rr); g.arcTo(x, y, x + ww, y, rr); g.closePath(); g.fill();
  };

  // tick scale helper: ticks along a vertical line, labels on given side
  const vticks = (u, v0, v1, labels, side, len = 1.6, mm = 2.0, majorEvery = 1) => {
    const n = labels.length;
    labels.forEach((lb, i) => {
      const v = v0 + (v1 - v0) * (i / (n - 1));
      const major = i % majorEvery === 0;
      const L = major ? len : len * 0.55;
      if (side === 'left') line(u - L, v, u, v, major ? 0.35 : 0.25);
      else line(u, v, u + L, v, major ? 0.35 : 0.25);
      if (lb !== '' && major) text(lb, side === 'left' ? u - L - 0.7 : u + L + 0.7, v, mm, { align: side === 'left' ? 'right' : 'left', bold: false });
    });
  };

  // ---------------- header branding
  g.save();
  g.translate(X(47), Y(13)); g.transform(1, 0, -0.18, 1, 0, 0);
  g.font = 'italic 800 ' + Math.round(7.2 * sy) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('Pioneer', 0, 0);
  g.restore();
  rrect(78, 10.6, 24, 4.6, 0.6, '#1a1a1a');
  text('PROFESSIONAL', 90, 12.9, 2.3, { color: '#e9e9ea', spacing: '0.5px' });
  text('DJ MIXER', 207, 13, 3.0, { align: 'right', bold: false, spacing: '1px' });
  text('DJM-600', 211, 13, 6.4, { align: 'left', spacing: '0.5px' });

  // ---------------- MIC column
  text('MIC', 34, 16, 2.6, { align: 'left' });
  // XLR flange ring drawn as dark circle outline (the jack itself is 3D)
  text('MIC LEVEL', MIC_X, 36.5, 2.5);
  knobScale(g, MIC_X, 47, 8.2, ['-∞', '', '', '', '', '', '0dB'], sx, sy, 1.9);
  text('HI', MIC_X, 64.5, 2.5);
  knobScale(g, MIC_X, 75, 8.2, ['-12dB', '', '', '', '', '', '+12dB'], sx, sy, 1.9);
  text('MID', MIC_X, 93, 2.5);
  knobScale(g, MIC_X, 103.5, 8.2, ['-12dB', '', '', '', '', '', '+12dB'], sx, sy, 1.9);
  text('LOW', MIC_X, 121.5, 2.5);
  knobScale(g, MIC_X, 132, 8.2, ['-12dB', '', '', '', '', '', '+12dB'], sx, sy, 1.9);
  // EQ bracket on the right of HI/MID/LOW
  line(37, 70, 39.5, 70, 0.35); line(39.5, 70, 39.5, 137, 0.35); line(37, 137, 39.5, 137, 0.35);
  text('EQ', 41.5, 103.5, 2.6, { rotate: -Math.PI / 2 });
  text('TALK OVER', MIC_X, 181, 2.4);
  line(8, 190, 44, 190, 0.4);
  text('HEADPHONES', MIC_X, 197, 2.7);
  text('MONO SPLIT', 13.5, 204.5, 1.9, { bold: false });
  text('STEREO', 33, 204.5, 1.9, { bold: false });
  text('MIXING', MIC_X, 216, 2.4);
  knobScale(g, MIC_X, 227.5, 8.0, ['CUE', '', '', '', '', '', 'MASTER'], sx, sy, 1.9);
  text('LEVEL', MIC_X, 245.5, 2.4);
  knobScale(g, MIC_X, 256.5, 8.0, ['-∞', '', '', '', '', '', '0dB'], sx, sy, 1.9);
  text('PHONES', MIC_X, 277, 2.5);
  // column divider
  line(47.5, 20, 47.5, 358, 0.5);

  // ---------------- channel strips
  const inputs = [
    ['CD1/LINE', 'LINE'],
    ['CD2/LINE', 'PHONO1'],
    ['LINE', 'PHONO2'],
    ['LINE', 'SUB MIC\nPHONO 3'],
  ];
  CH_X.forEach((cx, i) => {
    const kx = cx + KNOB_DX, mx = cx + METER_DX;
    const left = cx - 20.5, right = cx + 20.5;
    if (i > 0) line(cx - 20.5, 20, cx - 20.5, 190, 0.45);
    text('CH-' + (i + 1), cx, 24, 3.6, { bold: false });
    // input selector labels
    text(inputs[i][0], kx - 6.5, 36, 1.9, { align: 'right', bold: false });
    inputs[i][1].split('\n').forEach((s, k, arr) => text(s, kx + 6.5, 36 + (k - (arr.length - 1) / 2) * 2.4, 1.9, { align: 'left', bold: false }));
    // TRIM
    text('TRIM', kx, 49.5, 2.6);
    knobScale(g, kx, 61, 8.0, ['-∞', '', '', '', '', '', '+6dB'], sx, sy, 1.8, ['-15dB', '+6dB']);
    // EQ
    const eq = [['HI', 78, 89], ['MID', 106.5, 117.5], ['LOW', 135, 146]];
    eq.forEach(([nm, lv, kv]) => {
      text(nm, kx, lv, 2.6);
      knobScale(g, kx, kv, 8.0, ['-26dB', '', '', '', '', '', '+6dB'], sx, sy, 1.8);
    });
    line(cx + 16.5, 84, cx + 18.8, 84, 0.35); line(cx + 18.8, 84, cx + 18.8, 151, 0.35); line(cx + 16.5, 151, cx + 18.8, 151, 0.35);
    text('EQ', cx + 16.3, 117.5, 2.4);
    // channel level meter scale: 10 segments
    const mv0 = 57, mv1 = 150;
    fillRect(mx - 1.9, mv0 - 3, 3.8, mv1 - mv0 + 6, '#1b1c1e');
    const labs = ['+9', '+6', '+3', '0', '-3', '-6', '-9', '-15', '-18', '-24'];
    labs.forEach((lb, k) => {
      const v = mv0 + (mv1 - mv0) * ((k + 0.5) / 10);
      text(lb, mx + 2.8, v, 1.55, { align: 'left', bold: false });
    });
    void left; void right;
  });

  // ---------------- master column
  line(213.5, 20, 213.5, 190, 0.45);
  text('MASTER', MASTER_X, 24, 3.6, { bold: false });
  text('MONO', MASTER_X - 6.5, 36, 1.9, { align: 'right', bold: false });
  text('STEREO', MASTER_X + 6.5, 36, 1.9, { align: 'left', bold: false });
  text('MASTER LEVEL', MASTER_X, 49.5, 2.6);
  // dual 15-segment master meters
  const mmv0 = 60, mmv1 = 172;
  fillRect(MASTER_X - 9.2, mmv0 - 3, 5.0, mmv1 - mmv0 + 6, '#1b1c1e');
  fillRect(MASTER_X + 4.2, mmv0 - 3, 5.0, mmv1 - mmv0 + 6, '#1b1c1e');
  const ml = ['+14', '+12', '+9', '+7', '+5', '+4', '+3', '+2', '+1', '0', '-1', '-2', '-3', '-5', '-7', '-10', '-15', '-20', '-25'];
  ml.forEach((lb, k) => {
    const v = mmv0 + (mmv1 - mmv0) * (k / (ml.length - 1));
    const major = k % 1 === 0;
    line(MASTER_X - 3.6, v, MASTER_X - 2.4, v, 0.25);
    line(MASTER_X + 2.4, v, MASTER_X + 3.6, v, 0.25);
    if (major) text(lb, MASTER_X, v, 1.55, { bold: false });
  });
  text('L', MASTER_X - 6.7, 178, 2.4);
  text('R', MASTER_X + 6.7, 178, 2.4);
  line(255.5, 20, 255.5, 358, 0.5);

  // ---------------- beat effects / sampler column
  text('BEAT EFFECTS / BEAT', FX_X, 40.5, 2.9, { color: GOLD, spacing: '0.3px' });
  text('SAMPLER', 303, 46.5, 2.9, { align: 'right', color: GOLD, spacing: '0.3px' });
  rrect(262, 52, 42, 12, 1.0, '#3a3b3e');
  text('AUTO BPM COUNTER', 283, 62.2, 1.9, { color: '#d9b25a', bold: false });
  // displays are separate 3D meshes; draw dark wells behind them
  rrect(264.5, 64.5, 37, 13.5, 0.8, '#0b0b0c');
  text('MASTER', 272, 82.5, 1.7, { bold: false });
  text('MIC', 290.5, 82.5, 1.7, { bold: false });
  text('PARAMETER 1', FX_X, 90.5, 1.8, { bold: false });
  rrect(264.5, 93.5, 37, 13.5, 0.8, '#0b0b0c');
  // unit labels to right of parameter display
  ['BPM', 'mSEC', '%'].forEach((s, k) => text(s, 299.2, 96.5 + k * 3.6, 1.5, { align: 'left', bold: false }));
  ['1/1', '2/1', '1/2', '3/4', '4/4'].forEach((s, k) => text(s, 266.8 + k * 8.1, 111.5, 1.7, { bold: false }));
  text('BEAT', FX_X, 119.5, 1.8, { bold: false });

  // ---------------- cue row
  line(49.5, 190, 255.5, 190, 0.6);
  text('HEADPHONES CUE', 152, 187.2, 2.2, { bold: false, spacing: '0.5px' });
  const cueLabels = [[CH_X[0], 'CH-1'], [CH_X[1], 'CH-2'], [CH_X[2], 'CH-3'], [CH_X[3], 'CH-4'], [MASTER_X, 'MASTER'], [FX_X, 'EFFECTS/SAMPLER']];

  // ---------------- fader bay plate (slightly different tone) with screws
  fillRect(49.5, 215.5, 204, 59.5, 'rgba(255,255,255,0.05)');
  rect(49.5, 215.5, 204, 59.5, 0.6);
  text('AUTO BPM COUNTER SELECTOR', 131, 209.5, 2.0, { bold: false, spacing: '0.4px' });
  [[53, 219.5], [250, 219.5], [53, 271], [250, 271]].forEach(([u, v]) => screwMark(g, X(u), Y(v), 2.3 * sx));
  const faderXs = [CH_X[0], CH_X[1], CH_X[2], CH_X[3], MASTER_X];
  faderXs.forEach((fx, i) => {
    if (i > 0 && i < 4) line((faderXs[i - 1] + fx) / 2, 217, (faderXs[i - 1] + fx) / 2, 273, 0.35);
    const fv0 = 216, fv1 = 267;
    fillRect(fx - 1.3, fv0, 2.6, fv1 - fv0, '#151517');
    const nums = ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0'];
    for (let k = 0; k <= 20; k++) {
      const v = fv0 + (fv1 - fv0) * (k / 20);
      const major = k % 2 === 0;
      line(fx - (major ? 7.2 : 6.2), v, fx - 2.2, v, major ? 0.35 : 0.22);
      line(fx + 2.2, v, fx + (major ? 7.2 : 6.2), v, major ? 0.35 : 0.22);
      if (major) {
        text(nums[k / 2], fx - 8.2, v, 1.8, { align: 'right', bold: false });
        text(nums[k / 2], fx + 8.2, v, 1.8, { align: 'left', bold: false });
      }
    }
  });

  // ---------------- lower section
  // fader start
  rect(91, 278, 84, 12.5, 0.45);
  text('OFF', 99.5, 288.3, 1.8, { bold: false }); text('ON', 108.5, 288.3, 1.8, { bold: false });
  text('OFF', 123.5, 288.3, 1.8, { bold: false }); text('ON', 132.5, 288.3, 1.8, { bold: false });
  text('FADER START', 128, 295.5, 2.1, { bold: false });
  text('CH-1', 104, 275.6, 2.0, { bold: false }); text('CH-2', 128, 275.6, 2.0, { bold: false });
  text('SAMPLER', 158, 275.6, 2.0, { bold: false });
  text('OFF', 153.5, 288.3, 1.8, { bold: false }); text('ON', 162.5, 288.3, 1.8, { bold: false });
  // crossfader assign / curve
  text('CROSS FADER', 62, 297.5, 2.0, { bold: false });
  text('ASSIGN A', 62, 300.5, 2.0, { bold: false });
  knobScale(g, 62, 311, 8.2, [], sx, sy);
  text('THRU', 53.5, 303.5, 1.6, { bold: false }); text('1', 52.5, 311, 1.8, { bold: false }); text('2', 55.5, 318.5, 1.8, { bold: false });
  text('3', 68.5, 318.5, 1.8, { bold: false }); text('4', 71.5, 311, 1.8, { bold: false }); text('SAM-', 72.5, 303.5, 1.5, { bold: false }); text('PLER', 72.5, 305.5, 1.5, { bold: false });
  text('CROSS FADER CURVE', 122, 297.5, 2.0, { bold: false });
  // curve icons
  [[112, 'sharp'], [122, 'mid'], [132, 'smooth']].forEach(([u, kind]) => {
    g.strokeStyle = INK; g.lineWidth = 0.35 * sx; g.beginPath();
    if (kind === 'sharp') { g.moveTo(X(u - 3), Y(303.5)); g.lineTo(X(u - 0.6), Y(303.5)); g.lineTo(X(u + 0.6), Y(300.8)); g.lineTo(X(u + 3), Y(300.8)); }
    else if (kind === 'mid') { g.moveTo(X(u - 3), Y(303.5)); g.lineTo(X(u + 3), Y(300.8)); }
    else { g.moveTo(X(u - 3), Y(303.5)); g.quadraticCurveTo(X(u), Y(303.3), X(u + 3), Y(300.8)); }
    g.stroke();
  });
  text('CROSS FADER', 176, 297.5, 2.0, { bold: false });
  text('ASSIGN B', 176, 300.5, 2.0, { bold: false });
  knobScale(g, 176, 311, 8.2, [], sx, sy);
  text('THRU', 167.5, 303.5, 1.6, { bold: false }); text('1', 166.5, 311, 1.8, { bold: false }); text('2', 169.5, 318.5, 1.8, { bold: false });
  text('3', 182.5, 318.5, 1.8, { bold: false }); text('4', 185.5, 311, 1.8, { bold: false }); text('SAM-', 186.5, 303.5, 1.5, { bold: false }); text('PLER', 186.5, 305.5, 1.5, { bold: false });
  // master balance / booth
  text('MASTER BALANCE', MASTER_X, 287, 2.2, { bold: false });
  knobScale(g, MASTER_X, 298, 8.0, [], sx, sy);
  text('L', MASTER_X - 9.5, 298, 1.8, { bold: false }); text('R', MASTER_X + 9.5, 298, 1.8, { bold: false });
  text('BOOTH MONITOR', MASTER_X, 320.5, 2.2, { bold: false });
  knobScale(g, MASTER_X, 331.5, 8.0, ['-∞', '', '', '', '', '', '0dB'], sx, sy, 1.8);
  line(213.5, 278, 213.5, 358, 0.45);

  // crossfader plate
  rrect(62, 326, 118, 30, 1.2, 'rgba(90,92,96,0.10)');
  rect(62, 326, 118, 30, 0.5);
  fillRect(110, 339.2, 22, 3.0, '#141416');
  for (let k = -6; k <= 6; k++) {
    const u = 121 + k * 2.2;
    const tall = Math.abs(k) === 6 || k === 0;
    line(u, 341 - (tall ? 8 : 6), u, 341 + (tall ? 8 : 6), 0.4);
  }
  text('A', 103, 341, 3.2); text('B', 139, 341, 3.2);
  [[72, 341], [80, 341], [162, 341], [170, 341]].forEach(([u, v]) => { g.fillStyle = '#151517'; g.beginPath(); g.arc(X(u), Y(v), 2.4 * sx, 0, Math.PI * 2); g.fill(); });

  // ---------------- effects lower right
  const fxNames = ['REVERB', 'FLANGER', 'FILTER', 'TRANS', 'PAN', 'ECHO', 'DELAY', 'PITCH', 'SND/RTN'];
  fxNames.forEach((s, k) => {
    const a = Math.PI * (1.25 - k * (1.5 / 8)) ; // sweep from lower-left over top to lower-right
    void a;
  });
  knobDialLabels(g, 281, 228, 11.5, ['REVERB', 'FLANGER', 'FILTER', 'TRANS', 'PAN', 'ECHO', 'DELAY', 'PITCH', 'SND/RTN'], sx, sy, 1.55, 225);
  text('MASTER', 283.5, 250.5, 1.8, { align: 'left', bold: false });
  text('CH', 297, 256.5, 2.3, { align: 'left' });
  text('SELECT', 297, 259.8, 2.3, { align: 'left' });
  knobDialLabels(g, 281, 243.5, 9.5, ['CF.A', '', '', '', 'MIC', 'MASTER', '4', '3', '2', '1', 'CF.B'], sx, sy, 1.45, 250);
  text('PARAMETER 1', 292, 273, 1.9, { align: 'right', bold: false });
  text('TIME', 292, 276, 1.9, { align: 'right', bold: false });
  knobScale(g, 281, 283.5, 7.6, [], sx, sy);
  text('MIN', 272.5, 290.5, 1.6, { bold: false }); text('MAX', 289.5, 290.5, 1.6, { bold: false });
  text('PARAMETER 2', 296, 294.5, 1.9, { align: 'right', bold: false });
  text('LEVEL/', 296, 297.3, 1.9, { align: 'right', bold: false });
  text('DEPTH', 296, 300.1, 1.9, { align: 'right', bold: false });
  knobScale(g, 281, 307.5, 7.6, [], sx, sy);
  text('MIN', 272.5, 314.5, 1.6, { bold: false }); text('MAX', 289.5, 314.5, 1.6, { bold: false });
  text('ON/OFF', 283, 347.5, 2.2);
  text('TAP', 283, 350.8, 2.2);
  [[259.5, 212], [309, 212], [259.5, 352], [309, 352]].forEach(([u, v]) => screwMark(g, X(u), Y(v), 2.2 * sx));
  [[7, 352], [313, 20], [7, 20]].forEach(([u, v]) => screwMark(g, X(u), Y(v), 2.2 * sx));

  return { canvas: c, cueLabels };
}

function screwMark(g, x, y, r) {
  const grd = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grd.addColorStop(0, '#6a6c70'); grd.addColorStop(1, '#1d1e20');
  g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#0a0a0a'; g.lineWidth = r * 0.22;
  g.beginPath(); g.moveTo(x - r * 0.6, y + r * 0.35); g.lineTo(x + r * 0.6, y - r * 0.35); g.stroke();
}

// tick ring around a knob position; labels at the two ends (7 o'clock and 5 o'clock)
function knobScale(g, u, v, r, endLabels, sx, sy, mm = 1.8, endOverride) {
  const start = Math.PI * 0.72, end = Math.PI * 2.28; // canvas angles
  const n = 11;
  g.strokeStyle = INK;
  for (let i = 0; i < n; i++) {
    const a = start + (end - start) * (i / (n - 1));
    const major = i === 0 || i === n - 1 || i === (n - 1) / 2;
    const r0 = r, r1 = r + (major ? 1.7 : 1.0);
    g.lineWidth = (major ? 0.35 : 0.22) * sx;
    g.beginPath(); g.moveTo(u * sx + Math.cos(a) * r0 * sx, v * sy + Math.sin(a) * r0 * sy); g.lineTo(u * sx + Math.cos(a) * r1 * sx, v * sy + Math.sin(a) * r1 * sy); g.stroke();
  }
  const ends = endOverride || endLabels;
  if (ends && ends.length) {
    g.fillStyle = INK; g.font = '500 ' + Math.round(mm * sy) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textBaseline = 'middle';
    const rl = r + 3.2;
    if (ends[0]) { g.textAlign = 'right'; g.fillText(ends[0], (u + Math.cos(start) * rl) * sx + 1.0 * sx, (v + Math.sin(start) * rl) * sy + 0.6 * sy); }
    const last = ends[ends.length - 1];
    if (last) { g.textAlign = 'left'; g.fillText(last, (u + Math.cos(end) * rl) * sx - 1.0 * sx, (v + Math.sin(end) * rl) * sy + 0.6 * sy); }
  }
  if (endLabels && endLabels[1] === '' && endOverride) {
    // small dB hints under trim
    g.fillStyle = INK; g.font = '500 ' + Math.round(1.5 * sy) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.textAlign = 'right'; g.fillText(endOverride[0], (u - r - 1.5) * sx, (v + r + 3.2) * sy);
    g.textAlign = 'left';
  }
}

// labels arranged around a selector knob
function knobDialLabels(g, u, v, r, labels, sx, sy, mm, sweepDeg) {
  const n = labels.length;
  const a0 = Math.PI / 2 + (sweepDeg / 2) * Math.PI / 180;
  const a1 = Math.PI / 2 - (sweepDeg / 2) * Math.PI / 180;
  g.fillStyle = INK; g.font = '500 ' + Math.round(mm * sy) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  labels.forEach((s, i) => {
    const a = a0 + (a1 - a0) * (i / (n - 1));
    const x = (u + Math.cos(a) * r) * sx, y = (v + Math.sin(a) * r) * sy;
    // tick
    g.strokeStyle = INK; g.lineWidth = 0.22 * sx;
    g.beginPath(); g.moveTo((u + Math.cos(a) * (r - 3.4)) * sx, (v + Math.sin(a) * (r - 3.4)) * sy); g.lineTo((u + Math.cos(a) * (r - 2.4)) * sx, (v + Math.sin(a) * (r - 2.4)) * sy); g.stroke();
    if (!s) return;
    g.save(); g.translate(x, y);
    // orient text roughly tangentially for side labels, keep readable
    g.fillText(s, 0, 0);
    g.restore();
  });
}

// ---------------------------------------------------------------- LED meter texture (segments)
function drawMeterTexture(count, kind) {
  const w = 64, h = 64 * count;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = '#111214'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    const fromTop = i; // i=0 is top segment
    let col;
    if (kind === 'channel') col = fromTop < 2 ? '#ff2a1a' : fromTop < 4 ? '#ffc21a' : '#3dff3a';
    else col = fromTop < 3 ? '#ff2a1a' : fromTop < 6 ? '#ffc21a' : '#3dff3a';
    const y = i * 64 + 10;
    g.fillStyle = '#050505'; g.fillRect(8, y - 3, 48, 50);
    g.fillStyle = col; g.globalAlpha = 0.28; g.fillRect(12, y, 40, 44); g.globalAlpha = 1;
  }
  return c;
}

// ---------------------------------------------------------------- 7-seg display
const SEG = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcfgd', '-': 'g', ' ': '',
};
function drawSevenSeg(text, cols, color, ghost) {
  const cw = 70, ch = 120, pad = 14;
  const c = makeCanvas(cols * cw + pad * 2, ch + pad * 2);
  const g = c.getContext('2d');
  g.fillStyle = '#120404'; g.fillRect(0, 0, c.width, c.height);
  const segShape = (x, y, w, h, s, on) => {
    const t = 9;
    g.fillStyle = on ? color : ghost;
    g.beginPath();
    if (s === 'a') { g.moveTo(x + t * 0.6, y); g.lineTo(x + w - t * 0.6, y); g.lineTo(x + w - t * 1.3, y + t); g.lineTo(x + t * 1.3, y + t); }
    else if (s === 'd') { g.moveTo(x + t * 1.3, y + h - t); g.lineTo(x + w - t * 1.3, y + h - t); g.lineTo(x + w - t * 0.6, y + h); g.lineTo(x + t * 0.6, y + h); }
    else if (s === 'g') { g.moveTo(x + t * 0.9, y + h / 2 - t / 2); g.lineTo(x + t * 1.5, y + h / 2); g.lineTo(x + t * 0.9, y + h / 2 + t / 2); g.lineTo(x + w - t * 0.9, y + h / 2 + t / 2); g.lineTo(x + w - t * 1.5, y + h / 2); g.lineTo(x + w - t * 0.9, y + h / 2 - t / 2); }
    else {
      const left = s === 'f' || s === 'e';
      const top = s === 'f' || s === 'b';
      const xx = left ? x : x + w - t;
      const yy = top ? y : y + h / 2;
      const hh = h / 2;
      g.moveTo(xx, yy + t * 0.7); g.lineTo(xx + t / 2, yy + t * 0.1); g.lineTo(xx + t, yy + t * 0.7);
      g.lineTo(xx + t, yy + hh - t * 0.7); g.lineTo(xx + t / 2, yy + hh - t * 0.1); g.lineTo(xx, yy + hh - t * 0.7);
    }
    g.closePath(); g.fill();
  };
  // right align text into cols, '.' attaches to previous digit
  const chars = [];
  for (const chx of text) { if (chx === '.') { if (chars.length) chars[chars.length - 1].dot = true; } else chars.push({ c: chx, dot: false }); }
  while (chars.length < cols) chars.unshift({ c: ' ', dot: false });
  chars.forEach((item, i) => {
    const x = pad + i * cw + 10 + i * 3, y = pad, w = cw - 26, h = ch;
    const on = SEG[item.c] || '';
    ['a', 'b', 'c', 'd', 'e', 'f', 'g'].forEach((s) => segShape(x, y, w, h, s, on.includes(s)));
    g.fillStyle = item.dot ? color : ghost;
    g.beginPath(); g.arc(x + w + 9, y + h - 4, 5, 0, Math.PI * 2); g.fill();
  });
  if (color !== ghost) { g.shadowColor = color; }
  return c;
}

// ---------------------------------------------------------------- model
export function createDeviceModel(THREE) {
  const root = new THREE.Group();
  root.name = 'pioneer-djm-600';
  const model = new THREE.Group();
  root.add(model);

  const maxTex = 8;
  const canvasTex = (canvas, srgb = true) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxTex;
    return t;
  };

  // materials
  const face = drawFaceplate();
  const faceTex = canvasTex(face.canvas);
  const silver = new THREE.MeshStandardMaterial({ map: faceTex, metalness: 0.55, roughness: 0.38 });
  const silverPlain = new THREE.MeshStandardMaterial({ color: 0xc4c6c9, metalness: 0.6, roughness: 0.36 });
  const charcoal = new THREE.MeshStandardMaterial({ color: 0x232427, metalness: 0.35, roughness: 0.55 });
  const charcoalSide = new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: 0.3, roughness: 0.6 });
  const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x161618, metalness: 0.1, roughness: 0.42 });
  const blackGloss = new THREE.MeshStandardMaterial({ color: 0x0d0d0f, metalness: 0.2, roughness: 0.22 });
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, metalness: 0.15, roughness: 0.5 });
  const knobTop = new THREE.MeshStandardMaterial({ color: 0x202023, metalness: 0.15, roughness: 0.38 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95, metalness: 0.0 });
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.8 });
  const metalDark = new THREE.MeshStandardMaterial({ color: 0x3a3b3e, metalness: 0.8, roughness: 0.35 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xb8babd, metalness: 0.9, roughness: 0.25 });
  const whiteLine = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });

  const topY = H;          // top of faceplate
  const px = (u) => u - W / 2;
  const pz = (v) => v - D / 2;

  // ---- chassis: charcoal body with a slightly recessed silver top, dark side cheeks
  const bodyH = H - 4;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, bodyH, D), charcoal);
  body.position.set(0, 2 + bodyH / 2, 0);
  model.add(body);
  // side rails (left/right cheeks) slightly proud, darker
  [-1, 1].forEach((s) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, bodyH + 1.5, D + 0.6), charcoalSide);
    rail.position.set(s * (W / 2 - 1.0), 2 + (bodyH + 1.5) / 2 - 0.5, 0);
    model.add(rail);
  });
  // front beveled edge (angled lip) facing the player
  const bevel = new THREE.Mesh(new THREE.BoxGeometry(W - 2, 9, 2.2), charcoalSide);
  bevel.position.set(0, H - 6.2, D / 2 - 0.2);
  bevel.rotation.x = -0.0;
  model.add(bevel);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(W - 6.4, 3.0, 5.0), charcoal);
  lip.position.set(0, H - 1.6, D / 2 - 2.4);
  lip.rotation.x = 0.42;
  model.add(lip);

  // top faceplate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(W - 6.4, 2.0, D - 3.0), [charcoalSide, charcoalSide, silver, charcoal, charcoalSide, charcoalSide]);
  plate.position.set(0, topY - 1.0, -0.5);
  model.add(plate);
  const surfaceY = topY;

  // rubber feet
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 4, 28), rubber);
    foot.position.set(a * (W / 2 - 26), 0, b * (D / 2 - 26));
    model.add(foot);
  });

  // ---------- helpers for controls
  const add = (m) => { model.add(m); return m; };
  function knob(u, v, r, h, pointerColor = 0xf2f2f2, angle = 0, opts = {}) {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r, h, 40), knobMat);
    body.position.y = h / 2;
    grp.add(body);
    // fluted grip ridges
    const ridges = opts.ridges ?? 18;
    for (let i = 0; i < ridges; i++) {
      const a = (i / ridges) * Math.PI * 2;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.55, h * 0.8, 0.7), blackGloss);
      ridge.position.set(Math.cos(a) * r * 0.965, h * 0.45, Math.sin(a) * r * 0.965);
      ridge.rotation.y = -a;
      grp.add(ridge);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.9, 0.8, 40), knobTop);
    cap.position.y = h + 0.3;
    grp.add(cap);
    const ptrMat = new THREE.MeshStandardMaterial({ color: pointerColor, roughness: 0.4 });
    const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, r * 0.8), ptrMat);
    ptr.position.set(0, h + 0.8, -r * 0.42);
    grp.add(ptr);
    if (opts.sideLine) {
      // indicator continues down the front skirt so the setting reads from a low angle
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.9, h * 0.62, 0.3), ptrMat);
      side.position.set(0, h * 0.62, -r * 0.975);
      grp.add(side);
    }
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.18, 1.2, 40), blackPlastic);
    skirt.position.y = 0.6;
    grp.add(skirt);
    grp.rotation.y = angle;
    grp.position.set(px(u), surfaceY, pz(v));
    return add(grp);
  }
  function selectorKnob(u, v, r, h, angle) {
    const grp = knob(u, v, r, h, 0xf2f2f2, angle, { ridges: 22 });
    // pointer wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(r * 0.55, h * 0.7, r * 1.25), knobMat);
    wing.position.set(0, h * 0.45, -r * 0.55);
    grp.add(wing);
    return grp;
  }
  function slideSwitch(u, v, w, d, horiz = true) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(horiz ? w : d, 1.0, horiz ? d : w), blackGloss);
    base.position.set(px(u), surfaceY + 0.5, pz(v));
    add(base);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(horiz ? w * 0.42 : d * 0.8, 2.6, horiz ? d * 0.8 : w * 0.42), new THREE.MeshStandardMaterial({ color: 0x2a2a2d, roughness: 0.35 }));
    lever.position.set(px(u) + (horiz ? w * 0.18 : 0), surfaceY + 1.8, pz(v) + (horiz ? 0 : w * 0.18));
    add(lever);
  }
  function button(u, v, w, d, material) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), material || blackGloss);
    b.position.set(px(u), surfaceY + 1.1, pz(v));
    add(b);
    return b;
  }
  const statusLeds = [];
  function led(u, v, r, color, intensity = 1.6) {
    const m = new THREE.MeshStandardMaterial({ color: 0x1e1d1c, emissive: color, emissiveIntensity: 0, roughness: 0.32 });
    statusLeds.push({ mat: m, onColor: color, onIntensity: intensity });
    const l = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 1.2, 20), m);
    l.position.set(px(u), surfaceY + 0.6, pz(v));
    add(l);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.15, 0.35, 8, 24), metalDark);
    ring.rotation.x = Math.PI / 2; ring.position.set(px(u), surfaceY + 0.2, pz(v));
    add(ring);
    return m;
  }
  function jack(u, v, r) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.0, 32), blackGloss);
    ring.position.set(px(u), surfaceY + 0.5, pz(v)); add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 1.2, 24), slotMat);
    hole.position.set(px(u), surfaceY + 0.55, pz(v)); add(hole);
    const nut = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.6, 8, 32), metalDark);
    nut.rotation.x = Math.PI / 2; nut.position.set(px(u), surfaceY + 0.9, pz(v)); add(nut);
  }

  // ---------- MIC XLR combo jack on top-left
  {
    const u = 19, v = 18;
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 1.2, 40), blackGloss);
    flange.position.set(px(u), surfaceY + 0.6, pz(v)); add(flange);
    [0, 1, 2].forEach((k) => {
      const a = -Math.PI / 2 + k * (Math.PI * 2 / 3) + 0.5;
      const s = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.4, 12), metalDark);
      s.position.set(px(u) + Math.cos(a) * 10.6, surfaceY + 0.7, pz(v) + Math.sin(a) * 10.6); add(s);
    });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 2.2, 36), metalDark);
    barrel.position.set(px(u), surfaceY + 1.6, pz(v)); add(barrel);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 2.4, 36), blackGloss);
    inner.position.set(px(u), surfaceY + 1.7, pz(v)); add(inner);
    const insert = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 1.2, 28), new THREE.MeshStandardMaterial({ color: 0x2d4a6b, roughness: 0.5 }));
    insert.position.set(px(u), surfaceY + 2.4, pz(v)); add(insert);
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k - 1) * 0.9;
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.6, 10), chrome);
      pin.position.set(px(u) + Math.cos(a) * 2.1, surfaceY + 3.0, pz(v) + Math.sin(a) * 2.1); add(pin);
    }
    const trs = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.35, 8, 24), chrome);
    trs.rotation.x = Math.PI / 2; trs.position.set(px(u), surfaceY + 3.0, pz(v)); add(trs);
  }

  // ---------- mic column knobs
  knob(MIC_X, 47, 6.6, 9, 0xf2f2f2, 0.2);
  knob(MIC_X, 75, 6.6, 9, 0xf2f2f2, 0.0);
  knob(MIC_X, 103.5, 6.6, 9, 0xf2f2f2, 0.0);
  knob(MIC_X, 132, 6.6, 9, 0xf2f2f2, 0.0);
  led(MIC_X, 165, 1.8, 0xff2a1a, 1.8);
  button(MIC_X, 173.5, 13, 6.5);
  slideSwitch(MIC_X, 210, 13, 5.5, true);
  knob(MIC_X, 227.5, 6.4, 9, 0xf2f2f2, -0.3);
  knob(MIC_X, 256.5, 6.4, 9, 0xf2f2f2, 0.4);
  jack(MIC_X, 289, 5.2);

  // ---------- channel strips
  const channelMeters = [];
  const eqColors = [0xff6a1a, 0xffd21a, 0x35e0c8];
  const trimAngles = [0.1, -0.15, 0.25, 0.05];
  CH_X.forEach((cx, i) => {
    const kx = cx + KNOB_DX, mx = cx + METER_DX;
    slideSwitch(kx, 36, 11, 5, true);
    knob(kx, 61, 6.6, 9.5, 0xf2f2f2, trimAngles[i]);
    knob(kx, 89, 7.4, 10, eqColors[0], 0.0, { sideLine: true });
    knob(kx, 117.5, 7.4, 10, eqColors[1], 0.0, { sideLine: true });
    knob(kx, 146, 7.4, 10, eqColors[2], 0.0, { sideLine: true });
    channelMeters.push(makeMeter(mx, 57, 150, 3.0, 10, 'channel', i));
  });

  // ---------- master column
  slideSwitch(MASTER_X, 36, 12, 5, true);
  const masterMeters = [makeMeter(MASTER_X - 6.7, 60, 172, 3.6, 15, 'master', 4), makeMeter(MASTER_X + 6.7, 60, 172, 3.6, 15, 'master', 5)];

  // ---------- cue buttons row
  const cueAmber = [];
  const cueLit = { [CH_X[0]]: 'a', [CH_X[3]]: 'b' };
  [[CH_X[0], 'CH-1'], [CH_X[1], 'CH-2'], [CH_X[2], 'CH-3'], [CH_X[3], 'CH-4'], [MASTER_X, 'MASTER'], [FX_X, 'EFFECTS/SAMPLER']].forEach(([u, label], i) => {
    led(u, 196.5, 1.7, 0xffa21a, i === 1 || i === 4 ? 2.2 : 0.25);
    // translucent amber cue caps that glow from inside while their deck plays
    const cueMat = new THREE.MeshStandardMaterial({ color: 0x3a2a16, emissive: 0xff9a1f, emissiveIntensity: 0.18, roughness: 0.28, metalness: 0.05 });
    const cueBtn = button(u, 202.5, 14, 6.5, cueMat);
    const cueTop = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.3, 5.2), cueMat);
    cueTop.position.set(px(u), surfaceY + 2.3, pz(202.5));
    add(cueTop);
    cueAmber.push({ mat: cueMat, deck: cueLit[u] || null, phase: i * 1.3 });
    // label printed below button via small canvas decal
    const lc = makeCanvas(256, 48); const lg = lc.getContext('2d');
    lg.clearRect(0, 0, 256, 48); lg.fillStyle = INK; lg.font = '500 30px "Helvetica Neue", Helvetica, Arial, sans-serif'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText(label, 128, 26);
    const lt = canvasTex(lc);
    const wmm = label.length > 6 ? 30 : 14;
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(wmm, wmm * 48 / 256), new THREE.MeshBasicMaterial({ map: lt, transparent: true }));
    lm.rotation.x = -Math.PI / 2; lm.position.set(px(u), surfaceY + 0.06, pz(207.0));
    add(lm);
  });
  void cueAmber;

  // ---------- faders
  const faderPos = [0.85, 0.55, 0.8, 0.85, 0.68];
  const channelFaders = {};
  [CH_X[0], CH_X[1], CH_X[2], CH_X[3], MASTER_X].forEach((fx, i) => {
    const v0 = 216, v1 = 267;
    const grouped = i === 0 || i === 3;
    const pos = grouped ? 0.85 : faderPos[i];
    const v = v0 + (v1 - v0) * (1 - pos);
    const host = faderCap(fx, v, 15.5, 7.2, false, grouped ? (i === 0 ? 'fader-a' : 'fader-b') : '');
    if (grouped) {
      host.userData.topZ = pz(v0);
      host.userData.botZ = pz(v1);
      channelFaders[i === 0 ? 'a' : 'b'] = { group: host, top: pz(v0), bot: pz(v1) };
    }
  });
  const crossHomeX = px(121);
  const crossTravel = 42;
  const crossGroup = faderCap(121, 340.7, 7.5, 15.5, true, 'crossfader');
  crossGroup.userData.homeX = crossHomeX;
  crossGroup.userData.travel = crossTravel;

  function cueHit(u, role) {
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(20, 12, 18),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hit.position.set(px(u), surfaceY + 5, pz(202));
    hit.userData.role = role;
    add(hit);
  }
  cueHit(CH_X[0], 'deck-a');
  cueHit(CH_X[3], 'deck-b');

  function faderCap(u, v, w, d, cross, role) {
    const grouped = Boolean(role);
    const host = grouped ? new THREE.Group() : model;
    if (grouped) {
      host.position.set(px(u), 0, pz(v));
      host.userData.role = role;
      model.add(host);
    }
    const ox = grouped ? 0 : px(u);
    const oz = grouped ? 0 : pz(v);
    const place = (mesh, y, z) => {
      mesh.position.set(ox, y, z === undefined ? oz : z);
      host.add(mesh);
    };
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w, 6.5, d), blackGloss);
    place(cap, surfaceY + 3.2);
    const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 1.2, d * 0.9), new THREE.MeshStandardMaterial({ color: 0x1e1e21, roughness: 0.3 }));
    place(top, surfaceY + 6.8);
    const stripe = cross
      ? new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, d * 0.8), whiteLine)
      : new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.3, 0.9), whiteLine);
    place(stripe, surfaceY + 7.5);
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      const ridge = cross
        ? new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.25, 0.35), blackPlastic)
        : new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, d * 0.8), blackPlastic);
      ridge.position.set(ox + (cross ? 0 : k * 2.4), surfaceY + 7.45, oz + (cross ? k * 2.4 : 0));
      host.add(ridge);
    }
    if (grouped) {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(cross ? w + 16 : w + 10, 18, cross ? d + 12 : d + 20),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      hit.position.set(0, surfaceY + 6, 0);
      host.add(hit);
    }
    return host;
  }

  // ---------- lower switches and knobs
  slideSwitch(104, 283.5, 11, 5, true);
  slideSwitch(128, 283.5, 11, 5, true);
  slideSwitch(158, 283.5, 11, 5, true);
  button(122, 303.5 - 1.0, 12, 5); // crossfader curve switch
  knob(62, 311, 6.6, 9.5, 0xf2f2f2, -1.9);
  knob(176, 311, 6.6, 9.5, 0xf2f2f2, 1.9);
  knob(MASTER_X, 298, 6.6, 9.5, 0xf2f2f2, 0);
  knob(MASTER_X, 331.5, 6.6, 9.5, 0xf2f2f2, 0.3);

  // ---------- beat effects column
  // power switch
  {
    const pw = new THREE.Mesh(new THREE.BoxGeometry(21, 3.0, 21), blackGloss);
    pw.position.set(px(284), surfaceY + 1.5, pz(24)); add(pw);
    const pwc = makeCanvas(128, 128); const pg = pwc.getContext('2d');
    pg.fillStyle = '#0d0d0f'; pg.fillRect(0, 0, 128, 128);
    pg.fillStyle = '#d8d8da'; pg.font = '600 26px "Helvetica Neue", Helvetica, Arial, sans-serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle'; pg.fillText('POWER', 64, 66);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(19, 19), new THREE.MeshStandardMaterial({ map: canvasTex(pwc), roughness: 0.3 }));
    pm.rotation.x = -Math.PI / 2; pm.position.set(px(284), surfaceY + 3.05, pz(24)); add(pm);
    led(304, 24, 1.5, 0xff3a1a, 0.3);
  }
  // AUTO BPM counter LEDs
  [271, 279, 287, 295].forEach((u, k) => led(u, 56.5, 1.6, 0xffb21a, k === 0 ? 2.2 : 0.25));
  // BPM counter display "128"
  const disp1 = makeDisplay(283, 71.2, 34, 11.5, '128', 3);
  // master / mic small buttons + LEDs
  led(272, 82.5 - 0.0, 1.2, 0xff2a1a, 1.8);
  button(278.5, 82.5, 5, 3.2);
  led(290.5, 82.5, 1.2, 0xff2a1a, 0.3);
  button(296.5, 82.5, 5, 3.2);
  // parameter LEDs
  [266.8, 274.9, 283, 291.1, 299.2].forEach((u, k) => led(u, 88.3, 1.45, k === 4 ? 0xff3a1a : 0xffb21a, k === 1 ? 2.0 : 0.25));
  // parameter display "128.0"
  const disp2 = makeDisplay(283, 100.2, 34, 11.5, '128.0', 4);
  // beat buttons
  [266.8, 274.9, 283, 291.1, 299.2].forEach((u) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.0, 1.6, 18), new THREE.MeshStandardMaterial({ color: 0x8c1a14, roughness: 0.4 })); b.position.set(px(u), surfaceY + 0.8, pz(115.3)); add(b); });
  button(273.5, 123.5, 5.5, 3.6);
  button(292.5, 123.5, 5.5, 3.6);

  function makeDisplay(u, v, w, d, str, cols) {
    const well = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 1.0, d + 1.5), blackGloss);
    well.position.set(px(u), surfaceY + 0.5, pz(v)); add(well);
    const tex = canvasTex(drawSevenSeg(str, cols, '#ff3a1e', '#2a0a07'));
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.25, color: 0x0a0b0d });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    scr.rotation.x = -Math.PI / 2; scr.position.set(px(u), surfaceY + 1.05, pz(v)); add(scr);
    return mat;
  }

  // effect select + ch select + time + level/depth
  selectorKnob(281, 228, 8.2, 11, -0.9);
  selectorKnob(281, 243.5 + 7.5, 7.4, 10.5, 2.4);
  knob(281, 283.5, 6.4, 9.5, 0xf2f2f2, -0.6);
  knob(281, 307.5, 6.4, 9.5, 0xf2f2f2, 0.5);
  // glowing yellow ON/OFF TAP button
  const fxRing = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.6, 1.6, 40), metalDark);
  fxRing.position.set(px(283), surfaceY + 0.8, pz(331)); add(fxRing);
  const fxBtnMat = new THREE.MeshStandardMaterial({ color: 0xffc43a, emissive: 0xffb000, emissiveIntensity: 1.4, roughness: 0.35, transparent: true, opacity: 0.96 });
  const fxBtn = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.8, 3.2, 40), fxBtnMat);
  fxBtn.position.set(px(283), surfaceY + 2.6, pz(331)); add(fxBtn);

  // ---------- LED meter factory
  function makeMeter(u, v0, v1, w, count, kind, seed) {
    const tex = canvasTex(drawMeterTexture(count, kind));
    const len = v1 - v0;
    const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.8, len + 1.2), blackGloss);
    backing.position.set(px(u), surfaceY + 0.4, pz((v0 + v1) / 2)); add(backing);
    const segs = [];
    for (let i = 0; i < count; i++) {
      const fromTop = i;
      let col;
      if (kind === 'channel') col = fromTop < 2 ? 0xff2a1a : fromTop < 4 ? 0xffc21a : 0x3dff3a;
      else col = fromTop < 5 ? 0xff8a1a : 0x3dff3a;
      const segLen = len / count;
      const m = new THREE.MeshStandardMaterial({ color: 0x1c1e1d, emissive: col, emissiveIntensity: 0, roughness: 0.35 });
      m.userData.litColor = col;
      const s = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.5, segLen * 0.62), m);
      const v = v0 + segLen * (i + 0.5);
      s.position.set(px(u), surfaceY + 0.95, pz(v));
      add(s);
      segs.push(m);
    }
    void tex;
    return { segs, count, seed, kind, shown: 0, peak: 0, peakHold: 0 };
  }

  // ---------- rear connector panel (recessed, on -Z face)
  {
    const rearZ = -D / 2;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(W - 8, 50, 1.2), new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0.3, roughness: 0.6 }));
    panel.position.set(0, 40, rearZ - 0.2); model.add(panel);
    const rcaWhite = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.4 });
    const rcaRed = new THREE.MeshStandardMaterial({ color: 0xc8201a, roughness: 0.4 });
    const rca = (x, y, mat) => {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 2.0, 24), mat);
      r.rotation.x = Math.PI / 2; r.position.set(x, y, rearZ - 1.2); model.add(r);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.2, 16), slotMat);
      h.rotation.x = Math.PI / 2; h.position.set(x, y, rearZ - 1.3); model.add(h);
    };
    const xs = [-118, -96, -70, -48, -22, 0, 26, 48, 74, 96];
    xs.forEach((x) => { rca(x, 50, rcaWhite); rca(x, 34, rcaRed); });
    // XLR master outs
    [-128, -100].forEach((x) => {
      const xl = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 2.4, 32), metalDark);
      xl.rotation.x = Math.PI / 2; xl.position.set(x, 15, rearZ - 1.2); model.add(xl);
      const xi = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 2.6, 28), blackGloss);
      xi.rotation.x = Math.PI / 2; xi.position.set(x, 15, rearZ - 1.3); model.add(xi);
    });
    // IEC power inlet
    const iec = new THREE.Mesh(new THREE.BoxGeometry(26, 20, 2.4), blackGloss);
    iec.position.set(-146 + 0, 15, rearZ - 1.0); model.add(iec);
    // send/return 1/4in jacks
    [62, 80, 98, 116].forEach((x) => {
      const j = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 2.2, 24), chrome);
      j.rotation.x = Math.PI / 2; j.position.set(x, 15, rearZ - 1.1); model.add(j);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 2.4, 20), slotMat);
      h.rotation.x = Math.PI / 2; h.position.set(x, 15, rearZ - 1.2); model.add(h);
    });
    rca(8, 15, rcaRed); rca(24, 15, rcaWhite);
    // ground terminal
    const gnd = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 3, 16), chrome);
    gnd.rotation.x = Math.PI / 2; gnd.position.set(40, 36, rearZ - 1.4); model.add(gnd);
    // printed rear labels
    const rc = makeCanvas(1024, 180); const rg = rc.getContext('2d');
    rg.fillStyle = '#141416'; rg.fillRect(0, 0, 1024, 180);
    rg.fillStyle = '#d6d6d8'; rg.font = '600 20px "Helvetica Neue", Helvetica, Arial, sans-serif'; rg.textAlign = 'center';
    const labelsTop = ['MASTER OUT 1', 'BOOTH MONITOR', 'CH-4', 'CH-3', 'CH-2', 'CH-1'];
    labelsTop.forEach((s, k) => rg.fillText(s, 90 + k * 160, 26));
    rg.font = '500 16px "Helvetica Neue", Helvetica, Arial, sans-serif';
    rg.fillText('MASTER OUT 2', 150, 120); rg.fillText('REC OUT', 470, 120); rg.fillText('SEND / RETURN', 800, 120);
    const rl = new THREE.Mesh(new THREE.PlaneGeometry(W - 10, (W - 10) * 180 / 1024 * 0.62), new THREE.MeshStandardMaterial({ map: canvasTex(rc), roughness: 0.6 }));
    void rl;
  }

  // ---------- centre, scale, slight presentation tilt
  model.position.y = -H / 2;
  const s = 1.8 / D;
  root.scale.setScalar(s);
  root.rotation.x = -0.06; // gentle tilt so the faceplate reads from a front 3/4 view

  // ---------- animation
  const meters = [...channelMeters, ...masterMeters];
  function level(t, seed) {
    const beat = 128 / 60;
    const pulse = Math.pow(Math.max(0, Math.cos(t * beat * Math.PI)), 3);
    const a = 0.5 + 0.5 * Math.sin(t * (2.1 + seed * 0.37) + seed * 1.7);
    const b = 0.5 + 0.5 * Math.sin(t * (5.3 + seed * 0.21) + seed);
    return Math.min(1, 0.25 + 0.45 * pulse + 0.2 * a + 0.15 * b * pulse);
  }
  let meterLast = null;
  function paintMeters(levels, t, isActive) {
    const dt = meterLast === null ? 1 / 60 : Math.min(Math.max(t - meterLast, 0), 0.1);
    meterLast = t;
    meters.forEach((m, idx) => {
      let lv;
      if (levels) {
        if (idx === 0) lv = levels.a;
        else if (idx === 3) lv = levels.b;
        else if (idx >= 4) lv = levels.master;
        else lv = (levels.a + levels.b) * 0.45;
      } else {
        lv = isActive ? level(t, m.seed) : 0.18 + 0.05 * Math.sin(t * 0.8 + m.seed);
      }
      lv = Math.max(0, Math.min(1.05, lv || 0));
      // lively ballistics: fast attack, slower release
      const k = lv > m.shown ? 1 - Math.exp(-dt * 28) : 1 - Math.exp(-dt * 7);
      m.shown += (lv - m.shown) * k;
      // peak hold dot that hangs briefly, then falls
      if (m.shown >= m.peak) {
        m.peak = m.shown;
        m.peakHold = 0.7;
      } else {
        m.peakHold -= dt;
        if (m.peakHold <= 0) m.peak = Math.max(m.shown, m.peak - dt * 0.45);
      }
      const lit = m.shown * m.count;
      const peakIdx = Math.min(m.count - 1, Math.floor(m.peak * m.count));
      const activeMeter = Boolean(levels || isActive);
      m.segs.forEach((mat, i) => {
        if (!activeMeter) {
          mat.emissiveIntensity = 0;
          mat.color.setHex(0x1c1e1d);
          return;
        }
        const idxFromBottom = m.count - 1 - i;
        const on = idxFromBottom < lit;
        const partial = !on && idxFromBottom < lit + 1 ? lit - idxFromBottom : 0;
        let e = on ? 2.2 : partial * 1.4;
        if (m.peak > 0.08 && idxFromBottom === peakIdx) e = Math.max(e, 2.8);
        mat.emissiveIntensity = e;
        mat.color.setHex(e > 0.05 ? mat.userData.litColor : 0x1c1e1d);
      });
    });
  }
  function animate(timeSec, isActive, levels) {
    const t = timeSec || 0;
    const live = Boolean(levels && (levels.a > 0.02 || levels.b > 0.02 || levels.master > 0.02));
    const playing = Boolean(isActive || live);
    paintMeters(live ? levels : null, t, isActive);
    for (let i = 0; i < statusLeds.length; i++) {
      const s = statusLeds[i];
      if (playing) {
        s.mat.color.setHex(s.onColor);
        s.mat.emissiveIntensity = s.onIntensity;
      } else {
        s.mat.color.setHex(0x1e1d1c);
        s.mat.emissiveIntensity = 0;
      }
    }
    if (playing) {
      const p = 0.5 + 0.5 * Math.sin(t * (128 / 60) * Math.PI * 2);
      fxBtnMat.color.setHex(0xffc43a);
      fxBtnMat.emissiveIntensity = 0.9 + 1.8 * p;
      disp1.color.setHex(0x222222);
      disp2.color.setHex(0x222222);
      disp1.emissiveIntensity = 1.2;
      disp2.emissiveIntensity = 1.2;
    } else {
      fxBtnMat.color.setHex(0x3a3226);
      fxBtnMat.emissiveIntensity = 0;
      disp1.color.setHex(0x0a0b0d);
      disp2.color.setHex(0x0a0b0d);
      disp1.emissiveIntensity = 0;
    }
    // backlit cue buttons: deck cue caps glow while that deck plays, completely dark when idle
    cueAmber.forEach((c) => {
      let on = false;
      if (playing) {
        if (c.deck === 'a') on = levels ? levels.a > 0.02 : Boolean(isActive);
        else if (c.deck === 'b') on = levels ? levels.b > 0.02 : Boolean(isActive);
      }
      const glow = on ? 1.1 + 0.35 * Math.sin(t * 2.2 + c.phase) : 0;
      if (!playing) {
        c.mat.emissiveIntensity = 0;
      } else {
        c.mat.emissiveIntensity += (glow - c.mat.emissiveIntensity) * 0.2;
      }
    });
  }
  function setCrossfader(value) {
    const t = Math.min(1, Math.max(0, value));
    crossGroup.position.x = crossHomeX + (t - 0.5) * 2 * crossTravel;
  }
  function setTrim(deck, value) {
    const fader = channelFaders[deck];
    if (!fader) return;
    const t = Math.min(1, Math.max(0, value));
    fader.group.position.z = fader.bot + (fader.top - fader.bot) * t;
  }
  animate(0, false);
  setCrossfader(0.5);

  return { group: root, animate, setCrossfader, setTrim };
}
