// Berkeley sunset window view: twin double-hung windows on the +X window wall
// with Isaac's twilight sunset over the Berkeley hills painted procedurally behind them.
// Pure browser ES module, zero imports. Three.js is passed in by the caller.
// Scale matches listening-room.js: 1 unit = 35 in, inch(v) = v * 1.8 / 63.
//
// Room reference (listening-room.js):
//   right wall plane x = RIGHT_X = 2.35, bay outer face x = BAY_X = 3.10
//   bay runs z = BAY_Z0 0.35 .. BAY_Z3 3.35, center bay panel z = 0.95 .. 2.75
//   existing window opening: sill y = inch(26), height inch(58), ceiling y = 2.75
//
// Local frame of the returned group: origin on the floor at the middle of the pier
// between the two windows, on the wall plane. Local +Z faces into the room,
// from inside, local -X is the viewer's LEFT, local +X the viewer's RIGHT; local -Z is outside.

const IN = 1.8 / 63;
const inch = (v) => v * IN;

export const WINDOW_VIEW_LAYOUT = {
  wallX: 2.35,            // RIGHT_X, the +X wall plane inside the room
  bayOuterX: 3.10,        // BAY_X, outer face of the existing bay
  centerZ: 1.85,          // middle of the bay, (0.95 + 2.75) / 2
  sillY: inch(26),
  windowHeight: inch(58),
  windowWidth: inch(30),
  pierWidth: inch(6),
  trimWidth: inch(3),
  ceilingY: 2.75,
};

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function lerp(a, b, t) { return a + (b - a) * t; }

function hexLerp(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  return 'rgb(' + Math.round(lerp(pa[0], pb[0], t)) + ',' + Math.round(lerp(pa[1], pb[1], t)) + ',' + Math.round(lerp(pa[2], pb[2], t)) + ')';
}

function rgba(hex, a) {
  return 'rgba(' + parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16) + ',' + a + ')';
}

// ---------------------------------------------------------------- texture

/**
 * Painterly 1536x1024 Berkeley twilight sunset seen through Isaac's window.
 * Left: open sky, misty Bay horizon, valley neighborhood, curving road.
 * Right: dark Berkeley hillside trees rising up the slope.
 */
export function createSunsetBackdropTexture(THREE, opts = {}) {
  const W = opts.width || 1536;
  const H = opts.height || 1024;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rand = rng(opts.seed || 20261219);
  const X = (u) => u * W;
  const Y = (v) => v * H;
  const horizon = 0.405; // horizon line as fraction of height

  // 1. Sky: cool slate-blue at top easing to pale lavender, then peach near the horizon
  const sky = g.createLinearGradient(0, 0, 0, Y(horizon + 0.02));
  sky.addColorStop(0.0, '#5f7f9f');
  sky.addColorStop(0.22, '#7d97b2');
  sky.addColorStop(0.45, '#a3aec0');
  sky.addColorStop(0.62, '#c9b8b6');
  sky.addColorStop(0.78, '#efb98a');
  sky.addColorStop(0.92, '#f9a24a');
  sky.addColorStop(1.0, '#ffb14a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, Y(horizon + 0.03));

  // 2. Golden-amber / tangerine band hugging the horizon, with a soft glow above it
  const glow = g.createLinearGradient(0, Y(horizon - 0.16), 0, Y(horizon + 0.03));
  glow.addColorStop(0, rgba('#ffb347', 0));
  glow.addColorStop(0.55, rgba('#ffab3d', 0.55));
  glow.addColorStop(0.85, rgba('#ff9a1f', 0.9));
  glow.addColorStop(1, rgba('#ff8c0a', 1));
  g.fillStyle = glow;
  g.fillRect(0, Y(horizon - 0.16), W, Y(0.19));
  const band = g.createLinearGradient(0, Y(horizon - 0.035), 0, Y(horizon + 0.012));
  band.addColorStop(0, rgba('#ffc257', 0.0));
  band.addColorStop(0.5, '#ffb733');
  band.addColorStop(1, '#ff9d1c');
  g.fillStyle = band;
  g.fillRect(0, Y(horizon - 0.035), W, Y(0.05));

  // 3. Wispy clouds: long soft streaks, warm peach underneath, lavender tops
  const wisp = (cx, cy, len, thick, tint, alpha, tilt) => {
    g.save();
    g.translate(X(cx), Y(cy));
    g.rotate(tilt);
    g.scale(len / thick, 1);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, thick * H);
    grd.addColorStop(0, rgba(tint, alpha));
    grd.addColorStop(0.6, rgba(tint, alpha * 0.45));
    grd.addColorStop(1, rgba(tint, 0));
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, thick * H, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  // high thin streaks
  for (let i = 0; i < 9; i++) {
    const cx = 0.05 + rand() * 0.9, cy = 0.04 + rand() * 0.14;
    wisp(cx, cy, 0.10 + rand() * 0.14, 0.006 + rand() * 0.006, i % 2 ? '#e9d3cf' : '#d8c9cf', 0.35 + rand() * 0.25, (rand() - 0.5) * 0.05);
  }
  // mid wisps, peach tinted
  for (let i = 0; i < 10; i++) {
    const cx = rand(), cy = 0.17 + rand() * 0.12;
    wisp(cx, cy, 0.08 + rand() * 0.16, 0.007 + rand() * 0.008, i % 3 ? '#f3cdb6' : '#cdbfc8', 0.4 + rand() * 0.25, (rand() - 0.5) * 0.06);
  }
  // lower streaks catching the sunset, stronger on the left half like photo 2
  for (let i = 0; i < 7; i++) {
    const cx = rand() * 0.7, cy = 0.28 + rand() * 0.06;
    wisp(cx, cy, 0.10 + rand() * 0.18, 0.006 + rand() * 0.006, '#f8c49a', 0.45 + rand() * 0.25, (rand() - 0.5) * 0.04);
  }

  // 4. Distant Bay: silver-mist band on the left horizon, faint far shoreline
  const bay = g.createLinearGradient(0, Y(horizon - 0.004), 0, Y(horizon + 0.03));
  bay.addColorStop(0, '#f6d9b4');
  bay.addColorStop(0.5, '#d9cfc6');
  bay.addColorStop(1, '#b9b3ae');
  g.save();
  g.beginPath();
  g.rect(0, Y(horizon - 0.004), X(0.62), Y(0.036));
  g.clip();
  g.fillStyle = bay;
  g.fillRect(0, Y(horizon - 0.004), X(0.62), Y(0.036));
  // fade the bay out toward the right where the hills take over
  const fade = g.createLinearGradient(X(0.38), 0, X(0.62), 0);
  fade.addColorStop(0, rgba('#c9b6a4', 0));
  fade.addColorStop(1, rgba('#8f7f74', 0.55));
  g.fillStyle = fade;
  g.fillRect(X(0.38), Y(horizon - 0.004), X(0.24), Y(0.036));
  // far SF skyline specks across the bay
  g.fillStyle = rgba('#6f6a6e', 0.55);
  for (let i = 0; i < 26; i++) {
    const bx = 0.08 + rand() * 0.3, bh = 0.003 + rand() * 0.008, bw = 0.003 + rand() * 0.006;
    g.fillRect(X(bx), Y(horizon - 0.002) - bh * H, bw * W, bh * H + 2);
  }
  g.restore();
  // distant haze over the bay
  const haze = g.createLinearGradient(0, Y(horizon - 0.03), 0, Y(horizon + 0.035));
  haze.addColorStop(0, rgba('#ffd9a8', 0));
  haze.addColorStop(0.5, rgba('#f3dcc6', 0.35));
  haze.addColorStop(1, rgba('#e8d3c0', 0));
  g.fillStyle = haze;
  g.fillRect(0, Y(horizon - 0.03), X(0.66), Y(0.065));

  // 5. Far hills across the valley, left and center, hazy blue-grey
  g.fillStyle = rgba('#7d7480', 0.75);
  g.beginPath();
  g.moveTo(0, Y(horizon + 0.03));
  for (let u = 0; u <= 0.75; u += 0.01) {
    const v = horizon + 0.012 + Math.sin(u * 17) * 0.006 + Math.sin(u * 41 + 1.3) * 0.003 - (u > 0.45 ? (u - 0.45) * 0.05 : 0);
    g.lineTo(X(u), Y(v));
  }
  g.lineTo(X(0.75), Y(horizon + 0.05));
  g.closePath();
  g.fill();

  // 6. Valley floor: dusky neighborhood falling away below the horizon
  const valley = g.createLinearGradient(0, Y(horizon + 0.02), 0, H);
  valley.addColorStop(0, '#6d6160');
  valley.addColorStop(0.18, '#4a4244');
  valley.addColorStop(0.5, '#2b2729');
  valley.addColorStop(1, '#12100f');
  g.fillStyle = valley;
  g.fillRect(0, Y(horizon + 0.02), W, H);

  // helper: small house silhouette with optional lit window
  const house = (u, v, w, h, tone, roofTone) => {
    const x = X(u), y = Y(v), ww = w * W, hh = h * H;
    g.fillStyle = tone;
    g.fillRect(x, y, ww, hh);
    g.fillStyle = roofTone;
    g.beginPath();
    g.moveTo(x - ww * 0.08, y + hh * 0.05);
    g.lineTo(x + ww * 0.5, y - hh * 0.42);
    g.lineTo(x + ww * 1.08, y + hh * 0.05);
    g.closePath();
    g.fill();
  };
  const litWindow = (u, v, w, h, warm) => {
    g.fillStyle = warm;
    g.shadowColor = warm;
    g.shadowBlur = 6;
    g.fillRect(X(u), Y(v), w * W, h * H);
    g.shadowBlur = 0;
  };

  // mid-distance houses on the left and center, small, hazy
  for (let i = 0; i < 34; i++) {
    const u = rand() * 0.72, v = horizon + 0.035 + rand() * 0.07;
    const s = 0.6 + (v - horizon) * 4;
    house(u, v, 0.018 * s, 0.014 * s, rgba('#3c3638', 0.9), rgba('#332e30', 0.9));
    if (rand() < 0.45) litWindow(u + 0.004 * s, v + 0.004 * s, 0.003 * s, 0.003 * s, rand() < 0.7 ? '#ffd27a' : '#fff0c8');
  }

  // 7. Left mid houses (the pale apartment block and peaked roofs on the left of photo 2)
  house(0.03, 0.50, 0.07, 0.06, '#4a4036', '#3a322b');
  g.fillStyle = '#6b5a48';
  g.fillRect(X(0.035), Y(0.508), X(0.06), Y(0.02));
  house(0.0, 0.60, 0.12, 0.09, '#2a2526', '#211d1e');
  house(0.10, 0.66, 0.16, 0.10, '#1f1c1d', '#181516');

  // curving road from the left edge down toward the lower middle
  const road = (pts, width) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#3a3634';
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(X(pts[0][0]), Y(pts[0][1]));
    g.bezierCurveTo(X(pts[1][0]), Y(pts[1][1]), X(pts[2][0]), Y(pts[2][1]), X(pts[3][0]), Y(pts[3][1]));
    g.stroke();
    g.strokeStyle = rgba('#8a8178', 0.35);
    g.lineWidth = width * 0.06;
    g.stroke();
  };
  road([[0.0, 0.475], [0.06, 0.47], [0.10, 0.50], [0.16, 0.545]], H * 0.022);
  road([[0.16, 0.545], [0.24, 0.60], [0.34, 0.62], [0.50, 0.625]], H * 0.026);
  // road continuing right, past the intersection
  road([[0.50, 0.625], [0.62, 0.63], [0.72, 0.63], [0.84, 0.62]], H * 0.022);

  // cars and headlights on the road
  const car = (u, v, s, lights) => {
    g.fillStyle = '#1a1819';
    g.beginPath();
    g.roundRect ? g.roundRect(X(u), Y(v), 0.028 * s * W, 0.011 * s * H, 3) : g.rect(X(u), Y(v), 0.028 * s * W, 0.011 * s * H);
    g.fill();
    if (lights) {
      for (const dx of [0.002, 0.023]) {
        g.fillStyle = '#fff6dc';
        g.shadowColor = '#fff1c0';
        g.shadowBlur = 10;
        g.beginPath();
        g.arc(X(u + dx * s), Y(v + 0.006 * s), 0.0022 * s * W, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
      }
    }
  };
  car(0.50, 0.612, 1.0, false);
  car(0.60, 0.616, 0.9, true);
  car(0.36, 0.612, 0.8, true);

  // intersection with two small glowing green traffic signals
  const signal = (u, v) => {
    g.strokeStyle = '#15140f';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(X(u), Y(v + 0.035));
    g.lineTo(X(u), Y(v));
    g.stroke();
    g.fillStyle = '#1b1d18';
    g.fillRect(X(u) - 4, Y(v) - 10, 8, 20);
    g.fillStyle = '#3dff7a';
    g.shadowColor = '#3dff7a';
    g.shadowBlur = 14;
    g.beginPath();
    g.arc(X(u), Y(v) + 5, 3.2, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
  };
  signal(0.452, 0.565);
  signal(0.515, 0.558);

  // street lamps along the road
  for (const [u, v] of [[0.27, 0.585], [0.40, 0.60], [0.70, 0.60], [0.12, 0.50]]) {
    g.strokeStyle = '#1a1816';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(X(u), Y(v + 0.03));
    g.lineTo(X(u), Y(v));
    g.stroke();
    g.fillStyle = '#ffe2a0';
    g.shadowColor = '#ffc86a';
    g.shadowBlur = 16;
    g.beginPath();
    g.arc(X(u), Y(v), 3, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
  }

  // right-of-center houses below the hillside (photo 2 right side)
  house(0.66, 0.50, 0.09, 0.05, '#4b4336', '#3b352b');
  house(0.76, 0.535, 0.08, 0.06, '#3a342c', '#2e2923');
  house(0.56, 0.565, 0.10, 0.06, '#2c2826', '#231f1e');
  house(0.62, 0.665, 0.17, 0.10, '#3b3a2e', '#2c2b22');
  house(0.80, 0.70, 0.20, 0.12, '#2a2b26', '#1f201c');
  // pale siding on the lower right house
  g.fillStyle = rgba('#6d6a55', 0.35);
  g.fillRect(X(0.63), Y(0.675), X(0.15), Y(0.08));

  // 8. Twinkling warm neighborhood lights scattered across the valley
  for (let i = 0; i < 150; i++) {
    const u = rand() * 0.86, v = horizon + 0.04 + Math.pow(rand(), 1.4) * 0.34;
    if (u > 0.7 && v < 0.5) continue;
    const r = 1.0 + rand() * 2.2;
    const warm = rand() < 0.8 ? '#ffc460' : '#fff1cc';
    g.fillStyle = warm;
    g.shadowColor = '#ffb347';
    g.shadowBlur = 8 + rand() * 8;
    g.globalAlpha = 0.65 + rand() * 0.35;
    g.beginPath();
    g.arc(X(u), Y(v), r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  g.shadowBlur = 0;

  // 9. Right hillside: dark tree mass rising from mid-right to the top-right edge
  const hillTop = (u) => {
    // silhouette line of the hillside trees, higher toward the right edge
    const t = Math.max(0, (u - 0.66) / 0.34);
    return 0.47 - Math.pow(t, 0.85) * 0.19 + Math.sin(u * 60) * 0.006;
  };
  const treeBlob = (cx, cy, r, tone) => {
    g.fillStyle = tone;
    g.beginPath();
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = r * (0.78 + rand() * 0.4);
      const px = X(cx) + Math.cos(a) * rr * W * 0.8;
      const py = Y(cy) + Math.sin(a) * rr * H * 1.1;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
  };
  // base mass of the hill
  g.fillStyle = '#15180f';
  g.beginPath();
  g.moveTo(X(0.66), H);
  g.lineTo(X(0.66), Y(0.47));
  for (let u = 0.66; u <= 1.001; u += 0.005) g.lineTo(X(u), Y(hillTop(u)));
  g.lineTo(W, H);
  g.closePath();
  g.fill();
  // eucalyptus / pine crowns along and inside the slope
  for (let i = 0; i < 70; i++) {
    const u = 0.67 + rand() * 0.34;
    const top = hillTop(u);
    const v = top + rand() * 0.22;
    const r = 0.018 + rand() * 0.03;
    treeBlob(u, v - (rand() < 0.3 ? 0.012 : 0), r, rand() < 0.5 ? '#10130c' : '#1a1e13');
  }
  // tall conifer tips poking into the sky on the upper right
  for (let i = 0; i < 9; i++) {
    const u = 0.80 + rand() * 0.19;
    const top = hillTop(u);
    const hgt = 0.03 + rand() * 0.05;
    g.fillStyle = '#0e110b';
    g.beginPath();
    g.moveTo(X(u), Y(top - hgt));
    g.lineTo(X(u - 0.012), Y(top + 0.02));
    g.lineTo(X(u + 0.012), Y(top + 0.02));
    g.closePath();
    g.fill();
  }
  // faint warm rim light on the hill's sky edge
  g.strokeStyle = rgba('#c98a4a', 0.25);
  g.lineWidth = 2;
  g.beginPath();
  for (let u = 0.66; u <= 1.001; u += 0.005) {
    const y = Y(hillTop(u));
    if (u === 0.66) g.moveTo(X(u), y); else g.lineTo(X(u), y);
  }
  g.stroke();

  // 10. Foreground: dark bushes and rooftops at the bottom (photo 2 lower half)
  g.fillStyle = '#0d0e0b';
  g.beginPath();
  g.moveTo(X(0.18), H);
  g.lineTo(X(0.30), Y(0.80));
  g.lineTo(X(0.62), Y(0.765));
  g.lineTo(X(0.70), Y(0.80));
  g.lineTo(X(0.66), H);
  g.closePath();
  g.fill();
  for (let i = 0; i < 60; i++) {
    const u = rand() * 0.62, v = 0.74 + rand() * 0.26;
    if (u > 0.2 && u < 0.62 && v < 0.8) continue;
    treeBlob(u, v, 0.03 + rand() * 0.05, rand() < 0.5 ? '#0b0d08' : '#12150d');
  }
  for (let i = 0; i < 26; i++) {
    treeBlob(rand() * 0.2, 0.62 + rand() * 0.3, 0.03 + rand() * 0.04, '#0c0d0a');
  }
  // foreground roof at lower right
  g.fillStyle = '#0e0f0d';
  g.beginPath();
  g.moveTo(X(0.66), Y(0.86));
  g.lineTo(X(0.84), Y(0.80));
  g.lineTo(W, Y(0.86));
  g.lineTo(W, H);
  g.lineTo(X(0.66), H);
  g.closePath();
  g.fill();
  const bottomFade = g.createLinearGradient(0, Y(0.86), 0, H);
  bottomFade.addColorStop(0, rgba('#050504', 0));
  bottomFade.addColorStop(1, rgba('#050504', 0.85));
  g.fillStyle = bottomFade;
  g.fillRect(0, Y(0.86), W, Y(0.14));

  // subtle film grain for a painterly finish
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 9;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  tex.name = 'berkeley-sunset-backdrop';
  return tex;
}

// ---------------------------------------------------------------- windows

function venetianBlinds(THREE, group, mats, wW, topY, bottomY, name, stacked) {
  const blinds = new THREE.Group();
  blinds.name = name;
  const head = new THREE.Mesh(new THREE.BoxGeometry(wW + inch(0.6), inch(1.6), inch(1.8)), mats.blind);
  head.position.set(0, topY + inch(0.8), 0);
  blinds.add(head);
  const slatH = inch(0.09), slatD = inch(1.6);
  const span = topY - bottomY;
  const n = stacked ? 22 : Math.max(6, Math.round(span / inch(1.15)));
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(wW - inch(0.6), slatH, slatD), mats.blind, n);
  slats.name = name + '-slats';
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(stacked ? 0.05 : 0.42, 0, 0));
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    const y = stacked ? topY - i * inch(0.16) : topY - (i / (n - 1)) * span;
    m4.compose(new THREE.Vector3(0, y, 0), q, one);
    slats.setMatrixAt(i, m4);
  }
  slats.castShadow = true;
  blinds.add(slats);
  // bottom rail
  const railY = stacked ? topY - n * inch(0.16) : bottomY - inch(0.4);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(wW - inch(0.4), inch(0.45), inch(1.7)), mats.blind);
  rail.position.set(0, railY, 0);
  blinds.add(rail);
  // ladder cords
  const cordLen = topY - railY;
  for (const cx of [-wW * 0.3, wW * 0.3]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, cordLen, 5), mats.cord);
    cord.position.set(cx, railY + cordLen / 2, inch(0.1));
    blinds.add(cord);
  }
  if (!stacked) {
    const pullLen = cordLen + inch(8);
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, pullLen, 5), mats.cord);
    pull.position.set(wW * 0.42, topY - pullLen / 2, inch(0.95));
    blinds.add(pull);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(inch(0.3), inch(1.1), 6), mats.cord);
    tassel.rotation.x = Math.PI;
    tassel.position.set(wW * 0.42, topY - pullLen - inch(0.4), inch(0.95));
    blinds.add(tassel);
  }
  group.add(blinds);
  return blinds;
}

function doubleHungWindow(THREE, mats, wW, wH, sillY, blindsMode, name) {
  const w = new THREE.Group();
  w.name = name;
  const tw = inch(3.0), td = inch(0.9);
  const top = sillY + wH;
  const box = (bw, bh, bd, mat, x, y, z, n) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(x, y, z);
    m.name = n;
    m.castShadow = true;
    m.receiveShadow = true;
    w.add(m);
    return m;
  };
  // outer casing
  box(wW + tw * 2, tw, td, mats.trim, 0, top + tw / 2, inch(0.45), name + '-casing-head');
  box(tw, wH + tw, td, mats.trim, -wW / 2 - tw / 2, sillY + wH / 2 - tw / 2, inch(0.45), name + '-casing-left');
  box(tw, wH + tw, td, mats.trim, wW / 2 + tw / 2, sillY + wH / 2 - tw / 2, inch(0.45), name + '-casing-right');
  // sill with a small apron below
  box(wW + tw * 2 + inch(1.4), inch(1.25), inch(2.8), mats.trim, 0, sillY - inch(0.62), inch(1.4), name + '-sill');
  box(wW + tw * 2, inch(2.4), inch(0.6), mats.trim, 0, sillY - inch(2.45), inch(0.3), name + '-apron');

  // jamb liner
  const jd = inch(3.2);
  box(inch(0.7), wH, jd, mats.trim, -wW / 2 + inch(0.35), sillY + wH / 2, -jd / 2 + inch(0.9), name + '-jamb-left');
  box(inch(0.7), wH, jd, mats.trim, wW / 2 - inch(0.35), sillY + wH / 2, -jd / 2 + inch(0.9), name + '-jamb-right');

  // two sashes: upper sash sits slightly further outside, lower sash inside
  const sashT = inch(1.9);
  const mid = sillY + wH / 2;
  const sash = (y0, y1, z, tag) => {
    const h = y1 - y0, cy = (y0 + y1) / 2;
    box(wW, sashT, inch(1.3), mats.trim, 0, y1 - sashT / 2, z, name + '-' + tag + '-rail-top');
    box(wW, sashT, inch(1.3), mats.trim, 0, y0 + sashT / 2, z, name + '-' + tag + '-rail-bottom');
    box(sashT, h, inch(1.3), mats.trim, -wW / 2 + sashT / 2, cy, z, name + '-' + tag + '-stile-left');
    box(sashT, h, inch(1.3), mats.trim, wW / 2 - sashT / 2, cy, z, name + '-' + tag + '-stile-right');
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(wW - sashT * 2, h - sashT * 2), mats.glass);
    pane.position.set(0, cy, z);
    pane.name = name + '-' + tag + '-glass';
    pane.renderOrder = 2;
    w.add(pane);
  };
  sash(mid - inch(0.2), top, -inch(0.9), 'upper');
  sash(sillY, mid + inch(0.9), inch(0.1), 'lower');
  // meeting rail where the sashes overlap, slightly thicker and proud
  box(wW + inch(0.2), inch(1.5), inch(2.4), mats.trim, 0, mid + inch(0.35), -inch(0.3), name + '-meeting-rail');
  // sash lift on the lower sash
  box(inch(3.2), inch(0.35), inch(0.5), mats.trim, 0, sillY + sashT + inch(0.3), inch(0.85), name + '-sash-lift');

  // blinds hang just inside the room, in front of the sashes
  const blindsZ = inch(1.9);
  if (blindsMode === 'raised') {
    const b = venetianBlinds(THREE, w, mats, wW, top - inch(0.4), top - inch(4.2), name + '-blinds-raised', true);
    b.position.z = blindsZ;
  } else if (blindsMode === 'half') {
    const b = venetianBlinds(THREE, w, mats, wW, top - inch(0.4), mid + inch(0.6), name + '-blinds-half', false);
    b.position.z = blindsZ;
  }
  return w;
}

/**
 * Twin side-by-side white-trimmed double-hung windows with the Berkeley sunset behind them.
 * opts:
 *   texture        reuse a texture from createSunsetBackdropTexture
 *   pendants       include the pair of clear-glass globe pendants (default true)
 *   glow           add warm sunset light into the room (default true)
 *   backdropDepth  how far behind the wall plane the backdrop sits (default 0.62)
 *   backdropWidth / backdropHeight  size of the backdrop plane
 *   animateLights  twinkle the neighborhood lights via returned animate() (default true)
 */
export function createTwinSunsetWindows(THREE, opts = {}) {
  const L = { ...WINDOW_VIEW_LAYOUT, ...(opts.layout || {}) };
  const group = new THREE.Group();
  group.name = 'twin-sunset-windows';

  const mats = {
    trim: new THREE.MeshStandardMaterial({ color: '#f2f0ec', roughness: 0.42, metalness: 0.02 }),
    blind: new THREE.MeshStandardMaterial({ color: '#f6f4ef', roughness: 0.5 }),
    cord: new THREE.MeshStandardMaterial({ color: '#e7e2d8', roughness: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16,
      depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05, reflectivity: 0.6,
      side: THREE.DoubleSide,
    }),
    cordDark: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.6 }),
    socket: new THREE.MeshStandardMaterial({ color: '#1c1c1f', roughness: 0.45, metalness: 0.3 }),
  };

  const wW = L.windowWidth, wH = L.windowHeight, sillY = L.sillY;
  const offset = L.pierWidth / 2 + wW / 2 + inch(3);

  // viewer's left window (local -X): blinds raised to the top
  const left = doubleHungWindow(THREE, mats, wW, wH, sillY, 'raised', 'sunset-window-left');
  left.position.x = -offset;
  group.add(left);
  // viewer's right window (local +X): Venetian blinds pulled halfway down
  const right = doubleHungWindow(THREE, mats, wW, wH, sillY, 'half', 'sunset-window-right');
  right.position.x = offset;
  group.add(right);

  // center pier / mullion between the two windows
  const totalW = offset * 2 + wW + inch(6);
  const pier = new THREE.Mesh(new THREE.BoxGeometry(L.pierWidth, wH + inch(6), inch(0.9)), mats.trim);
  pier.position.set(0, sillY + wH / 2, inch(0.45));
  pier.name = 'sunset-window-pier';
  group.add(pier);

  // continuous sill board across both windows and the pier
  const sill = new THREE.Mesh(new THREE.BoxGeometry(totalW + inch(1.4), inch(1.25), inch(2.8)), mats.trim);
  sill.position.set(0, sillY - inch(0.62), inch(1.4));
  sill.name = 'sunset-window-sill-continuous';
  group.add(sill);

  // sunset backdrop, recessed behind the wall
  const texture = opts.texture || createSunsetBackdropTexture(THREE, opts.textureOptions || {});
  const depth = opts.backdropDepth ?? 0.62;
  const bw = opts.backdropWidth ?? totalW + 1.2;
  const bh = opts.backdropHeight ?? 2.5;
  const backdropMat = new THREE.MeshStandardMaterial({
    map: texture, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: opts.emissiveIntensity ?? 0.85,
    roughness: 1, metalness: 0, toneMapped: false, side: THREE.DoubleSide,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), backdropMat);
  backdrop.position.set(0, 0.25 + bh / 2, -depth);
  backdrop.name = 'sunset-backdrop';
  group.add(backdrop);

  // dark reveal box around the recess so gaps beside the backdrop read as shadowed wall cavity
  const revealMat = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.95, side: THREE.DoubleSide });
  const reveal = (w, h, x, y, z, ry, rx) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), revealMat);
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, 0);
    group.add(m);
  };
  reveal(depth, bh, -bw / 2, 0.25 + bh / 2, -depth / 2, Math.PI / 2);
  reveal(depth, bh, bw / 2, 0.25 + bh / 2, -depth / 2, Math.PI / 2);
  reveal(bw, depth, 0, 0.25 + bh, -depth / 2, 0, Math.PI / 2);
  reveal(bw, depth, 0, 0.25, -depth / 2, 0, Math.PI / 2);

  // warm sunset glow spilling into the room
  let sunLight = null;
  if (opts.glow !== false) {
    sunLight = new THREE.PointLight('#ffae5c', opts.glowIntensity ?? 4.2, 6.5, 1.7);
    sunLight.position.set(0, sillY + wH * 0.45, inch(10));
    sunLight.name = 'sunset-glow';
    group.add(sunLight);
  }

  // pair of clear-glass globe pendants on dark cords, hung in front of the pier
  const bulbs = [];
  if (opts.pendants !== false) {
    const pend = new THREE.Group();
    pend.name = 'sunset-window-globe-pendants';
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#f4f7f8', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.28,
      transmission: 0.85, thickness: 0.01, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide,
    });
    const filMat = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb45a', emissiveIntensity: 1.6 });
    const drops = [[inch(1.2), sillY + wH * 0.86], [-inch(1.0), sillY + wH * 0.66]];
    for (const [dx, by] of drops) {
      const cordLen = L.ceilingY - by;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, cordLen, 6), mats.cordDark);
      cord.position.set(dx, by + cordLen / 2, inch(3.2));
      pend.add(cord);
      const r = inch(2.3);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), glassMat);
      globe.position.set(dx, by - r, inch(3.2));
      globe.renderOrder = 3;
      pend.add(globe);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(inch(0.45), inch(0.55), inch(0.9), 10), mats.socket);
      cap.position.set(dx, by + inch(0.2), inch(3.2));
      pend.add(cap);
      const fil = new THREE.Mesh(new THREE.SphereGeometry(inch(0.45), 10, 8), filMat);
      fil.position.copy(globe.position);
      pend.add(fil);
      bulbs.push(fil);
    }
    group.add(pend);
  }

  const baseEmissive = backdropMat.emissiveIntensity;
  const animate = (timeSec) => {
    if (opts.animateLights === false) return;
    backdropMat.emissiveIntensity = baseEmissive * (1 + Math.sin(timeSec * 0.7) * 0.015);
  };

  group.userData.sunsetBackdropMesh = backdrop;
  group.userData.sunsetTexture = texture;
  return { group, animate, backdrop, texture, sunLight, materials: mats, layout: L, totalWidth: totalW };
}

export default createTwinSunsetWindows;
