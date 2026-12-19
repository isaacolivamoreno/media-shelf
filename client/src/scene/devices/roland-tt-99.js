// Roland 909 (TR-909 Celebration) direct-drive DJ turntable
// Pure browser ES module, zero imports. Units inside are millimetres, +X right, +Y up, +Z front.
// Layout measured from Roland's official top-view product photo.

export const DEVICE_META = { id: 'roland-tt-99', title: 'Roland 909', brand: 'Roland', category: 'audio_gear', setupGroup: 'DJ Setup', year: 2016, subFormat: 'Direct-Drive DJ Turntable', notes: 'Limited-edition 909 Celebration direct-drive DJ turntable with TR-909 styling and slipmat.', dimensionsMm: { w: 450, d: 350, h: 150 }, accentColor: '#ff6b00' };

const MM = 0.004; // 450 mm -> 1.8 units

const COL = {
  plinth: '#d2d2d0',
  plinthSide: '#d6d6d5',
  base: '#6b6649',
  foot: '#3a3833',
  ink: '#565a5e',
  orange: '#e8701a',
  arm: '#e2701d',
  strobe: '#1b1a18',
  knob: '#4a4736',
  cream: '#e6dfb4',
  silver: '#c9cbcd',
  chrome: '#dfe1e3',
  black: '#1c1c1c',
  panel: '#c4c4be',
};

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function makeTexture(THREE, c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- graphics
// Roland logo: outlined "R" mark made of rounded parallel strokes + "Roland" wordmark.
function drawRolandLogo(ctx, x, y, h, color) {
  // h = cap height of the mark. Drawn in a local box.
  ctx.save();
  ctx.translate(x, y);
  const s = h / 40;
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  // three nested rounded "U"/R strokes
  const stroke = (inset) => {
    const l = inset, t = inset, b = 40 - inset, r = 50 - inset * 1.2;
    const rad = 7 - inset * 0.3;
    ctx.beginPath();
    ctx.moveTo(l, b);
    ctx.lineTo(l, t + rad);
    ctx.quadraticCurveTo(l, t, l + rad, t);
    ctx.lineTo(r - rad, t);
    ctx.quadraticCurveTo(r, t, r, t + rad);
    ctx.lineTo(r, 20 - inset * 0.2);
    ctx.stroke();
  };
  stroke(1.6);
  stroke(8.2);
  stroke(14.8);
  // lower leg of R
  ctx.beginPath();
  ctx.moveTo(24, 22);
  ctx.lineTo(40, 38.4);
  ctx.lineTo(50, 38.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1.6, 38.4);
  ctx.lineTo(16, 38.4);
  ctx.stroke();
  // wordmark
  ctx.fillStyle = color;
  ctx.font = 'bold 40px "Arial", "Arimo", "Liberation Sans", sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Roland', 58, 37);
  ctx.restore();
}

// Blocky, squared-off geometric "909" numerals in the TR-909 style, drawn as
// custom vector paths (never a system font). Local units: cap height = 1,
// origin at the centre of the text block, +y down the canvas like normal text.
function rr909(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
function glyph909(ctx, ch, x, y, h) {
  const w = h * 0.84;
  const t = h * 0.2; // stroke thickness
  const ro = h * 0.17; // outer corner radius
  const ri = h * 0.05; // counter corner radius
  ctx.beginPath();
  if (ch === '0') {
    rr909(ctx, x, y, w, h, ro);
    rr909(ctx, x + t, y + t, w - 2 * t, h - 2 * t, ri);
  } else {
    // 9: squared bowl on top, right stem down to a flat foot with a short upturned left end
    const bowlB = h * 0.6; // bottom of the bowl
    rr909(ctx, x, y, w, h, ro);
    // counter of the bowl
    rr909(ctx, x + t, y + t, w - 2 * t, bowlB - 2 * t, ri);
    // open area under the bowl, left of the stem; leaves the bottom bar and clean open left gap
    const hookTop = y + h * 0.77;
    ctx.moveTo(x - h * 0.03, y + bowlB);
    ctx.lineTo(x + w - t, y + bowlB);
    ctx.lineTo(x + w - t, y + h - t);
    ctx.lineTo(x + t * 0.85, y + h - t);
    ctx.lineTo(x + t * 0.85, hookTop);
    ctx.lineTo(x - h * 0.03, hookTop);
    ctx.closePath();
  }
  ctx.fill('evenodd');
}
// Draws "909" with the text block centred on (cx, cy). size = cap height in px.
function draw909Numerals(ctx, cx, cy, size, color) {
  const h = size;
  const w = h * 0.84;
  const gap = h * 0.1;
  const total = w * 3 + gap * 2;
  ctx.save();
  ctx.fillStyle = color;
  let x = cx - total / 2;
  for (const ch of '909') {
    glyph909(ctx, ch, x, cy - h / 2, h);
    x += w + gap;
  }
  ctx.restore();
  return total;
}

function feltNoise(ctx, w, h, alpha, seed = 1) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 255 * alpha;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

// Top plinth graphics. Canvas covers 450 x 350 mm; top of canvas = back (-Z).
function plinthTexture(THREE) {
  const K = 4; // px per mm
  const W = 450 * K, H = 350 * K;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const X = (mm) => (mm + 225) * K;
  const Z = (mm) => (mm + 175) * K;
  ctx.fillStyle = COL.plinth;
  ctx.fillRect(0, 0, W, H);
  feltNoise(ctx, W, H, 0.025, 7);

  // subtle platter well shadow ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(X(-53.5), Z(-1.5), 165 * K, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.10)';
  ctx.lineWidth = 2.5 * K;
  ctx.stroke();
  ctx.restore();

  // tonearm base outer ring (light)
  ctx.save();
  ctx.beginPath();
  ctx.arc(X(150), Z(-86), 53 * K, 0, Math.PI * 2);
  ctx.fillStyle = '#dcdcd9';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 0.6 * K;
  ctx.stroke();
  ctx.restore();

  // dust-cover hinge sockets at back: drawn as small dark recesses? hinges are 3D; skip.

  // serial plate recess (top right area, left of hinge)
  ctx.save();
  ctx.strokeStyle = 'rgba(60,60,60,0.45)';
  ctx.lineWidth = 0.5 * K;
  ctx.strokeRect(X(72), Z(-160), 22 * K, 30 * K);
  ctx.restore();

  // 45 RPM strobe selector dots next to power knob
  ctx.fillStyle = '#3b3b3b';
  ctx.font = '600 ' + (4.2 * K) + 'px "Arial", "Arimo", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const sx = -176;
  [['33', -1], ['45', 0], ['33', 1], ['45', 2]].forEach((row, i) => {});
  const labels = [['50Hz', '33'], ['', '45'], ['60Hz', '33'], ['', '45']];
  labels.forEach((lb, i) => {
    const zz = 101 + i * 4.2;
    if (lb[0]) { ctx.textAlign = 'right'; ctx.fillText(lb[0], X(-170), Z(zz + 2)); }
    ctx.beginPath(); ctx.arc(X(-166), Z(zz), 1.1 * K, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillText(lb[1], X(-162.5), Z(zz));
  });
  // power knob tick marks and labels
  ctx.save();
  ctx.translate(X(-200), Z(104));
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 0.45 * K;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = 17.5 * K, r1 = (i % 6 === 0 ? 21.5 : 19.8) * K;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#3b3b3b';
  ctx.font = '600 ' + (3.6 * K) + 'px "Arial", "Arimo", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ON', X(-211), Z(128));
  ctx.fillText('POWER', X(-200), Z(129.5));
  ctx.fillText('OFF', X(-188), Z(128));

  // START/STOP button surround (recessed frame)
  ctx.save();
  ctx.fillStyle = '#bdbdb8';
  ctx.fillRect(X(-216), Z(133), 43 * K, 33 * K);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 0.5 * K;
  ctx.strokeRect(X(-216), Z(133), 43 * K, 33 * K);
  ctx.restore();

  // big vertical "909" on the right, rotated so it reads bottom-to-top
  ctx.save();
  ctx.translate(X(136), Z(40));
  // negative quarter turn: the text reads from the front edge toward the back,
  // so viewed from the front (or rotated upright) it reads "909", never "606".
  ctx.rotate(-Math.PI / 2);
  draw909Numerals(ctx, 0, 0, 56 * K, COL.ink);
  ctx.restore();

  // pitch scale panel
  const px0 = 168, px1 = 204, pz0 = -13, pz1 = 116;
  ctx.save();
  ctx.fillStyle = COL.panel;
  ctx.fillRect(X(px0), Z(pz0), (px1 - px0) * K, (pz1 - pz0) * K);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 0.4 * K;
  ctx.strokeRect(X(px0), Z(pz0), (px1 - px0) * K, (pz1 - pz0) * K);
  // dark header strip
  ctx.fillStyle = '#4a4a48';
  ctx.fillRect(X(px0 + 2), Z(pz0 + 1.5), 22 * K, 4 * K);
  ctx.fillStyle = COL.orange;
  ctx.font = '700 ' + (2.6 * K) + 'px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('QUARTZ', X(px0 + 13), Z(pz0 + 3.6));
  // orange scale strip
  const ox0 = 174.5, ox1 = 181.5;
  ctx.fillStyle = COL.orange;
  ctx.fillRect(X(ox0), Z(pz0 + 8), (ox1 - ox0) * K, (pz1 - pz0 - 11) * K);
  ctx.strokeStyle = '#2a2a2a';
  ctx.fillStyle = '#2a2a2a';
  ctx.lineWidth = 0.35 * K;
  ctx.font = '600 ' + (3.0 * K) + 'px "Arial", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const top = pz0 + 11, bot = pz1 - 6;
  for (let v = 10; v >= -10; v--) {
    const zz = top + ((10 - v) / 20) * (bot - top);
    ctx.beginPath();
    ctx.moveTo(X(ox0 + 0.6), Z(zz));
    ctx.lineTo(X(ox0 + (v % 2 === 0 ? 3.2 : 2.2)), Z(zz));
    ctx.stroke();
    if (v % 2 === 0) {
      const lab = v > 0 ? '+' + v : (v < 0 ? '\u2212' + (-v) : '0');
      ctx.fillText(lab, X(ox0 - 1.2), Z(zz));
    }
  }
  // slot
  ctx.fillStyle = '#111';
  const slotX = 192;
  ctx.beginPath();
  const sw = 1.6 * K;
  ctx.roundRect ? ctx.roundRect(X(slotX) - sw / 2, Z(pz0 + 9), sw, (pz1 - pz0 - 13) * K, sw / 2) : ctx.rect(X(slotX) - sw / 2, Z(pz0 + 9), sw, (pz1 - pz0 - 13) * K);
  ctx.fill();
  ctx.restore();

  // front-right Roland logo
  drawRolandLogo(ctx, X(72), Z(150), 13 * K, COL.orange);

  // speed buttons plate
  ctx.save();
  ctx.fillStyle = '#b9b9b2';
  ctx.fillRect(X(160), Z(145), 56 * K, 11 * K);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 0.4 * K;
  ctx.strokeRect(X(160), Z(145), 56 * K, 11 * K);
  ctx.fillStyle = '#3b3b3b';
  ctx.font = '600 ' + (4 * K) + 'px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('78', X(188), Z(162));
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.strokeRect(X(164), Z(158.5), 48 * K, 7 * K);
  ctx.restore();

  return makeTexture(THREE, c);
}

// Slipmat: light grey felt with orange Roland logo left, dark "909" right.
function slipmatTexture(THREE) {
  const N = typeof window !== "undefined" && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 820) ? 512 : 1024;
  const c = canvas(N, N);
  const ctx = c.getContext('2d');
  const R = N / 2;
  const K = R / 140; // slipmat radius 140 mm
  ctx.fillStyle = '#d6d5d2';
  ctx.fillRect(0, 0, N, N);
  // felt fibres
  feltNoise(ctx, N, N, 0.06, 3);
  ctx.save();
  for (let i = 0; i < 9000; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1;
    const x = R + Math.cos(a) * r, y = R + Math.sin(a) * r;
    const b = Math.random() * Math.PI;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * 6, y + Math.sin(b) * 6); ctx.stroke();
  }
  ctx.restore();
  // faint edge ring
  ctx.beginPath(); ctx.arc(R, R, R - 3, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 4; ctx.stroke();

  // Roland logo on the left, vertically centred
  drawRolandLogo(ctx, R - 140 * K, R - 11 * K, 22 * K, COL.orange);
  // small spindle
  // big 909 to the right of centre
  {
    const size = 40 * K;
    const total = size * 0.84 * 3 + size * 0.1 * 2;
    draw909Numerals(ctx, R + 36 * K + total / 2, R + 1 * K, size, COL.ink);
  }
  return makeTexture(THREE, c);
}

// Platter top: aluminium outer lip + black strobe band with dot rows.
function platterTexture(THREE) {
  const N = typeof window !== "undefined" && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 820) ? 512 : 1024;
  const c = canvas(N, N);
  const ctx = c.getContext('2d');
  const R = N / 2;
  const K = R / 166; // platter radius
  ctx.fillStyle = '#b9bbbe';
  ctx.fillRect(0, 0, N, N);
  // brushed aluminium
  for (let i = 0; i < 3000; i++) {
    const r = Math.random() * R;
    ctx.beginPath(); ctx.arc(R, R, r, 0, Math.PI * 2);
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
    ctx.lineWidth = 1.2; ctx.stroke();
  }
  // strobe band 143..161 mm
  ctx.beginPath(); ctx.arc(R, R, 161.5 * K, 0, Math.PI * 2);
  ctx.arc(R, R, 142.5 * K, 0, Math.PI * 2, true);
  ctx.fillStyle = COL.strobe; ctx.fill();
  // thin silver inner line between slipmat and band
  ctx.beginPath(); ctx.arc(R, R, 142 * K, 0, Math.PI * 2); ctx.strokeStyle = '#d8dadd'; ctx.lineWidth = 1.2 * K; ctx.stroke();
  // dot rows
  const rows = [
    { r: 145.2, n: 180, s: 0.95 },
    { r: 148.6, n: 92, s: 1.25 },
    { r: 152.2, n: 180, s: 0.95 },
    { r: 155.8, n: 92, s: 1.25 },
    { r: 159.0, n: 180, s: 0.95 },
  ];
  ctx.fillStyle = '#e9e9e6';
  rows.forEach((row, ri) => {
    for (let i = 0; i < row.n; i++) {
      const a = ((i + (ri % 2) * 0.5) / row.n) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(R + Math.cos(a) * row.r * K, R + Math.sin(a) * row.r * K, row.s * K, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return makeTexture(THREE, c);
}

function brushedTexture(THREE, base = '#c4c6c8', vertical = true) {
  const N = 512;
  const c = canvas(N, N);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, N, N);
  for (let i = 0; i < 1400; i++) {
    const p = Math.random() * N;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)';
    ctx.lineWidth = 0.6 + Math.random();
    ctx.beginPath();
    if (vertical) { ctx.moveTo(p, 0); ctx.lineTo(p, N); } else { ctx.moveTo(0, p); ctx.lineTo(N, p); }
    ctx.stroke();
  }
  const t = makeTexture(THREE, c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function labelTexture(THREE, text, bg, fg, font = '600') {
  const c = canvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = fg;
  ctx.font = font + ' 70px "Arial", "Arimo", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 132);
  return makeTexture(THREE, c);
}

// Vinyl record face: near-black PVC with fine concentric micro-grooves, a lead-in
// band, track gaps, and a crisp procedural centre label in TR-909 colours.
function recordTexture(THREE) {
  const N = typeof window !== "undefined" && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 820) ? 512 : 1024;
  const c = canvas(N, N);
  const ctx = c.getContext('2d');
  const R = N / 2;
  const K = R / 150; // record radius 150 mm
  ctx.fillStyle = '#0d0d0f';
  ctx.fillRect(0, 0, N, N);
  // micro-grooves from the lead-in (146 mm) down to the lead-out (60 mm)
  for (let r = 146; r > 60; r -= 0.22) {
    const v = Math.random();
    ctx.beginPath();
    ctx.arc(R, R, r * K, 0, Math.PI * 2);
    ctx.strokeStyle = v > 0.5 ? 'rgba(255,255,255,' + (0.025 + v * 0.03).toFixed(3) + ')' : 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  // track gaps: slightly lighter, smoother bands between songs
  [132, 118.5, 101, 86, 72].forEach((r) => {
    ctx.beginPath(); ctx.arc(R, R, r * K, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(190,190,195,0.16)'; ctx.lineWidth = 1.1 * K; ctx.stroke();
  });
  // lead-in and run-out rings
  ctx.beginPath(); ctx.arc(R, R, 147.5 * K, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.2 * K; ctx.stroke();
  // raised outer rim and label plateau shading
  const rim = ctx.createRadialGradient(R, R, 146 * K, R, R, 150 * K);
  rim.addColorStop(0, 'rgba(255,255,255,0.0)');
  rim.addColorStop(0.7, 'rgba(255,255,255,0.05)');
  rim.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = rim;
  ctx.beginPath(); ctx.arc(R, R, 150 * K, 0, Math.PI * 2); ctx.arc(R, R, 146 * K, 0, Math.PI * 2, true); ctx.fill();

  // ---- centre label, radius 50 mm
  const L = 50 * K;
  ctx.save();
  ctx.beginPath(); ctx.arc(R, R, L, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = COL.orange;
  ctx.fillRect(R - L, R - L, L * 2, L * 2);
  // paper grain
  feltNoise(ctx, N, N, 0.035, 11);
  // charcoal band across the lower half
  ctx.fillStyle = '#2a2a2c';
  ctx.fillRect(R - L, R + 14 * K, L * 2, L);
  // ivory rings
  ctx.strokeStyle = COL.cream;
  ctx.lineWidth = 1.1 * K;
  ctx.beginPath(); ctx.arc(R, R, 47.2 * K, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 0.5 * K;
  ctx.beginPath(); ctx.arc(R, R, 45.4 * K, 0, Math.PI * 2); ctx.stroke();
  // big 909
  draw909Numerals(ctx, R, R - 25 * K, 17 * K, '#1f1f21');
  ctx.fillStyle = '#2a2a2c';
  ctx.font = '700 ' + (4.2 * K) + 'px "Arial", "Arimo", sans-serif';
  ctx.fillText('CELEBRATION  33 1/3 RPM', R, R - 13.5 * K);
  // side text left and right of the spindle
  ctx.fillStyle = '#1f1f21';
  ctx.font = '700 ' + (3.6 * K) + 'px "Arial", "Arimo", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SIDE A', R - 42 * K, R + 1 * K);
  ctx.textAlign = 'right';
  ctx.fillText('STEREO', R + 42 * K, R + 1 * K);
  // lower band text
  ctx.fillStyle = COL.cream;
  ctx.font = '700 ' + (4.4 * K) + 'px "Arial", "Arimo", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROLAND  909', R, R + 22 * K);
  ctx.font = '600 ' + (3.2 * K) + 'px "Arial", "Arimo", sans-serif';
  ctx.fillText('DIRECT DRIVE  DJ TURNTABLE', R, R + 28.5 * K);
  drawRolandLogo(ctx, R - 15 * K, R + 33 * K, 6 * K, COL.orange);
  ctx.restore();
  // label edge
  ctx.beginPath(); ctx.arc(R, R, L, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.6 * K; ctx.stroke();
  return makeTexture(THREE, c);
}

// Side of the platter: brushed aluminium with strobe dot rows (lit by the strobe lamp).
function rimStrobeTexture(THREE) {
  const W = 4096, H = 128;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#bfc2c5';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2400; i++) {
    const y = Math.random() * H;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)';
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // dark strobe window band
  ctx.fillStyle = '#1d1d1f';
  ctx.fillRect(0, 22, W, 86);
  const rows = [
    { y: 40, n: 180, s: 4.2 },
    { y: 65, n: 240, s: 3.6 },
    { y: 90, n: 270, s: 3.4 },
  ];
  rows.forEach((row) => {
    for (let i = 0; i < row.n; i++) {
      const x = ((i + 0.5) / row.n) * W;
      ctx.fillStyle = '#d9dad8';
      ctx.fillRect(x - row.s * 0.55, row.y - row.s * 1.25, row.s * 1.1, row.s * 2.5);
    }
  });
  const t = makeTexture(THREE, c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// Micro-groove sheen: adds a Kajiya-Kay style highlight stretched across the
// groove tangent, so the record shows the classic bow-tie reflection of a real
// vinyl disc that turns with the platter. Works on the built-in record and on
// records mounted onto the platter by the room.
function applyGrooveSheen(material, strength) {
  if (!material || material.userData.grooveSheen) return;
  material.userData.grooveSheen = true;
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(material, shader, renderer);
    shader.uniforms.uGrooveSheen = { value: strength };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroovePos;\nvarying vec3 vGrooveTan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{\n  vGroovePos = position;\n  vec3 grooveT = vec3(-position.y, position.x, 0.0);\n  if (length(grooveT) < 1e-4) grooveT = vec3(1.0, 0.0, 0.0);\n  vGrooveTan = normalize(normalMatrix * grooveT);\n}');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroovePos;\nvarying vec3 vGrooveTan;\nuniform float uGrooveSheen;')
      .replace('#include <opaque_fragment>', [
        '{',
        '  float grooveR = length(vGroovePos.xy);',
        '  float grooveMask = smoothstep(50.0, 58.0, grooveR) * (1.0 - smoothstep(146.0, 150.0, grooveR));',
        '  vec3 grooveT = normalize(vGrooveTan);',
        '  vec3 grooveV = normalize(vViewPosition);',
        '  float sheen = 0.0;',
        '  #if NUM_DIR_LIGHTS > 0',
        '  for (int gi = 0; gi < NUM_DIR_LIGHTS; gi++) {',
        '    vec3 grooveH = normalize(grooveV + directionalLights[gi].direction);',
        '    float tdoth = dot(grooveT, grooveH);',
        '    float sinTH = sqrt(max(0.0, 1.0 - tdoth * tdoth));',
        '    sheen += pow(sinTH, 90.0) * (0.55 + 0.45 * directionalLights[gi].color.g);',
        '  }',
        '  #endif',
        '  float tdotv = dot(grooveT, grooveV);',
        '  sheen += 0.25 * pow(sqrt(max(0.0, 1.0 - tdotv * tdotv)), 40.0);',
        '  outgoingLight += vec3(0.92, 0.94, 1.0) * sheen * grooveMask * uGrooveSheen;',
        '}',
        '#include <opaque_fragment>',
      ].join('\n'));
  };
  const prevKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () => (prevKey ? prevKey.call(material) : '') + '|groove-sheen';
  material.needsUpdate = true;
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

function roundedBox(THREE, w, h, d, r, bevel = 1) {
  const shape = roundedRectShape(THREE, w, d, r);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}

function topPlane(THREE, w, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

export function createDeviceModel(THREE) {
  const root = new THREE.Group();
  root.name = 'roland-909';
  const body = new THREE.Group(); // mm space
  root.add(body);

  const matPlinth = new THREE.MeshStandardMaterial({ color: COL.plinthSide, roughness: 0.55, metalness: 0.05 });
  const matBase = new THREE.MeshStandardMaterial({ color: COL.base, roughness: 0.7, metalness: 0.05 });
  const matFoot = new THREE.MeshStandardMaterial({ color: COL.foot, roughness: 0.9, metalness: 0.0 });
  const matSilver = new THREE.MeshStandardMaterial({ color: '#d5d7d9', roughness: 0.32, metalness: 0.45 });
  const matChrome = new THREE.MeshStandardMaterial({ color: '#eceeef', roughness: 0.15, metalness: 0.55 });
  const matBrushed = new THREE.MeshStandardMaterial({ map: brushedTexture(THREE), color: '#e2e4e6', roughness: 0.3, metalness: 0.45 });
  const matBlack = new THREE.MeshStandardMaterial({ color: COL.black, roughness: 0.45, metalness: 0.1 });
  const matBlackGloss = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.25, metalness: 0.2 });
  const matArm = new THREE.MeshStandardMaterial({ map: brushedTexture(THREE, '#d3d6d9', false), color: '#eef0f2', roughness: 0.24, metalness: 0.85 });
  const matKnob = new THREE.MeshStandardMaterial({ color: COL.knob, roughness: 0.6, metalness: 0.05 });

  // ---- feet (4 large round isolation feet)
  const footGeo = new THREE.CylinderGeometry(31, 35, 28, 40);
  [[-168, -122], [168, -122], [-168, 122], [168, 122]].forEach(([x, z]) => {
    const f = new THREE.Mesh(footGeo, matFoot);
    f.position.set(x, 14, z);
    body.add(f);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(33.5, 33.5, 3, 40), new THREE.MeshStandardMaterial({ color: '#2a2926', roughness: 0.95 }));
    ring.position.set(x, 2, z);
    body.add(ring);
  });

  // ---- lower khaki base and upper light-grey plinth
  const base = new THREE.Mesh(roundedBox(THREE, 446, 18, 346, 6, 1.2), matBase);
  base.position.y = 19;
  body.add(base);
  const plinth = new THREE.Mesh(roundedBox(THREE, 450, 44, 350, 5, 1.0), matPlinth);
  plinth.position.y = 35;
  body.add(plinth);
  const TOP = 79; // top surface of plinth

  // top graphic
  const topMat = new THREE.MeshStandardMaterial({ map: plinthTexture(THREE), roughness: 0.6, metalness: 0.03 });
  body.add(topPlane(THREE, 448, 348, topMat, 0, TOP + 0.05, 0));

  // ---- dust cover hinges at the back
  const hingeMat = new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.35, metalness: 0.3 });
  const hingeSilver = new THREE.MeshStandardMaterial({ color: '#b8bab8', roughness: 0.4, metalness: 0.4 });
  [-150, 124].forEach((x) => {
    const sock = new THREE.Mesh(new THREE.BoxGeometry(34, 10, 16), hingeSilver);
    sock.position.set(x, TOP + 4, -171);
    body.add(sock);
    const h = new THREE.Mesh(new THREE.BoxGeometry(20, 16, 12), hingeMat);
    h.position.set(x, TOP + 9, -173);
    body.add(h);
    [-12, 12].forEach((dx) => {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 5, 12), matChrome);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(x + dx + Math.sign(dx) * 6, TOP + 8, -171);
      body.add(pin);
    });
  });

  // ---- 45 adapter holder (top-left)
  const adp = new THREE.Group();
  adp.position.set(-200, TOP, -133);
  const adpBase = new THREE.Mesh(new THREE.CylinderGeometry(17, 17.5, 2, 48), matKnob);
  adpBase.position.y = 1;
  adp.add(adpBase);
  const adpTop = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 16, 3, 48), new THREE.MeshStandardMaterial({ color: '#3e3c30', roughness: 0.55 }));
  adpTop.position.y = 3.2;
  adp.add(adpTop);
  const adpHole = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 3.2, 24), matBlack);
  adpHole.position.y = 3.4;
  adp.add(adpHole);
  // radial grip ridges
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 0.8), matKnob);
    ridge.position.set(Math.cos(a) * 15.2, 3.2, Math.sin(a) * 15.2);
    ridge.rotation.y = -a;
    adp.add(ridge);
  }
  body.add(adp);

  // ---- platter (rotating)
  const PC = { x: -53.5, z: -1.5 };
  const platter = new THREE.Group();
  platter.name = "tt-platter";
  platter.position.set(PC.x, 0, PC.z);
  // Record center height, in this group's millimetre space, just above the slipmat.
  platter.userData.recordY = TOP + 18.4;
  body.add(platter);
  const platterSide = new THREE.MeshStandardMaterial({ map: rimStrobeTexture(THREE), color: '#e6e8ea', roughness: 0.3, metalness: 0.5 });
  const platterMesh = new THREE.Mesh(new THREE.CylinderGeometry(166, 164.5, 13, 128), [platterSide, new THREE.MeshStandardMaterial({ map: platterTexture(THREE), roughness: 0.4, metalness: 0.35 }), platterSide]);
  platterMesh.position.y = TOP + 1 + 6.5;
  platter.add(platterMesh);
  // bevel highlight ring on outer lip
  const lip = new THREE.Mesh(new THREE.TorusGeometry(165.2, 0.9, 8, 160), matChrome);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = TOP + 13.6;
  platter.add(lip);

  // slipmat
  const slip = new THREE.Mesh(new THREE.CylinderGeometry(140.5, 140.5, 1.6, 128), new THREE.MeshStandardMaterial({ color: '#cfceca', roughness: 0.95 }));
  slip.position.y = TOP + 14 + 0.8;
  platter.add(slip);
  const slipTop = new THREE.Mesh(new THREE.CircleGeometry(140.5, 128), new THREE.MeshStandardMaterial({ map: slipmatTexture(THREE), roughness: 0.95, metalness: 0 }));
  slipTop.rotation.x = -Math.PI / 2;
  slipTop.position.y = TOP + 14 + 1.6 + 0.03;
  platter.add(slipTop);

  // spindle
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 12, 24), matChrome);
  spindle.position.y = TOP + 15.6 + 4;
  platter.add(spindle);
  const spindleTip = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), matChrome);
  spindleTip.position.y = TOP + 15.6 + 10;
  platter.add(spindleTip);

  // ---- vinyl record on the platter (standalone and empty-deck view)
  // Hidden while the room has a loaded record mounted on this platter.
  const SLIP_TOP = TOP + 14 + 1.6;
  const record = new THREE.Group();
  record.name = 'roland-909-record';
  platter.add(record);
  const vinylEdge = new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.42, metalness: 0.08 });
  const vinylFace = new THREE.MeshStandardMaterial({ map: recordTexture(THREE), roughness: 0.34, metalness: 0.05 });
  applyGrooveSheen(vinylFace, 0.1);
  const recordEdge = new THREE.Mesh(new THREE.CylinderGeometry(150, 149.4, 1.9, 160, 1, true), vinylEdge);
  recordEdge.position.y = SLIP_TOP + 0.95;
  record.add(recordEdge);
  const recordUnder = new THREE.Mesh(new THREE.CircleGeometry(150, 128), vinylEdge);
  recordUnder.rotation.x = Math.PI / 2;
  recordUnder.position.y = SLIP_TOP + 0.02;
  record.add(recordUnder);
  const recordTop = new THREE.Mesh(new THREE.CircleGeometry(150, 192), vinylFace);
  recordTop.rotation.x = -Math.PI / 2;
  recordTop.position.y = SLIP_TOP + 1.9 + 0.01;
  record.add(recordTop);
  // raised label plateau edge
  const labelRim = new THREE.Mesh(new THREE.RingGeometry(50, 51.2, 96), new THREE.MeshStandardMaterial({ color: '#151517', roughness: 0.35, metalness: 0.1 }));
  labelRim.rotation.x = -Math.PI / 2;
  labelRim.position.y = SLIP_TOP + 1.9 + 0.03;
  record.add(labelRim);

  // strobe light glow on the rim (red/orange LEDs shining on dots near power knob)
  const strobeGlow = new THREE.Mesh(new THREE.CircleGeometry(17, 32), new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
  strobeGlow.rotation.x = -Math.PI / 2;
  strobeGlow.position.set(-178, TOP + 14.3, 112);
  body.add(strobeGlow);

  // ---- power knob
  const knob = new THREE.Group();
  knob.position.set(-200, TOP, 104);
  const knobBody = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 16.5, 13, 48), matKnob);
  knobBody.position.y = 6.5;
  knob.add(knobBody);
  const knobTop = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 15.5, 1.5, 48), new THREE.MeshStandardMaterial({ color: '#44412f', roughness: 0.5 }));
  knobTop.position.y = 13.5;
  knob.add(knobTop);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12, 0.8), matKnob);
    rib.position.set(Math.cos(a) * 16, 6.5, Math.sin(a) * 16);
    knob.add(rib);
  }
  const knobMark = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 9), new THREE.MeshStandardMaterial({ color: '#b5432a', roughness: 0.5 }));
  knobMark.position.set(0, 14.4, 8);
  knob.add(knobMark);
  // strobe lamp window at the knob's platter side
  const lampMat = new THREE.MeshStandardMaterial({ color: '#ff5a2a', emissive: '#ff3a10', emissiveIntensity: 0.0, roughness: 0.3 });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 9), lampMat);
  lamp.position.set(15.5, 4, -6);
  lamp.rotation.y = -0.6;
  knob.add(lamp);
  body.add(knob);

  // ---- START/STOP button
  const startFrame = new THREE.Mesh(new THREE.BoxGeometry(42, 1.2, 32), new THREE.MeshStandardMaterial({ color: '#b5b5af', roughness: 0.6 }));
  startFrame.position.set(-194.5, TOP + 0.6, 149.5);
  body.add(startFrame);
  const startBtn = new THREE.Mesh(roundedBox(THREE, 37, 3.2, 27, 1.2, 0.5), new THREE.MeshStandardMaterial({ map: labelTexture(THREE, 'START/STOP', COL.cream, '#3a3a30'), roughness: 0.5 }));
  // label on top face: box material array not used; put label plane instead
  startBtn.material = new THREE.MeshStandardMaterial({ color: COL.cream, roughness: 0.5 });
  startBtn.position.set(-194.5, TOP + 1.0, 149.5);
  body.add(startBtn);
  const startLbl = topPlane(THREE, 36, 26, new THREE.MeshStandardMaterial({ map: labelTexture(THREE, 'START/STOP', COL.cream, '#3a3a30'), roughness: 0.5 }), -194.5, TOP + 4.3, 149.5);
  body.add(startLbl);
  const startSkirt = new THREE.Mesh(roundedBox(THREE, 38.4, 1.4, 28.4, 1.4, 0.3), new THREE.MeshStandardMaterial({ color: '#b9b39a', roughness: 0.55 }));
  startSkirt.position.set(-194.5, TOP + 0.9, 149.5);
  body.add(startSkirt);

  // ---- target light (pop-up stylus light) and its button, front centre-right
  // pop-up stylus target light: housing sleeve on the plinth, lamp head that rises when playing
  const tlSleeve = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.8, 3, 32), matBlackGloss);
  tlSleeve.position.set(34, TOP + 1.5, 155);
  body.add(tlSleeve);
  const targetLight = new THREE.Group();
  targetLight.position.set(34, TOP, 155);
  body.add(targetLight);
  const tl = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.5, 14, 32), matBrushed);
  tl.position.y = 7;
  targetLight.add(tl);
  const tlTop = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.3, 1.5, 32), new THREE.MeshStandardMaterial({ color: '#f4f1e0', emissive: '#fff4cc', emissiveIntensity: 0.15, roughness: 0.3 }));
  tlTop.position.y = 14.5;
  targetLight.add(tlTop);
  // small lens window facing the platter, and a soft pool of light on the record edge
  const tlLensMat = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe9b0', emissiveIntensity: 0.2, roughness: 0.25 });
  const tlLens = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.2, 1.2), tlLensMat);
  tlLens.position.set(-2.2, 11.2, -4.6);
  tlLens.rotation.y = 0.35;
  targetLight.add(tlLens);
  const tlPool = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#ffe7b8', transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
  tlPool.rotation.x = -Math.PI / 2;
  tlPool.position.set(27, TOP + 0.12, 147);
  body.add(tlPool);
  const tlBtn = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 2.5, 32), matChrome);
  tlBtn.position.set(48, TOP + 1.2, 156);
  body.add(tlBtn);

  // ---- speed selector buttons 33 / 45 (front right)
  const speedMat = new THREE.MeshStandardMaterial({ color: '#bdb79a', roughness: 0.5 });
  [[169, '33'], [207, '45']].forEach(([x, lab]) => {
    const b = new THREE.Mesh(roundedBox(THREE, 24, 3, 8, 1, 0.4), speedMat);
    b.position.set(x, TOP + 0.2, 150.5);
    body.add(b);
    const l = topPlane(THREE, 23, 7.5, new THREE.MeshStandardMaterial({ map: labelTexture(THREE, lab, '#bdb79a', '#333'), roughness: 0.5 }), x, TOP + 3.3, 150.5);
    body.add(l);
  });
  const speedLed = new THREE.Mesh(new THREE.BoxGeometry(3, 0.6, 2), new THREE.MeshStandardMaterial({ color: '#ff4020', emissive: '#ff3010', emissiveIntensity: 1.2 }));
  speedLed.position.set(188, TOP + 0.6, 150.5);
  body.add(speedLed);
  // 33 / 45 RPM indicator windows set into each speed button
  const rpm33Mat = new THREE.MeshStandardMaterial({ color: '#ff5a2a', emissive: '#ff3a10', emissiveIntensity: 1.4, roughness: 0.3 });
  const rpm45Mat = new THREE.MeshStandardMaterial({ color: '#7a2a1a', emissive: '#ff3a10', emissiveIntensity: 0.08, roughness: 0.3 });
  [[169, rpm33Mat], [207, rpm45Mat]].forEach(([x, m]) => {
    const ind = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.5, 1.3), m);
    ind.position.set(x, TOP + 3.45, 147.4);
    body.add(ind);
  });

  // ---- pitch fader knob
  const fader = new THREE.Group();
  fader.position.set(192, TOP, 64);
  const fKnob = new THREE.Mesh(roundedBox(THREE, 17, 7, 13, 1.5, 0.6), new THREE.MeshStandardMaterial({ color: '#4b4a40', roughness: 0.5 }));
  fKnob.position.y = 0.5;
  fader.add(fKnob);
  const fLineMat = new THREE.MeshStandardMaterial({ color: COL.orange, emissive: COL.orange, emissiveIntensity: 0.35, roughness: 0.4 });
  const fLine = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.4, 1.2), fLineMat);
  fLine.position.y = 7.6;
  fader.add(fLine);
  body.add(fader);
  // centre detent LED beside the pitch 0 mark
  const detentMat = new THREE.MeshStandardMaterial({ color: '#ff7a2a', emissive: '#ff5a10', emissiveIntensity: 1.6, roughness: 0.3 });
  const detentLed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), detentMat);
  detentLed.position.set(170.5, TOP + 0.3, 51.5);
  body.add(detentLed);
  // quartz lock LED (green) beside 0
  const qLed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.4), new THREE.MeshStandardMaterial({ color: '#7dff4a', emissive: '#52ff20', emissiveIntensity: 1.4 }));
  qLed.position.set(170.5, TOP + 0.3, 57);
  body.add(qLed);

  // ---- tonearm assembly
  const PIV = { x: 150, z: -86 };
  // base: silver platter-like disc with knurled rim
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(45, 46, 6, 96), matBrushed);
  baseDisc.position.set(PIV.x, TOP + 3, PIV.z);
  body.add(baseDisc);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const k = new THREE.Mesh(new THREE.BoxGeometry(1.0, 4.5, 0.7), matSilver);
    k.position.set(PIV.x + Math.cos(a) * 45.3, TOP + 3, PIV.z + Math.sin(a) * 45.3);
    k.rotation.y = -a;
    body.add(k);
  }
  const baseInner = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 1.5, 64), new THREE.MeshStandardMaterial({ color: '#d3d4d2', roughness: 0.5, metalness: 0.4 }));
  baseInner.position.set(PIV.x, TOP + 6.5, PIV.z);
  body.add(baseInner);

  // arm pivot group (rotates for cueing)
  const armPivot = new THREE.Group();
  armPivot.position.set(PIV.x, TOP + 7, PIV.z);
  body.add(armPivot);

  // gimbal housing (black)
  const gimbalBase = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 8, 40), matBlackGloss);
  gimbalBase.position.y = 4;
  armPivot.add(gimbalBase);
  const yoke = new THREE.Mesh(roundedBox(THREE, 34, 22, 20, 3, 1), matBlackGloss);
  yoke.position.set(0, 6, -4);
  armPivot.add(yoke);
  const yokeTop = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 3, 24), matBlackGloss);
  yokeTop.position.set(0, 28, -4);
  armPivot.add(yokeTop);
  const gimbalScrew = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.2, 16), matChrome);
  gimbalScrew.position.set(0, 29.8, -4);
  armPivot.add(gimbalScrew);
  // lateral balance lever (black wing to the left)
  const wing = new THREE.Mesh(roundedBox(THREE, 30, 6, 10, 2, 0.6), matBlackGloss);
  wing.position.set(-22, 14, -8);
  wing.rotation.y = 0.35;
  armPivot.add(wing);
  // cueing lever
  const cue = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 30, 10), matBlackGloss);
  cue.rotation.x = Math.PI / 2;
  cue.position.set(-20, 9, 14);
  armPivot.add(cue);

  // counterweight (behind pivot, toward back)
  const cw = new THREE.Group();
  cw.position.set(0, 26.55, -30);
  const cwStub = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 16, 24), matBlackGloss);
  cwStub.rotation.x = Math.PI / 2;
  cwStub.position.z = 8;
  cw.add(cwStub);
  const cwMain = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 24, 48), matBrushed);
  cwMain.rotation.x = Math.PI / 2;
  cw.add(cwMain);
  const cwRing = new THREE.Mesh(new THREE.CylinderGeometry(17.4, 17.4, 6, 48), matBlackGloss);
  cwRing.rotation.x = Math.PI / 2;
  cwRing.position.z = -6;
  cw.add(cwRing);
  const cwScale = new THREE.Mesh(new THREE.CylinderGeometry(17.2, 17.2, 5, 48), new THREE.MeshStandardMaterial({ color: '#e8e8e6', roughness: 0.4, metalness: 0.3 }));
  cwScale.rotation.x = Math.PI / 2;
  cwScale.position.z = 8;
  cw.add(cwScale);
  armPivot.add(cw);

  // anti-skate dial (right side)
  const anti = new THREE.Group();
  anti.position.set(31, 12, 4);
  const antiBase = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.5, 9, 40), new THREE.MeshStandardMaterial({ color: '#4a4634', roughness: 0.5 }));
  antiBase.position.y = 4.5;
  anti.add(antiBase);
  const antiTop = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 1, 40), new THREE.MeshStandardMaterial({ color: '#3d3a2b', roughness: 0.5 }));
  antiTop.position.y = 9.3;
  anti.add(antiTop);
  armPivot.add(anti);
  const antiArm = new THREE.Mesh(roundedBox(THREE, 22, 6, 16, 2, 0.5), matBlackGloss);
  antiArm.position.set(18, 6, 4);
  armPivot.add(antiArm);

  // S-shaped orange arm tube (level at y = 26.55 in armPivot space so stylus tip rests right on recordTop TOP + 17.55)
  const armPts = [
    new THREE.Vector3(0, 26.55, -6),
    new THREE.Vector3(1, 26.55, 30),
    new THREE.Vector3(6, 26.55, 70),
    new THREE.Vector3(15, 26.55, 110),
    new THREE.Vector3(14, 26.55, 140),
    new THREE.Vector3(4, 26.55, 168),
    new THREE.Vector3(-6, 26.55, 190),
  ];
  const curve = new THREE.CatmullRomCurve3(armPts, false, 'catmullrom', 0.5);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 5.0, 24, false), matArm);
  armPivot.add(tube);
  // 909 orange accent ring where the tube leaves the gimbal
  const accentRing = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 7, 24), new THREE.MeshStandardMaterial({ color: COL.arm, roughness: 0.35, metalness: 0.15 }));
  accentRing.position.set(0.3, 26.55, 12);
  accentRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(0.1).normalize());
  armPivot.add(accentRing);

  // headshell collar + headshell
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const hs = new THREE.Group();
  hs.position.copy(end);
  hs.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 12, 32), matBrushed);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 3;
  hs.add(collar);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 10), matSilver);
    k.position.set(Math.cos(a) * 7.3, Math.sin(a) * 7.3, 3);
    hs.add(k);
  }
  const shellMat = new THREE.MeshStandardMaterial({ color: '#e6e7e5', roughness: 0.35, metalness: 0.35 });
  const shellBody = new THREE.Mesh(roundedBox(THREE, 15, 3.5, 52, 3, 0.5), shellMat);
  shellBody.position.set(0, -3, 36);
  hs.add(shellBody);
  // headshell holes
  [[-3.5, 26], [3.5, 26], [-3.5, 42], [3.5, 42]].forEach(([x, z]) => {
    const hole = new THREE.Mesh(roundedBox(THREE, 4.5, 4.4, 11, 2, 0.1), new THREE.MeshStandardMaterial({ color: '#6d6f70', roughness: 0.6, metalness: 0.3 }));
    hole.position.set(x, -3, z);
    hs.add(hole);
  });
  const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 26, 8), shellMat);
  finger.rotation.z = Math.PI / 2;
  finger.rotation.y = 0.5;
  finger.position.set(12, -2, 44);
  hs.add(finger);
  const cart = new THREE.Mesh(roundedBox(THREE, 12, 9, 16, 1.5, 0.4), matBlackGloss);
  cart.position.set(0, -8.5, 50);
  hs.add(cart);
  const stylus = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.2, 4, 6), matChrome);
  stylus.position.set(0, -14, 55);
  hs.add(stylus);
  armPivot.add(hs);

  // arm rest (right of headshell)
  const rest = new THREE.Group();
  rest.position.set(160, TOP, 118);
  const restPost = new THREE.Mesh(new THREE.BoxGeometry(6, 30, 6), matBlackGloss);
  restPost.position.y = 15;
  rest.add(restPost);
  const restClip = new THREE.Mesh(new THREE.TorusGeometry(6, 1.4, 8, 20, Math.PI * 1.3), matBlackGloss);
  restClip.position.y = 33;
  restClip.rotation.y = Math.PI / 2;
  rest.add(restClip);
  body.add(rest);

  // ---- centre & scale
  root.scale.setScalar(MM);
  // vertical centre: feet bottom 0, highest point ~ counterweight/gimbal top (~TOP+7+31 = 117) -> centre ~58
  body.position.y = -58;

  // ---- animation
  const RPM = 100 / 3; // 33.3 rpm
  const omega = (RPM / 60) * Math.PI * 2; // rad/s
  let angle = 0;
  let last = null;
  let cueT = 0; // 0 = resting, 1 = on record
  const REST = 0.0;
  // Swing the S-arm left until the stylus first meets the groove band (~108 mm from the spindle).
  root.updateMatrixWorld(true);
  const platterCenter = new THREE.Vector3();
  platter.getWorldPosition(platterCenter);
  const stylusPoint = new THREE.Vector3();
  const grooveRadius = 140 * MM;
  let OUTER = -0.2;
  let bestGap = Infinity;
  for (let i = 1; i <= 56; i++) {
    const theta = -1.35 * (i / 56);
    armPivot.rotation.y = theta;
    armPivot.updateMatrixWorld(true);
    stylus.getWorldPosition(stylusPoint);
    const dist = Math.hypot(stylusPoint.x - platterCenter.x, stylusPoint.z - platterCenter.z);
    if (dist <= grooveRadius) {
      OUTER = theta;
      break;
    }
    const gap = dist - grooveRadius;
    if (gap < bestGap) {
      bestGap = gap;
      OUTER = theta;
    }
  }
  let INNER = OUTER;
  let bestInner = Infinity;
  for (let i = 1; i <= 80; i++) {
    const theta = -1.55 * (i / 80);
    armPivot.rotation.y = theta;
    armPivot.updateMatrixWorld(true);
    stylus.getWorldPosition(stylusPoint);
    const dist = Math.hypot(stylusPoint.x - platterCenter.x, stylusPoint.z - platterCenter.z);
    const gap = Math.abs(dist - 62 * MM);
    if (gap < bestInner) {
      bestInner = gap;
      INNER = theta;
    }
  }
  armPivot.rotation.y = REST;
  armPivot.updateMatrixWorld(true);
  let armAngle = REST;

  // Tonearm lift: the headshell rides down onto the record while playing.
  const hsRestY = hs.position.y;
  const LIFT = 4.6;
  // Motor spin-up and brake: platter speed eases toward its target.
  let spin = 0;
  let popup = 0; // 0 = target light down, 1 = popped up
  let sheenScan = 0;

  // A record mounted by the room onto this platter hides the built-in record.
  function mountedRecord() {
    for (let i = 0; i < platter.children.length; i++) {
      const child = platter.children[i];
      if (child !== record && child.name === 'playing-record') return child;
    }
    return null;
  }

  function polishMountedRecord(mounted) {
    if (!mounted || mounted.userData.grooveSheenChecked) return;
    mounted.userData.grooveSheenChecked = true;
    mounted.traverse((node) => {
      if (!node.isMesh || !node.material || Array.isArray(node.material)) return;
      if (node.geometry && node.geometry.type === 'CircleGeometry') applyGrooveSheen(node.material, 0.1);
    });
  }

  /**
   * Animate the Roland 909 deck.
   * timeSec: scene clock in seconds. isActive: platter spinning and arm on the record.
   * progress: optional 0..1 track position that moves the stylus from the lead-in to the lead-out.
   * options: optional { rpm } to switch between 33.3 and 45.
   */
  function animate(timeSec, isActive, progress, options) {
    const t = typeof timeSec === 'number' ? timeSec : 0;
    const dt = last === null ? 0 : Math.min(Math.max(t - last, 0), 0.1);
    last = t;
    const rpm = options && typeof options.rpm === 'number' ? options.rpm : RPM;
    const target = isActive ? (rpm / 60) * Math.PI * 2 : 0;
    // torque-limited approach: quick spin-up, slightly slower brake
    spin += (target - spin) * Math.min(1, dt * (isActive ? 3.2 : 2.2));
    if (!isActive && spin < 0.002) spin = 0;
    angle += spin * dt;
    platter.rotation.y = -angle; // clockwise viewed from above
    const along = typeof progress === 'number' ? Math.min(1, Math.max(0, progress)) : 0;
    const goal = isActive ? OUTER + (INNER - OUTER) * along : REST;
    armAngle += (goal - armAngle) * Math.min(1, dt * 2.4);
    armPivot.rotation.y = armAngle;
    const span = Math.max(0.05, Math.abs(OUTER - REST));
    cueT = isActive ? Math.min(1, Math.abs(armAngle - REST) / span) : Math.max(0, cueT - dt * 2.2);
    // cue down onto the outer vinyl groove while playing (0.0 rad -> stylus tip at TOP + 17.55), lift smoothly when parked
    const drop = isActive ? 1 : cueT;
    armPivot.rotation.x = -0.022 * (1 - drop);
    hs.position.y = hsRestY + (isActive ? Math.sin(angle * 2) * 0.03 : 0);

    // target light pops up while playing
    popup += ((isActive ? 1 : 0) - popup) * Math.min(1, dt * 3.0);
    targetLight.position.y = TOP + popup * 7;
    tlTop.material.emissiveIntensity = 0.15 + popup * 1.5;
    tlLensMat.emissiveIntensity = 0.2 + popup * 1.8;
    tlPool.material.opacity = popup * 0.16;

    lampMat.emissiveIntensity = isActive ? 1.6 : 0.25;
    strobeGlow.material.opacity = isActive ? 0.45 : 0.12;
    speedLed.material.emissiveIntensity = isActive ? 1.6 : 0.5;
    rpm33Mat.emissiveIntensity = rpm > 40 ? 0.08 : (isActive ? 2.0 : 1.2);
    rpm45Mat.emissiveIntensity = rpm > 40 ? (isActive ? 2.0 : 1.2) : 0.08;
    detentLed.material.emissiveIntensity = 1.5 + (isActive ? 0.25 * Math.sin(t * 1.3) : 0);
    qLed.material.emissiveIntensity = isActive ? 1.6 : 1.1;

    // records are mounted after the model is built, so re-check cheaply now and then
    sheenScan -= dt;
    if (sheenScan <= 0) {
      sheenScan = 0.5;
      const mounted = mountedRecord();
      record.visible = !(mounted && mounted.visible);
      polishMountedRecord(mounted);
    }
  }

  function setTonearm(cueAmount) {
    // 0 = arm on the rest, 1 = stylus at the lead-in groove
    const k = Math.min(1, Math.max(0, cueAmount));
    armAngle = REST + (OUTER - REST) * k;
    armPivot.rotation.y = armAngle;
    armPivot.rotation.x = -0.022 * (1 - k);
  }

  animate(0, false);
  return {
    group: root,
    animate,
    platter,
    record,
    setTonearm,
    getPlatterAngle: () => angle,
  };
}
