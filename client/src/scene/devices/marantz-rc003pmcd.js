// Marantz RC003PMCD remote controller
// Pure browser ES module, zero imports (THREE is passed in).
// Units: ~0.52 long (Z) x 0.125 wide (X) x ~0.055 tall incl. buttons (Y).
// Rests flat on y = 0, centered in X/Z. Power end at -Z, branding end at +Z.
// Layout follows Isaac's photos (viewed with the power end at the top):
//   POWER (left) ... CD, NET ... AMP POWER (right).

export const DEVICE_META = {
  id: 'marantz-rc003pmcd',
  name: 'Marantz RC003PMCD Remote',
  category: 'remote',
  brand: 'Marantz',
  model: 'RC003PMCD',
};

export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'marantz-rc003pmcd';

  const HAS_DOM = typeof document !== 'undefined';
  function canvas(w, h) {
    if (!HAS_DOM) return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function texFrom(c, srgb = true) {
    if (!c) return null;
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // ---------------- dimensions (model units) ----------------
  const U = 0.52 / 215;               // units per mm
  const LEN = 215 * U;                // 0.52
  const WID = 50 * U;                 // ~0.121
  const HZ = LEN / 2, HX = WID / 2;
  const CORNER = 7.5 * U;

  const Y_RIM_BOT = 0.0305;
  const Y_RIM_TOP = 0.0462;
  const Y_FACE = 0.0444;
  const BTN_TOP_H = 0.0062;

  // ---------------- geometry helpers ----------------
  function rrShape(hx, hz, r, PathCtor) {
    const s = new PathCtor();
    r = Math.min(r, hx * 0.98, hz * 0.98);
    s.moveTo(-hx + r, -hz);
    s.lineTo(hx - r, -hz);
    s.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0, false);
    s.lineTo(hx, hz - r);
    s.absarc(hx - r, hz - r, r, 0, Math.PI / 2, false);
    s.lineTo(-hx + r, hz);
    s.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-hx, -hz + r);
    s.absarc(-hx + r, -hz + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  }
  // rounded rectangle outline in XZ plane -> list of [x,z]
  function outline(hx, hz, r, n = 10) {
    const pts = [];
    const corners = [
      [hx - r, hz - r, 0],
      [-hx + r, hz - r, Math.PI / 2],
      [-hx + r, -hz + r, Math.PI],
      [hx - r, -hz + r, Math.PI * 1.5],
    ];
    for (const [cx, cz, a0] of corners) {
      for (let i = 0; i <= n; i++) {
        const a = a0 + (Math.PI / 2) * (i / n);
        pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
      }
    }
    return pts;
  }

  // Loft a closed shell through rings; each ring: {hx, hz, r, y}
  function loft(rings, capBottom = true, capTop = true) {
    const loops = rings.map(rg => outline(rg.hx, rg.hz, rg.r));
    const N = loops[0].length;
    const pos = [], idx = [];
    loops.forEach((lp, k) => {
      for (let i = 0; i < N; i++) pos.push(lp[i][0], rings[k].y, lp[i][1]);
    });
    for (let k = 0; k < rings.length - 1; k++) {
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        const a = k * N + i, b = k * N + j, c = (k + 1) * N + j, d = (k + 1) * N + i;
        idx.push(a, d, c, a, c, b);
      }
    }
    if (capBottom) {
      const base = pos.length / 3;
      pos.push(0, rings[0].y, 0);
      for (let i = 0; i < N; i++) pos.push(loops[0][i][0], rings[0].y, loops[0][i][1]);
      for (let i = 0; i < N; i++) idx.push(base, base + 1 + ((i + 1) % N), base + 1 + i);
    }
    if (capTop) {
      const k = rings.length - 1;
      const base = pos.length / 3;
      pos.push(0, rings[k].y, 0);
      for (let i = 0; i < N; i++) pos.push(loops[k][i][0], rings[k].y, loops[k][i][1]);
      for (let i = 0; i < N; i++) idx.push(base, base + 1 + i, base + 1 + ((i + 1) % N));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // Flat shape lying in XZ, facing up, with UVs mapped over its bounding box
  function flatShape(shape, y, uvW, uvH) {
    const g = new THREE.ShapeGeometry(shape, 12);
    g.rotateX(-Math.PI / 2);
    g.translate(0, y, 0);
    if (uvW) {
      const p = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      for (let i = 0; i < p.count; i++) {
        uv.setXY(i, p.getX(i) / uvW + 0.5, 0.5 - p.getZ(i) / uvH);
      }
    }
    return g;
  }

  function mesh(geo, mat, name) {
    const m = new THREE.Mesh(geo, mat);
    if (name) m.name = name;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  }

  // ---------------- environment for metals ----------------
  const envTex = (() => {
    const c = canvas(512, 256);
    if (!c) return null;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.35, '#c9ced6');
    grd.addColorStop(0.5, '#4a4e55'); grd.addColorStop(0.7, '#6b655d'); grd.addColorStop(1, '#2a2826');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(60, 20, 120, 60); g.fillRect(330, 30, 70, 70);
    g.fillStyle = 'rgba(20,20,24,0.7)'; g.fillRect(230, 60, 30, 60);
    const t = texFrom(c); t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
  })();

  // ---------------- materials ----------------
  const lowerMat = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.78, metalness: 0.05 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd6d8da, roughness: 0.3, metalness: 0.92, envMap: envTex, envMapIntensity: 1.1 });
  const chromeRingMat = new THREE.MeshStandardMaterial({ color: 0xc9cccf, roughness: 0.22, metalness: 0.95, envMap: envTex, envMapIntensity: 1.2 });
  const irMat = new THREE.MeshPhysicalMaterial({ color: 0x2c1a22, roughness: 0.06, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.05 });
  const lightBtnMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.0 });
  const darkBtnMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.05 });
  const redBtnMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.0 });
  const dpadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.0 });
  const decalMatBase = { transparent: true, depthWrite: false, roughness: 0.45, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

  // ---------------- lower shell (tapered) ----------------
  const lower = loft([
    { hx: HX - 4.6 * U, hz: HZ - 5.2 * U, r: CORNER - 3.2 * U, y: 0.0 },
    { hx: HX - 4.2 * U, hz: HZ - 4.7 * U, r: CORNER - 2.9 * U, y: 0.0012 },
    { hx: HX - 2.4 * U, hz: HZ - 2.6 * U, r: CORNER - 1.6 * U, y: 0.012 },
    { hx: HX - 0.9 * U, hz: HZ - 1.0 * U, r: CORNER - 0.6 * U, y: 0.0245 },
    { hx: HX - 0.35 * U, hz: HZ - 0.4 * U, r: CORNER - 0.25 * U, y: 0.0300 },
    { hx: HX - 0.35 * U, hz: HZ - 0.4 * U, r: CORNER - 0.25 * U, y: 0.0345 },
  ], true, true);
  mesh(lower, lowerMat, 'lower-shell');

  // ---------------- silver outer rim ----------------
  // outer wall + top lip (ring between outer edge and faceplate)
  const rimOuter = loft([
    { hx: HX, hz: HZ, r: CORNER, y: Y_RIM_BOT },
    { hx: HX, hz: HZ, r: CORNER, y: Y_RIM_TOP - 0.0012 },
    { hx: HX - 0.45 * U, hz: HZ - 0.45 * U, r: CORNER - 0.4 * U, y: Y_RIM_TOP },
  ], false, false);
  mesh(rimOuter, silverMat, 'silver-rim-outer');

  const FACE_INSET = 1.7 * U;
  const fHX = HX - FACE_INSET, fHZ = HZ - FACE_INSET, fR = CORNER - FACE_INSET * 0.8;
  // top lip of rim: ring shape
  {
    const outer = rrShape(HX - 0.45 * U, HZ - 0.45 * U, CORNER - 0.4 * U, THREE.Shape);
    const hole = rrShape(fHX + 0.15 * U, fHZ + 0.15 * U, fR, THREE.Path);
    outer.holes.push(hole);
    const g = new THREE.ShapeGeometry(outer, 12);
    g.rotateX(-Math.PI / 2);
    g.translate(0, Y_RIM_TOP, 0);
    mesh(g, silverMat, 'silver-rim-lip');
  }
  // inner wall of rim down to faceplate
  {
    const wall = loft([
      { hx: fHX + 0.15 * U, hz: fHZ + 0.15 * U, r: fR, y: Y_FACE - 0.0005 },
      { hx: fHX + 0.15 * U, hz: fHZ + 0.15 * U, r: fR, y: Y_RIM_TOP },
    ], false, false);
    mesh(wall, silverMat, 'silver-rim-inner');
  }

  // ---------------- IR window on front (-Z) nose ----------------
  {
    const g = new THREE.BoxGeometry(16 * U, 0.0068, 0.0022);
    const m = mesh(g, irMat, 'ir-window');
    m.position.set(0, 0.0205, -(HZ - 1.35 * U) - 0.0009); // sit just proud of the sloped nose
    m.rotation.x = -0.13;
  }

  // =========================================================
  // Faceplate artwork (brushed aluminium + silkscreen)
  // =========================================================
  const TW = 1024, TH = Math.round(1024 * (fHZ / fHX));
  // face coordinate helpers: mm -> canvas px. x in mm from centre (-23..23), z in mm from centre (-105.8..105.8)
  const fWmm = (fHX / U) * 2, fLmm = (fHZ / U) * 2;
  const px = (xmm) => (xmm / fWmm + 0.5) * TW;
  const py = (zmm) => (zmm / fLmm + 0.5) * TH;
  const ps = TW / fWmm; // px per mm

  // Button layout in mm. z measured from face centre, - toward power end.
  const COL = [-15.2, 0.0, 15.2];
  const B = []; // {kind, x, z, w, h, label, ...}
  const add = (o) => { B.push(o); return o; };

  // rows
  const Z = {
    power: -97.5,
    tuner: -86.8,
    in1: -78.0,
    in2: -69.3,
    tr1: -58.0,
    tr2: -49.6,
    vol1: -36.5,
    vol2: -24.2,
    time: -5.6,
    dpad: 5.6,
    prog: 21.0,
    n1: 30.3,
    n2: 39.6,
    n3: 48.8,
    n4: 58.1,
    fn: 67.4,
  };

  // power row
  add({ kind: 'round', color: 'red', x: -16.4, z: Z.power, r: 4.6, icon: 'power', iconColor: '#1a1a1a' });
  add({ kind: 'round', color: 'red', x: 16.4, z: Z.power, r: 4.6, icon: 'power', iconColor: '#1a1a1a' });
  add({ kind: 'pill', color: 'light', x: -5.3, z: Z.power + 0.3, w: 12.4, h: 6.2, label: 'CD', fs: 2.6 });
  add({ kind: 'pill', color: 'light', x: 5.6, z: Z.power + 0.3, w: 12.4, h: 6.2, label: 'NET', fs: 2.6 });

  // tuner
  add({ kind: 'pill', color: 'light', x: COL[0], z: Z.tuner, w: 13.0, h: 7.2, label: 'TUNER', fs: 2.5 });
  add({ kind: 'pill', color: 'dark', x: -0.6, z: Z.tuner, w: 12.4, h: 6.6, icon: 'down', iconColor: '#e8e8e8' });
  add({ kind: 'pill', color: 'dark', x: 14.2, z: Z.tuner, w: 12.4, h: 6.6, icon: 'up', iconColor: '#e8e8e8' });

  // inputs
  add({ kind: 'pill', color: 'light', x: COL[0], z: Z.in1, w: 13.0, h: 7.2, label: 'CD', fs: 2.6 });
  add({ kind: 'pill', color: 'light', x: COL[1], z: Z.in1, w: 13.0, h: 7.2, label: 'RECORDER', fs: 2.1 });
  add({ kind: 'pill', color: 'light', x: COL[2], z: Z.in1, w: 13.0, h: 7.2, label: 'NETWORK', fs: 2.1 });
  add({ kind: 'pill', color: 'light', x: COL[0], z: Z.in2, w: 13.0, h: 7.2, label: 'PHONO', fs: 2.4 });
  add({ kind: 'pill', color: 'light', x: COL[1], z: Z.in2, w: 13.0, h: 7.2, label: 'COAXIAL', fs: 2.1 });
  add({ kind: 'pill', color: 'light', x: COL[2], z: Z.in2, w: 13.0, h: 7.2, label: 'OPTICAL', fs: 2.1 });

  // transport
  add({ kind: 'pill', color: 'light', x: COL[0], z: Z.tr1, w: 13.0, h: 7.0, icon: 'prev', iconColor: '#3a3a3a' });
  add({ kind: 'pill', color: 'dark', x: COL[1], z: Z.tr1, w: 12.6, h: 6.8, label: 'MODE', fs: 2.3, labelColor: '#eeeeee' });
  add({ kind: 'pill', color: 'light', x: COL[2], z: Z.tr1, w: 13.0, h: 7.0, icon: 'next', iconColor: '#3a3a3a' });
  add({ kind: 'pill', color: 'light', x: COL[0], z: Z.tr2, w: 13.0, h: 7.0, icon: 'stop', iconColor: '#3a3a3a' });
  add({ kind: 'pill', color: 'light', x: COL[1], z: Z.tr2, w: 13.0, h: 7.0, icon: 'play', iconColor: '#3a3a3a' });
  add({ kind: 'pill', color: 'light', x: COL[2], z: Z.tr2, w: 13.0, h: 7.0, icon: 'pause', iconColor: '#3a3a3a' });

  // volume / source
  add({ kind: 'round', color: 'light', x: COL[0], z: Z.vol1, r: 6.0, label: 'INPUT', fs: 2.3 });
  add({ kind: 'round', color: 'light', x: COL[1], z: Z.vol1, r: 4.2, ring: true });
  add({ kind: 'round', color: 'light', x: COL[2], z: Z.vol1, r: 6.0, icon: 'up', iconColor: '#555555', ring: true });
  add({ kind: 'round', color: 'light', x: COL[0], z: Z.vol2, r: 6.0, label: 'INFO', fs: 2.3 });
  add({ kind: 'round', color: 'light', x: COL[1], z: Z.vol2, r: 4.2, icon: 'mute', iconColor: '#555555', ring: true });
  add({ kind: 'round', color: 'light', x: COL[2], z: Z.vol2, r: 6.0, icon: 'down', iconColor: '#555555', ring: true });

  // time / q.replay
  add({ kind: 'round', color: 'light', x: -16.2, z: Z.time, r: 4.1, label: 'TIME', fs: 2.0 });
  add({ kind: 'round', color: 'light', x: 16.2, z: Z.time, r: 4.1, icon: 'qreplay', iconColor: '#444444' });

  // prog / setup
  add({ kind: 'round', color: 'light', x: -16.2, z: Z.prog, r: 4.1, label: 'PROG', fs: 2.0 });
  add({ kind: 'round', color: 'light', x: 16.2, z: Z.prog, r: 4.1, label: 'SETUP', fs: 1.9 });

  // numeric keypad
  const NK = [
    [Z.n1, [['1', ''], ['2', 'ABC'], ['3', 'DEF']]],
    [Z.n2, [['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO']]],
    [Z.n3, [['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ']]],
    [Z.n4, [['+10', 'a/A'], ['0', '␣'], ['CLEAR', '']]],
  ];
  const numCols = [-14.6, 0.0, 14.6];
  NK.forEach(([z, row]) => row.forEach(([lab], i) => {
    add({ kind: 'oval', color: 'dark', x: numCols[i], z, w: 12.2, h: 7.0, label: lab, fs: lab.length > 2 ? 2.3 : 3.4, labelColor: '#f2f2f2' });
  }));
  const fnRow = ['', 'shuffle', 'repeat', 'A-B'];
  fnRow.forEach((f, i) => add({ kind: 'oval', color: 'dark', x: [-16.0, -5.6, 5.2, 15.8][i], z: Z.fn, w: 9.4, h: 5.4, icon: f === 'shuffle' || f === 'repeat' ? f : null, label: f === 'A-B' ? 'A-B' : null, fs: 2.2, labelColor: '#f2f2f2', iconColor: '#f0f0f0' }));

  // ---------------- faceplate canvas ----------------
  const faceCanvas = canvas(TW, TH);
  if (faceCanvas) {
    const g = faceCanvas.getContext('2d');
    // base dark gunmetal
    g.fillStyle = '#232427'; g.fillRect(0, 0, TW, TH);
    // brushed streaks running along the length (vertical in canvas)
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 5200; i++) {
      const x = rnd() * TW;
      const y0 = rnd() * TH;
      const len = 30 + rnd() * 420;
      const light = rnd() > 0.5;
      const a = 0.025 + rnd() * 0.07;
      g.strokeStyle = light ? 'rgba(220,224,230,' + a + ')' : 'rgba(0,0,0,' + a * 1.3 + ')';
      g.lineWidth = 0.6 + rnd() * 1.4;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (rnd() - 0.5) * 1.5, y0 + len); g.stroke();
    }
    // fine long streaks
    for (let i = 0; i < 900; i++) {
      const x = rnd() * TW;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, TH); g.stroke();
    }
    // slight vignette toward edges
    const vg = g.createRadialGradient(TW / 2, TH / 2, TW * 0.3, TW / 2, TH / 2, TH * 0.55);
    vg.addColorStop(0, 'rgba(255,255,255,0.03)'); vg.addColorStop(1, 'rgba(0,0,0,0.18)');
    g.fillStyle = vg; g.fillRect(0, 0, TW, TH);

    const SILVER = '#c9cbcc', WHITE = '#e6e6e4', ORANGE = '#e08a2e', RED = '#e2564f';
    const font = (mm, weight = '500') => weight + ' ' + (mm * ps).toFixed(1) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
    function text(str, xmm, zmm, mm, color, weight = '500', spacing = 0, align = 'center') {
      g.font = font(mm, weight);
      g.fillStyle = color;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (!spacing) { g.textAlign = align; g.fillText(str, px(xmm), py(zmm)); return; }
      const chars = [...str];
      const widths = chars.map(c => g.measureText(c).width + spacing * ps);
      const total = widths.reduce((a, b) => a + b, 0) - spacing * ps;
      let x = px(xmm) - total / 2;
      g.textAlign = 'left';
      chars.forEach((c, i) => { g.fillText(c, x, py(zmm)); x += widths[i]; });
    }
    function line(x0, z0, x1, z1, color = SILVER, wmm = 0.22) {
      g.strokeStyle = color; g.lineWidth = wmm * ps; g.lineCap = 'round';
      g.beginPath(); g.moveTo(px(x0), py(z0)); g.lineTo(px(x1), py(z1)); g.stroke();
    }
    function rrect(x0, z0, x1, z1, rmm, color = SILVER, wmm = 0.22) {
      g.strokeStyle = color; g.lineWidth = wmm * ps;
      const X0 = px(x0), Y0 = py(z0), X1 = px(x1), Y1 = py(z1), r = rmm * ps;
      g.beginPath();
      g.moveTo(X0 + r, Y0); g.lineTo(X1 - r, Y0); g.arcTo(X1, Y0, X1, Y0 + r, r);
      g.lineTo(X1, Y1 - r); g.arcTo(X1, Y1, X1 - r, Y1, r);
      g.lineTo(X0 + r, Y1); g.arcTo(X0, Y1, X0, Y1 - r, r);
      g.lineTo(X0, Y0 + r); g.arcTo(X0, Y0, X0 + r, Y0, r);
      g.closePath(); g.stroke();
    }
    // recessed wells under buttons (dark shadow ring)
    for (const b of B) {
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.beginPath();
      if (b.kind === 'round') g.ellipse(px(b.x), py(b.z), (b.r + 0.7) * ps, (b.r + 0.7) * ps, 0, 0, Math.PI * 2);
      else {
        const w = (b.w / 2 + 0.7) * ps, h = (b.h / 2 + 0.7) * ps;
        g.ellipse(px(b.x), py(b.z), w, h, 0, 0, Math.PI * 2);
      }
      g.fill();
    }

    // --- power labels ---
    text('POWER', -16.4, Z.power - 6.6, 2.7, RED, '700', 0.15);
    text('AMP POWER', 15.6, Z.power - 6.6, 2.7, RED, '700', 0.15);
    text('REMOTE MODE', 0.2, Z.power - 4.2, 2.2, SILVER, '500', 0.1);
    line(-13.2, Z.power + 0.3, -11.9, Z.power + 0.3);
    line(11.9, Z.power + 0.3, 13.0, Z.power + 0.3);
    line(-5.3 + 6.2, Z.power + 0.3, 5.6 - 6.2, Z.power + 0.3);

    // --- tuner preset bracket ---
    text('TUNER PRESET', 6.8, Z.tuner - 5.6, 2.2, SILVER, '500', 0.08);
    {
      const top = Z.tuner - 5.6, bot = Z.tuner + 4.6;
      line(-8.2, top, 1.2, top); line(12.4, top, 21.0, top);
      line(-8.2, top, -8.2, bot - 1.5); line(21.0, top, 21.0, bot - 1.5);
      // rounded bottom corners
      g.strokeStyle = SILVER; g.lineWidth = 0.22 * ps;
      g.beginPath(); g.arc(px(-6.7), py(bot - 1.5), 1.5 * ps, Math.PI, Math.PI / 2, true); g.stroke();
      g.beginPath(); g.arc(px(19.5), py(bot - 1.5), 1.5 * ps, 0, Math.PI / 2, false); g.stroke();
      line(-6.7, bot, 19.5, bot);
      // outline around TUNER button
      rrect(COL[0] - 7.6, Z.tuner - 4.9, COL[0] + 7.6, Z.tuner + 4.9, 3.6);
    }

    // --- inputs box ---
    {
      const top = Z.in1 - 5.3, bot = Z.in2 + 5.2;
      rrect(-22.0, top, 22.0, bot, 2.6);
      // AMP label breaks bottom line
      g.fillStyle = '#232427'; g.fillRect(px(-4.2), py(bot) - 0.8 * ps, 8.4 * ps, 1.6 * ps);
      text('AMP', 0, bot, 2.2, SILVER, '500', 0.1);
    }

    // --- SOURCE DIRECT / VOLUME labels ---
    text('SOURCE DIRECT', 0, Z.vol1 - 7.4, 2.2, SILVER, '500', 0.08);
    line(5.0, Z.vol1, 8.4, Z.vol1);
    g.save();
    g.translate(px(COL[2] + 7.6), py((Z.vol1 + Z.vol2) / 2));
    g.rotate(-Math.PI / 2);
    g.font = font(2.1, '500'); g.fillStyle = SILVER; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('VOLUME', 0, 0);
    g.restore();

    // --- AMP favorites bracket ---
    {
      const top = Z.time - 6.4;
      text('AMP', 0, top, 2.1, SILVER, '500', 0.1);
      line(-21.8, top, -3.0, top); line(3.0, top, 21.8, top);
      line(-21.8, top, -21.8, Z.prog + 1.0); line(21.8, top, 21.8, Z.prog + 1.0);
      text('TOP MENU', -16.2, Z.time - 4.9, 1.9, ORANGE, '700', 0.05);
      text('CALL', 16.2, Z.time - 5.6, 1.8, ORANGE, '700', 0.05);
      text('FAVORITES', 16.2, Z.time - 3.9, 1.8, ORANGE, '700', 0.05);
    }
    text('Q.REPLAY', 16.2, Z.time + 5.4, 1.9, SILVER, '500', 0.05);
    text('ADD TO', -17.6, Z.prog - 6.5, 1.8, ORANGE, '700', 0.05);
    text('FAVORITES', -17.6, Z.prog - 4.8, 1.8, ORANGE, '700', 0.05);

    // --- keypad legends ---
    NK.forEach(([z, row], ri) => row.forEach(([lab, legend], i) => {
      if (!legend) return;
      if (legend === '␣') { // space symbol: small bracket
        const cx = numCols[i];
        line(cx - 1.4, z - 4.9, cx + 1.4, z - 4.9, SILVER, 0.25);
        line(cx - 1.4, z - 5.5, cx - 1.4, z - 4.9, SILVER, 0.25);
        line(cx + 1.4, z - 5.5, cx + 1.4, z - 4.9, SILVER, 0.25);
      } else text(legend, numCols[i], z - 5.1, 2.0, SILVER, '500', 0.08);
    }));
    text('DIMMER', -16.0, Z.fn - 4.4, 1.9, SILVER, '500', 0.05);
    text('RANDOM', -5.6, Z.fn - 4.4, 1.9, SILVER, '500', 0.05);
    text('SEARCH', 15.8, Z.fn - 4.4, 2.0, ORANGE, '700', 0.05);
    {
      const z = Z.fn + 4.2;
      line(0.0, z, 3.2, z); line(12.6, z, 21.6, z);
      text('REPEAT', 7.9, z, 1.9, SILVER, '500', 0.05);
    }

    // --- branding ---
    text('marantz', 0, 84.0, 5.6, WHITE, '700', 0.25);
    text('RC003PMCD', 0, 90.6, 3.0, '#d4d6d8', '500', 0.35);
  }
  const faceTex = texFrom(faceCanvas);
  const faceMat = new THREE.MeshStandardMaterial({ color: faceTex ? 0xffffff : 0x232427, map: faceTex, roughness: 0.42, metalness: 0.55, envMap: envTex, envMapIntensity: 0.5 });
  {
    const shape = rrShape(fHX, fHZ, fR, THREE.Shape);
    mesh(flatShape(shape, Y_FACE, fHX * 2, fHZ * 2), faceMat, 'faceplate');
  }

  // =========================================================
  // Buttons
  // =========================================================
  function stadiumShape(w, h) {
    // capsule elongated along X if w > h, else along Z (shape coords x, y)
    const s = new THREE.Shape();
    if (w >= h) {
      const r = h / 2, a = w / 2 - r;
      s.moveTo(-a, -r); s.lineTo(a, -r); s.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(-a, r); s.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    } else {
      const r = w / 2, a = h / 2 - r;
      s.moveTo(-r, -a); s.lineTo(r, -a); s.absarc(0, -a, r, 0, Math.PI, true);
      s.lineTo(-r, a); s.absarc(0, a, r, Math.PI, 0, true);
    }
    return s;
  }

  const colorTop = { light: '#d9d6c8', dark: '#2b2c2f', red: '#e5483f' };
  const colorSide = { light: 0xbdb9aa, dark: 0x1c1d1f, red: 0xb8322b };

  function buttonTopTexture(b) {
    const S = 256;
    const c = canvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');
    const wmm = b.kind === 'round' ? b.r * 2 : b.w;
    const hmm = b.kind === 'round' ? b.r * 2 : b.h;
    const sx = S / wmm, sy = S / hmm;
    // clip to shape
    g.save();
    g.beginPath();
    if (b.kind === 'round') g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    else {
      const r = Math.min(S / (wmm) * Math.min(wmm, hmm) / 2, S / 2);
      // rounded rect / capsule
      const rr = Math.min(wmm, hmm) / 2 * Math.min(sx, sy);
      g.moveTo(rr, 0); g.lineTo(S - rr, 0); g.arcTo(S, 0, S, rr, rr); g.lineTo(S, S - rr); g.arcTo(S, S, S - rr, S, rr);
      g.lineTo(rr, S); g.arcTo(0, S, 0, S - rr, rr); g.lineTo(0, rr); g.arcTo(0, 0, rr, 0, rr);
    }
    g.closePath(); g.clip();
    // base gradient (soft top highlight)
    const grd = g.createLinearGradient(0, 0, 0, S);
    const base = colorTop[b.color];
    grd.addColorStop(0, base); grd.addColorStop(1, base);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    const hl = g.createRadialGradient(S * 0.42, S * 0.35, S * 0.05, S * 0.5, S * 0.5, S * 0.7);
    hl.addColorStop(0, b.color === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.28)');
    hl.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = hl; g.fillRect(0, 0, S, S);

    const ink = b.labelColor || (b.color === 'dark' ? '#f0f0f0' : '#3a3a3a');
    if (b.label) {
      const fs = (b.fs || 2.4) * sy;
      g.font = '500 ' + fs.toFixed(1) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(b.label, S / 2, S / 2 + fs * 0.05);
    }
    if (b.icon) drawIcon(g, b.icon, S, b.iconColor || ink, Math.min(sx, sy));
    g.restore();
    return texFrom(c);
  }

  function tri(g, cx, cy, s, dir) {
    g.beginPath();
    if (dir === 'up') { g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.95, cy + s * 0.7); g.lineTo(cx - s * 0.95, cy + s * 0.7); }
    if (dir === 'down') { g.moveTo(cx, cy + s); g.lineTo(cx + s * 0.95, cy - s * 0.7); g.lineTo(cx - s * 0.95, cy - s * 0.7); }
    if (dir === 'left') { g.moveTo(cx - s, cy); g.lineTo(cx + s * 0.7, cy + s * 0.95); g.lineTo(cx + s * 0.7, cy - s * 0.95); }
    if (dir === 'right') { g.moveTo(cx + s, cy); g.lineTo(cx - s * 0.7, cy + s * 0.95); g.lineTo(cx - s * 0.7, cy - s * 0.95); }
    g.closePath(); g.fill();
  }

  function drawIcon(g, icon, S, color, pmm) {
    const c = S / 2;
    g.fillStyle = color; g.strokeStyle = color;
    const u = S / 10; // icon unit
    g.lineWidth = u * 0.55; g.lineCap = 'round';
    switch (icon) {
      case 'power': {
        g.beginPath(); g.arc(c, c + u * 0.3, u * 2.3, -Math.PI * 0.32, Math.PI * 1.32, false); g.stroke();
        g.beginPath(); g.moveTo(c, c - u * 2.9); g.lineTo(c, c - u * 0.2); g.stroke();
        break;
      }
      case 'up': tri(g, c, c, u * 2.0, 'up'); break;
      case 'down': tri(g, c, c, u * 2.0, 'down'); break;
      case 'play': tri(g, c + u * 0.3, c, u * 2.0, 'right'); break;
      case 'stop': g.fillRect(c - u * 1.5, c - u * 1.5, u * 3, u * 3); break;
      case 'pause': g.fillRect(c - u * 1.8, c - u * 1.7, u * 1.2, u * 3.4); g.fillRect(c + u * 0.6, c - u * 1.7, u * 1.2, u * 3.4); break;
      case 'prev':
        g.fillRect(c - u * 3.4, c - u * 1.6, u * 0.8, u * 3.2);
        tri(g, c - u * 1.0, c, u * 1.7, 'left'); tri(g, c + u * 1.8, c, u * 1.7, 'left'); break;
      case 'next':
        tri(g, c - u * 1.8, c, u * 1.7, 'right'); tri(g, c + u * 1.0, c, u * 1.7, 'right');
        g.fillRect(c + u * 2.6, c - u * 1.6, u * 0.8, u * 3.2); break;
      case 'mute': {
        g.beginPath(); g.moveTo(c - u * 3.2, c - u * 0.9); g.lineTo(c - u * 2.0, c - u * 0.9); g.lineTo(c - u * 0.6, c - u * 2.3);
        g.lineTo(c - u * 0.6, c + u * 2.3); g.lineTo(c - u * 2.0, c + u * 0.9); g.lineTo(c - u * 3.2, c + u * 0.9); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(c + u * 0.8, c - u * 1.5); g.lineTo(c + u * 3.4, c + u * 1.5); g.stroke();
        g.beginPath(); g.moveTo(c + u * 3.4, c - u * 1.5); g.lineTo(c + u * 0.8, c + u * 1.5); g.stroke();
        break;
      }
      case 'qreplay': { // curved arrow returning
        g.beginPath(); g.arc(c, c + u * 0.2, u * 2.3, Math.PI * 0.85, Math.PI * 2.1, false); g.stroke();
        tri(g, c - u * 2.2, c + u * 1.2, u * 1.1, 'down');
        g.beginPath(); g.arc(c + u * 1.2, c + u * 0.9, u * 0.7, 0, Math.PI * 2); g.fill();
        break;
      }
      case 'shuffle': {
        g.lineWidth = u * 0.6;
        g.beginPath(); g.moveTo(c - u * 3.2, c - u * 1.6); g.lineTo(c - u * 1.6, c - u * 1.6); g.lineTo(c + u * 1.8, c + u * 1.6); g.lineTo(c + u * 2.6, c + u * 1.6); g.stroke();
        g.beginPath(); g.moveTo(c - u * 3.2, c + u * 1.6); g.lineTo(c - u * 1.6, c + u * 1.6); g.lineTo(c + u * 1.8, c - u * 1.6); g.lineTo(c + u * 2.6, c - u * 1.6); g.stroke();
        tri(g, c + u * 3.0, c - u * 1.6, u * 1.0, 'right'); tri(g, c + u * 3.0, c + u * 1.6, u * 1.0, 'right');
        break;
      }
      case 'repeat': {
        g.lineWidth = u * 0.6;
        g.beginPath(); g.moveTo(c - u * 2.4, c + u * 1.4); g.lineTo(c - u * 2.4, c - u * 0.4);
        g.arc(c - u * 1.2, c - u * 0.4, u * 1.2, Math.PI, Math.PI * 1.5);
        g.lineTo(c + u * 2.2, c - u * 1.6); g.stroke();
        tri(g, c + u * 2.6, c - u * 1.6, u * 1.0, 'right');
        g.beginPath(); g.moveTo(c + u * 2.4, c - u * 1.0); g.lineTo(c + u * 2.4, c + u * 0.4);
        g.arc(c + u * 1.2, c + u * 0.4, u * 1.2, 0, Math.PI / 2);
        g.lineTo(c - u * 2.2, c + u * 1.6); g.stroke();
        tri(g, c - u * 2.6, c + u * 1.6, u * 1.0, 'left');
        break;
      }
    }
  }


  // Bake a label texture onto the upward-facing cap of a button geometry using a
  // second material group (the viewer forces castShadow on all meshes, so floating
  // decals would drop label shadows onto the button sides).
  function applyTopMaterial(geo, topMat, sideMat) {
    geo = geo.index ? geo : geo.toNonIndexed();
    if (!geo.index) {
      const n = geo.getAttribute('position').count;
      geo.setIndex(Array.from({ length: n }, (_, i) => i));
    }
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const spanX = bb.max.x - bb.min.x, spanZ = bb.max.z - bb.min.z;
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();
    const topTris = [], sideTris = [];
    const yTop = bb.max.y;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
      const isTop = pos.getY(a) > yTop - 0.0005 && pos.getY(b) > yTop - 0.0005 && pos.getY(c) > yTop - 0.0005;
      (isTop ? topTris : sideTris).push(a, b, c);
    }
    for (const v of topTris) {
      uv.setXY(v, (pos.getX(v) - bb.min.x) / spanX, 1 - (pos.getZ(v) - bb.min.z) / spanZ);
    }
    geo.setIndex(sideTris.concat(topTris));
    geo.clearGroups();
    geo.addGroup(0, sideTris.length, 0);
    geo.addGroup(sideTris.length, topTris.length, 1);
    return { geo, mats: [sideMat, topMat] };
  }

  const sideMats = {};
  function sideMat(color) {
    if (!sideMats[color]) sideMats[color] = new THREE.MeshStandardMaterial({ color: colorSide[color], roughness: 0.45, metalness: 0.02 });
    return sideMats[color];
  }

  for (const b of B) {
    const x = b.x * U, z = b.z * U;
    const hgt = b.color === 'red' ? BTN_TOP_H + 0.0012 : BTN_TOP_H;
    let geo;
    if (b.kind === 'round') {
      geo = new THREE.CylinderGeometry(b.r * U, (b.r + 0.25) * U, hgt, 40, 1);
    } else {
      const sh = stadiumShape(b.w * U, b.h * U);
      geo = new THREE.ExtrudeGeometry(sh, { depth: hgt, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 14 });
      geo.rotateX(-Math.PI / 2);
    }
    const t = buttonTopTexture(b);
    const topMat = new THREE.MeshStandardMaterial({ map: t, color: t ? 0xffffff : colorTop[b.color], roughness: 0.42, metalness: 0.0 });
    const res = applyTopMaterial(geo, topMat, sideMat(b.color));
    const yBase = b.kind === 'round' ? Y_FACE - 0.0008 + hgt / 2 : Y_FACE - 0.0008;
    const body = mesh(res.geo, res.mats, 'btn-' + (b.label || b.icon || b.kind));
    body.position.set(x, yBase, z);

    if (b.ring) {
      const rr = (b.r + 0.55) * U;
      const ring = mesh(new THREE.TorusGeometry(rr, 0.32 * U, 10, 48), chromeRingMat, 'btn-ring');
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, Y_FACE + 0.0004, z);
    }
  }

  // =========================================================
  // D-pad
  // =========================================================
  {
    const cx = 0, cz = Z.dpad * U;
    const Rout = 16.2 * U, Rin = 7.6 * U;
    const baseY = Y_FACE - 0.0006;
    // dark well
    const well = mesh(new THREE.CylinderGeometry(Rout + 1.4 * U, Rout + 1.4 * U, 0.0008, 64), new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.5 }), 'dpad-well');
    well.position.set(cx, Y_FACE + 0.0002, cz);
    // outer chrome ring
    const outer = mesh(new THREE.TorusGeometry(Rout + 0.9 * U, 0.42 * U, 12, 96), chromeRingMat, 'dpad-outer-ring');
    outer.rotation.x = Math.PI / 2; outer.position.set(cx, Y_FACE + 0.0012, cz);

    const segH = BTN_TOP_H - 0.0006;
    const gap = 0.16; // radians
    const dirs = [
      { a: Math.PI / 2, icon: 'up' },     // shape angle; +Y in shape -> -Z after rotateX(-90)
      { a: 0, icon: 'right' },
      { a: -Math.PI / 2, icon: 'down' },
      { a: Math.PI, icon: 'left' },
    ];
    for (const dd of dirs) {
      const a0 = dd.a - Math.PI / 4 + gap, a1 = dd.a + Math.PI / 4 - gap;
      const s = new THREE.Shape();
      s.absarc(0, 0, Rout, a0, a1, false);
      s.absarc(0, 0, Rin + 0.9 * U, a1, a0, true);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: segH, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 2, curveSegments: 24 });
      geo.rotateX(-Math.PI / 2);
      const m = mesh(geo, sideMat('light'), 'dpad-' + dd.icon);
      m.position.set(cx, baseY, cz);
      // decal
      const S = 256;
      const c = canvas(S, S);
      if (c) {
        const g = c.getContext('2d');
        g.fillStyle = colorTop.light; g.fillRect(0, 0, S, S);
        const hl = g.createRadialGradient(S * 0.45, S * 0.4, S * 0.05, S * 0.5, S * 0.5, S * 0.75);
        hl.addColorStop(0, 'rgba(255,255,255,0.25)'); hl.addColorStop(1, 'rgba(0,0,0,0.14)');
        g.fillStyle = hl; g.fillRect(0, 0, S, S);
        // place triangle toward outer edge
        const mid = (Rout + Rin) / 2 / U; // mm
        const span = (Rout * 2) / U; // mm across texture
        const k = S / span;
        const tx = S / 2 + Math.cos(dd.a) * mid * k;
        const ty = S / 2 - Math.sin(dd.a) * mid * k;
        tri(g, tx, ty, 1.9 * k, dd.icon);
        g.fillStyle = '#555';
      }
      // draw triangle after fill (redo properly)
      if (c) {
        const g = c.getContext('2d');
        const mid = (Rout + Rin) / 2 / U;
        const span = (Rout * 2) / U;
        const k = S / span;
        const tx = S / 2 + Math.cos(dd.a) * mid * k;
        const ty = S / 2 - Math.sin(dd.a) * mid * k;
        g.fillStyle = '#555555';
        tri(g, tx, ty, 1.9 * k, dd.icon);
      }
      const t = texFrom(c);
      const segTop = new THREE.MeshStandardMaterial({ map: t, color: t ? 0xffffff : colorTop.light, roughness: 0.42, metalness: 0.0 });
      const sres = applyTopMaterial(geo, segTop, sideMat('light'));
      m.geometry = sres.geo;
      m.material = sres.mats;
    }
    // inner chrome ring
    const inner = mesh(new THREE.TorusGeometry(Rin + 0.35 * U, 0.38 * U, 12, 72), chromeRingMat, 'dpad-inner-ring');
    inner.rotation.x = Math.PI / 2; inner.position.set(cx, Y_FACE + 0.0016, cz);
    // enter
    const er = Rin - 0.1 * U;
    const eh = BTN_TOP_H + 0.0004;
    const em = mesh(new THREE.CylinderGeometry(er, er + 0.2 * U, eh, 48), sideMat('light'), 'enter');
    em.position.set(cx, baseY, cz);
    const eb = { kind: 'round', color: 'light', r: Rin / U, label: 'ENTER', fs: 2.3 };
    const et = buttonTopTexture(eb);
    const enterTop = new THREE.MeshStandardMaterial({ map: et, color: et ? 0xffffff : colorTop.light, roughness: 0.42, metalness: 0.0 });
    {
      const eres = applyTopMaterial(em.geometry, enterTop, sideMat('light'));
      em.geometry = eres.geo;
      em.material = eres.mats;
    }
  }

  // Ensure the lowest point sits on y = 0
  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(group);
  if (isFinite(bb.min.y) && Math.abs(bb.min.y) > 1e-6) {
    group.children.forEach(ch => { ch.position.y -= bb.min.y; });
  }

  function animate(timeSec, isActive) {
    // static remote; nothing to animate
  }

  return { group, animate };
}
