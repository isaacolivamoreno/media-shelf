// Fender Starcaster electric guitar + Starcaster 15G practice amp, procedural Three.js model.
// Pure browser ES module, zero imports. Pass the THREE namespace to createStarcasterGuitarAndAmp(THREE).
// Real-world meters: 1 unit = 1 meter. Amp ~0.34m wide x 0.32m tall x 0.19m deep.
// Guitar ~0.99m long, standing on the floor and leaning back ~15 degrees against the wall / blinds.
// Axes: +Z front (amp grille and guitar face point to +Z), +Y up, y = 0 at the floor.
// The group origin sits at the center of the amp footprint on the floor.

export const DEVICE_META = {
  id: 'starcaster-guitar-amp',
  title: 'Fender Starcaster Guitar and Starcaster 15G Amp',
  brand: 'Fender / Starcaster',
  category: 'instrument',
  setupGroup: 'Listening Room',
  year: 2026,
  subFormat: 'Electric Guitar and Practice Amp',
  notes: 'Gloss black Strat-style Starcaster with white pickguard, HSS pickups and black headstock, leaning beside a black Starcaster 15G combo amp with silver grille and chrome corners.',
  dimensionsMm: { w: 760, d: 330, h: 960 },
  accentColor: '#111114',
};

// ---------------------------------------------------------------- utils
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(THREE, c, srgb = true) {
  if (!c) return null;
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- textures
// Black textured tolex: fine pebbled vinyl grain.
function tolexCanvas() {
  const W = 256, H = 256;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  const r = rng(15);
  g.fillStyle = '#1b1b1d';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    const v = r();
    g.fillStyle = v > 0.5 ? 'rgba(70,70,74,' + (0.15 + r() * 0.3) + ')' : 'rgba(0,0,0,' + (0.2 + r() * 0.35) + ')';
    const s = 1 + r() * 2.2;
    g.fillRect(r() * W, r() * H, s, s);
  }
  return c;
}

// Silver woven speaker grille cloth with dark flecks.
function grilleCanvas() {
  const W = 512, H = 512;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  const r = rng(23);
  g.fillStyle = '#a9aaad';
  g.fillRect(0, 0, W, H);
  const step = 4;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const horiz = ((x / step + y / step) % 2) === 0;
      g.fillStyle = horiz ? '#c4c5c8' : '#8d8e92';
      if (horiz) g.fillRect(x, y + 1, step, step - 2);
      else g.fillRect(x + 1, y, step - 2, step);
      if (r() > 0.82) {
        g.fillStyle = 'rgba(40,40,44,0.55)';
        g.fillRect(x + 1, y + 1, 1.5, 1.5);
      }
    }
  }
  return c;
}

// Amp control panel strip.
function ampPanelCanvas() {
  const W = 1024, H = 128;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = '#0b0b0c';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e9e9ea';
  g.textAlign = 'center';
  g.font = '600 22px Arial, sans-serif';
  const labels = [[70, 'INPUT'], [225, 'VOLUME'], [380, 'TREBLE'], [535, 'BASS'], [690, 'HEADPHONES']];
  for (const [x, t] of labels) g.fillText(t, x, 104);
  // knob tick marks
  for (const x of [225, 380, 535]) {
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      g.strokeStyle = '#d8d8da';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 50, 56 + Math.sin(a) * 50);
      g.lineTo(x + Math.cos(a) * 56, 56 + Math.sin(a) * 56);
      g.stroke();
    }
  }
  // STARCASTER 15G badge
  g.fillStyle = '#f4f4f2';
  g.font = 'italic 800 30px Arial, sans-serif';
  g.fillText('STARCASTER', 835, 50);
  g.font = '800 40px Arial, sans-serif';
  g.fillText('15G', 835, 92);
  // power label
  g.font = '600 18px Arial, sans-serif';
  g.fillText('POWER', 965, 104);
  return c;
}

// Black Strat headstock face decal. Canvas covers x in [-0.06, 0.07], y in [0, 0.20] (local to the nut).
function headstockCanvas() {
  const W = 260, H = 400;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  const X = (x) => ((x + 0.06) / 0.13) * W;
  const Y = (y) => (1 - y / 0.2) * H;
  g.clearRect(0, 0, W, H);
  g.save();
  g.translate(X(0.004), Y(0.098));
  g.rotate(-Math.PI / 2);
  g.fillStyle = '#f3f3f1';
  g.font = '800 42px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('STARCASTER', 0, 0);
  g.restore();
  g.save();
  g.translate(X(-0.004), Y(0.168));
  g.rotate(-0.12);
  g.fillStyle = '#f3f3f1';
  g.font = 'italic 700 34px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Fender', 0, 0);
  g.restore();
  return c;
}

// Rosewood fretboard: dark brown with subtle grain streaks.
function rosewoodCanvas() {
  const W = 128, H = 1024;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  const r = rng(5);
  g.fillStyle = '#3a2419';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    g.strokeStyle = r() > 0.5 ? 'rgba(20,10,6,0.35)' : 'rgba(110,72,48,0.25)';
    g.lineWidth = 0.6 + r() * 1.6;
    const x = r() * W;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (r() - 0.5) * 10, H * 0.33, x + (r() - 0.5) * 10, H * 0.66, x + (r() - 0.5) * 6, H);
    g.stroke();
  }
  return c;
}

// ---------------------------------------------------------------- model
export function createStarcasterGuitarAndAmp(THREE, opts = {}) {
  const group = new THREE.Group();
  group.name = 'starcaster-guitar-amp';

  const tex = (c) => toTexture(THREE, c);
  const tolexTex = tex(tolexCanvas());
  const grilleTex = tex(grilleCanvas());
  const panelTex = tex(ampPanelCanvas());
  const headTex = tex(headstockCanvas());
  const roseTex = tex(rosewoodCanvas());

  const matTolex = new THREE.MeshStandardMaterial({ color: tolexTex ? '#ffffff' : '#1b1b1d', map: tolexTex, roughness: 0.72, metalness: 0.04 });
  const matGrille = new THREE.MeshStandardMaterial({ color: grilleTex ? '#ffffff' : '#a9aaad', map: grilleTex, roughness: 0.85, metalness: 0.05 });
  const matPanel = new THREE.MeshStandardMaterial({ color: panelTex ? '#ffffff' : '#0b0b0c', map: panelTex, roughness: 0.45, metalness: 0.05 });
  const matChrome = new THREE.MeshStandardMaterial({ color: '#d6d9dd', roughness: 0.18, metalness: 0.92 });
  const matNickel = new THREE.MeshStandardMaterial({ color: '#c3c6ca', roughness: 0.3, metalness: 0.85 });
  const matStrap = new THREE.MeshStandardMaterial({ color: '#151516', roughness: 0.6, metalness: 0.05 });
  const matKnob = new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.42, metalness: 0.1 });
  const matJack = new THREE.MeshStandardMaterial({ color: '#b8902f', roughness: 0.3, metalness: 0.8 });
  const matRed = new THREE.MeshStandardMaterial({ color: '#b01818', roughness: 0.4 });
  const matRubber = new THREE.MeshStandardMaterial({ color: '#101011', roughness: 0.9 });
  const matGuitarBlack = new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: 0.12, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.06 });
  const matWhite = new THREE.MeshStandardMaterial({ color: '#f1f0ea', roughness: 0.32, metalness: 0.0 });
  const matWhiteGloss = new THREE.MeshStandardMaterial({ color: '#f4f3ee', roughness: 0.2, metalness: 0.0 });
  const matMaple = new THREE.MeshStandardMaterial({ color: '#e2c491', roughness: 0.42 });
  const matRose = new THREE.MeshStandardMaterial({ color: roseTex ? '#ffffff' : '#3a2419', map: roseTex, roughness: 0.5 });
  const matHead = new THREE.MeshPhysicalMaterial({ color: headTex ? '#ffffff' : '#0d0d0f', map: headTex, roughness: 0.14, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.08 });
  const matString = new THREE.MeshStandardMaterial({ color: '#d9dbde', roughness: 0.25, metalness: 0.9 });
  const matPole = new THREE.MeshStandardMaterial({ color: '#9a9da1', roughness: 0.3, metalness: 0.8 });
  const matDot = new THREE.MeshStandardMaterial({ color: '#efece3', roughness: 0.4 });
  const matCable = new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.7 });

  const add = (parent, mesh, name, cast = true) => {
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, w, h, d, mat, x, y, z, name, cast = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return add(parent, m, name, cast);
  };
  const cyl = (parent, rt, rb, h, mat, x, y, z, name, seg = 20) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    return add(parent, m, name);
  };

  // ================================================================ AMP
  const amp = new THREE.Group();
  amp.name = 'starcaster-15g-amp';
  const AW = 0.34, AH = 0.32, AD = 0.19;
  {
    const footH = 0.008;
    box(amp, AW, AH - footH, AD, matTolex, 0, footH + (AH - footH) / 2, 0, 'amp-cabinet');
    // rubber feet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      cyl(amp, 0.012, 0.013, footH, matRubber, sx * (AW / 2 - 0.03), footH / 2, sz * (AD / 2 - 0.03), 'amp-foot', 12);
    }
    const FZ = AD / 2;
    // front baffle: black border, silver grille
    const grilleTop = 0.236, grilleBot = 0.022;
    box(amp, AW - 0.03, grilleTop - grilleBot, 0.004, matGrille, 0, (grilleTop + grilleBot) / 2, FZ + 0.001, 'amp-grille', false);
    // black lower and side baffle strips
    box(amp, AW - 0.024, 0.014, 0.004, matTolex, 0, 0.015, FZ + 0.0015, 'amp-front-bottom-strip', false);
    for (const sx of [-1, 1]) box(amp, 0.012, grilleTop - 0.008, 0.004, matTolex, sx * (AW / 2 - 0.018), (grilleTop + 0.008) / 2, FZ + 0.0015, 'amp-front-side-strip', false);
    // control panel strip across upper front
    const panelH = 0.05, panelY = grilleTop + panelH / 2 + 0.002;
    box(amp, AW - 0.02, panelH, 0.006, matPanel, 0, panelY, FZ + 0.002, 'amp-control-panel', false);
    const pz = FZ + 0.005;
    const px = (u) => -AW / 2 + 0.01 + u * (AW - 0.02);
    // panel canvas is 1024 wide: map positions
    const ux = (cx) => px(cx / 1024);
    // input jack
    const jack = cyl(amp, 0.0085, 0.0085, 0.006, matNickel, ux(70), panelY - 0.004, pz + 0.003, 'amp-input-jack', 16);
    jack.rotation.x = Math.PI / 2;
    const jackHole = cyl(amp, 0.004, 0.004, 0.007, matJack, ux(70), panelY - 0.004, pz + 0.0035, 'amp-input-hole', 12);
    jackHole.rotation.x = Math.PI / 2;
    // knobs
    for (const cx of [225, 380, 535]) {
      const k = cyl(amp, 0.0145, 0.0155, 0.016, matKnob, ux(cx), panelY - 0.004, pz + 0.008, 'amp-knob', 24);
      k.rotation.x = Math.PI / 2;
      box(amp, 0.0018, 0.011, 0.001, matWhite, ux(cx) + 0.004, panelY + 0.004, pz + 0.0165, 'amp-knob-pointer', false);
    }
    // headphones jack
    const hp = cyl(amp, 0.0075, 0.0075, 0.006, matNickel, ux(690), panelY - 0.004, pz + 0.003, 'amp-headphone-jack', 16);
    hp.rotation.x = Math.PI / 2;
    const hpHole = cyl(amp, 0.0035, 0.0035, 0.007, matRubber, ux(690), panelY - 0.004, pz + 0.0035, 'amp-headphone-hole', 12);
    hpHole.rotation.x = Math.PI / 2;
    // power switch: red rocker in black housing at the right
    box(amp, 0.016, 0.024, 0.005, matKnob, ux(965), panelY - 0.004, pz + 0.0025, 'amp-power-housing', false);
    box(amp, 0.010, 0.016, 0.004, matRed, ux(965), panelY - 0.004, pz + 0.006, 'amp-power-switch', false);

    // chrome corner protectors on all 8 corners
    const cs = 0.036, ct = 0.0035;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx * AW / 2, cy = AH / 2 + sy * AH / 2, cz = sz * AD / 2;
      const cap = new THREE.Group();
      cap.name = 'amp-corner-protector';
      // three plates meeting at the corner
      box(cap, ct, cs, cs, matChrome, -sx * ct / 2, -sy * cs / 2, -sz * cs / 2, 'amp-corner-side', false);
      box(cap, cs, ct, cs, matChrome, -sx * cs / 2, -sy * ct / 2, -sz * cs / 2, 'amp-corner-top', false);
      box(cap, cs, cs, ct, matChrome, -sx * cs / 2, -sy * cs / 2, -sz * ct / 2, 'amp-corner-front', false);
      // rounded nose
      const nose = new THREE.Mesh(new THREE.SphereGeometry(cs * 0.36, 12, 8), matChrome);
      nose.position.set(-sx * cs * 0.22, -sy * cs * 0.22, -sz * cs * 0.22);
      nose.scale.set(1, 1, 1);
      add(cap, nose, 'amp-corner-nose', false);
      cap.position.set(cx, cy, cz);
      amp.add(cap);
    }

    // top strap handle with chrome end caps
    const handleY = AH + 0.012;
    const strap = box(amp, 0.15, 0.006, 0.026, matStrap, 0, handleY, 0, 'amp-handle-strap');
    strap.rotation.z = 0;
    for (const sx of [-1, 1]) {
      const drop = box(amp, 0.006, 0.014, 0.026, matStrap, sx * 0.075, AH + 0.005, 0, 'amp-handle-drop', false);
      const plate = box(amp, 0.03, 0.003, 0.036, matNickel, sx * 0.088, AH + 0.0015, 0, 'amp-handle-end-cap', false);
      for (const sz of [-1, 1]) {
        const screw = cyl(amp, 0.0028, 0.0028, 0.002, matChrome, sx * 0.088, AH + 0.0035, sz * 0.012, 'amp-handle-screw', 8);
      }
    }
    // back panel hint
    box(amp, AW - 0.06, AH - 0.08, 0.003, new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 0.8 }), 0, AH / 2, -AD / 2 - 0.001, 'amp-back-panel', false);
  }
  group.add(amp);

  // power cable: drops from the back of the amp and coils on the floor behind it, toward the wall
  if (opts.powerCable !== false) {
    const pts = [new THREE.Vector3(-0.1, 0.07, -AD / 2), new THREE.Vector3(-0.11, 0.012, -AD / 2 - 0.03)];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const an = t * Math.PI * 4.2;
      const rr = 0.035 + t * 0.02;
      pts.push(new THREE.Vector3(-0.08 + Math.cos(an) * rr, 0.004 + (i % 3) * 0.0015, -AD / 2 - 0.055 + Math.sin(an) * rr * 0.7));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    add(group, new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.0032, 6, false), matCable), 'amp-power-cable', false);
  }

  // ================================================================ GUITAR
  // Built upright: body bottom at y = 0, neck up +Y, face +Z. Then leaned.
  const guitar = new THREE.Group();
  guitar.name = 'starcaster-guitar';
  const lean = THREE.MathUtils.degToRad(opts.leanDeg ?? 15);
  const roll = THREE.MathUtils.degToRad(opts.rollDeg ?? 14);
  {
    const g = new THREE.Group();
    g.name = 'starcaster-guitar-upright';
    const D = 0.044; // body thickness
    // Strat body outline (x across, y up), bottom bout at y ~ 0
    const s = new THREE.Shape();
    s.moveTo(0, 0.0);
    s.bezierCurveTo(0.105, 0.0, 0.168, 0.045, 0.165, 0.12);
    s.bezierCurveTo(0.163, 0.19, 0.125, 0.225, 0.112, 0.262);
    s.bezierCurveTo(0.104, 0.29, 0.128, 0.315, 0.14, 0.35);
    s.bezierCurveTo(0.152, 0.392, 0.12, 0.432, 0.078, 0.428);
    s.bezierCurveTo(0.05, 0.425, 0.04, 0.395, 0.03, 0.372);
    s.lineTo(-0.034, 0.372);
    s.bezierCurveTo(-0.046, 0.41, -0.06, 0.452, -0.1, 0.456);
    s.bezierCurveTo(-0.14, 0.46, -0.15, 0.42, -0.132, 0.382);
    s.bezierCurveTo(-0.12, 0.352, -0.108, 0.325, -0.118, 0.29);
    s.bezierCurveTo(-0.13, 0.25, -0.162, 0.21, -0.166, 0.135);
    s.bezierCurveTo(-0.17, 0.05, -0.11, 0.0, 0, 0.0);
    const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: D - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 18 });
    const body = new THREE.Mesh(bodyGeo, matGuitarBlack);
    body.position.z = -D / 2 + 0.004;
    add(g, body, 'guitar-body');
    const FZ = D / 2;

    // white pickguard (3-ply look) following the Strat outline on the treble side
    const pg = new THREE.Shape();
    pg.moveTo(-0.07, 0.045);
    pg.bezierCurveTo(-0.005, 0.03, 0.07, 0.04, 0.118, 0.085);
    pg.bezierCurveTo(0.132, 0.14, 0.112, 0.2, 0.1, 0.245);
    pg.bezierCurveTo(0.094, 0.28, 0.112, 0.31, 0.118, 0.345);
    pg.bezierCurveTo(0.122, 0.385, 0.1, 0.405, 0.07, 0.4);
    pg.bezierCurveTo(0.048, 0.395, 0.036, 0.372, 0.03, 0.36);
    pg.lineTo(-0.03, 0.36);
    pg.lineTo(-0.036, 0.33);
    pg.bezierCurveTo(-0.06, 0.3, -0.075, 0.22, -0.078, 0.15);
    pg.bezierCurveTo(-0.08, 0.1, -0.078, 0.06, -0.07, 0.045);
    const pgMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(pg, { depth: 0.0022, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 14 }), matWhite);
    pgMesh.position.z = FZ - 0.0005;
    add(g, pgMesh, 'guitar-pickguard', false);
    const PZ = FZ + 0.0022;

    // pickguard screws
    const screwSpots = [[-0.055, 0.06], [0.0, 0.05], [0.06, 0.065], [0.105, 0.12], [0.1, 0.2], [-0.066, 0.14], [-0.064, 0.24], [0.1, 0.33], [0.06, 0.385], [-0.02, 0.35]];
    for (const [x, y] of screwSpots) {
      const sc = cyl(g, 0.0022, 0.0022, 0.0012, matNickel, x, y, PZ + 0.0004, 'guitar-pickguard-screw', 8);
      sc.rotation.x = Math.PI / 2;
    }

    // HSS pickups: bridge humbucker + two single coils, all white
    const hum = new THREE.Shape();
    const hw = 0.072, hh = 0.036, hr = 0.006;
    hum.moveTo(-hw / 2 + hr, -hh / 2);
    hum.lineTo(hw / 2 - hr, -hh / 2);
    hum.quadraticCurveTo(hw / 2, -hh / 2, hw / 2, -hh / 2 + hr);
    hum.lineTo(hw / 2, hh / 2 - hr);
    hum.quadraticCurveTo(hw / 2, hh / 2, hw / 2 - hr, hh / 2);
    hum.lineTo(-hw / 2 + hr, hh / 2);
    hum.quadraticCurveTo(-hw / 2, hh / 2, -hw / 2, hh / 2 - hr);
    hum.lineTo(-hw / 2, -hh / 2 + hr);
    hum.quadraticCurveTo(-hw / 2, -hh / 2, -hw / 2 + hr, -hh / 2);
    const humMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(hum, { depth: 0.006, bevelEnabled: false }), matWhiteGloss);
    humMesh.position.set(0.012, 0.118, PZ);
    humMesh.rotation.z = -0.06;
    add(g, humMesh, 'guitar-bridge-humbucker', false);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        const p = cyl(g, 0.0022, 0.0022, 0.0015, matPole, 0.012 - 0.0275 + i * 0.011, 0.118 + (row ? 0.008 : -0.008), PZ + 0.0065, 'guitar-humbucker-pole', 8);
        p.rotation.x = Math.PI / 2;
      }
    }
    for (const [py, tilt] of [[0.19, -0.03], [0.262, 0.0]]) {
      const sc = new THREE.Shape();
      const sw = 0.07, sh = 0.017;
      sc.moveTo(-sw / 2 + 0.008, -sh / 2);
      sc.lineTo(sw / 2 - 0.008, -sh / 2);
      sc.quadraticCurveTo(sw / 2, 0, sw / 2 - 0.008, sh / 2);
      sc.lineTo(-sw / 2 + 0.008, sh / 2);
      sc.quadraticCurveTo(-sw / 2, 0, -sw / 2 + 0.008, -sh / 2);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sc, { depth: 0.005, bevelEnabled: false, curveSegments: 8 }), matWhiteGloss);
      m.position.set(0.008, py, PZ);
      m.rotation.z = tilt;
      add(g, m, 'guitar-single-coil', false);
      for (let i = 0; i < 6; i++) {
        const p = cyl(g, 0.0022, 0.0022, 0.0015, matPole, 0.008 - 0.026 + i * 0.0104, py, PZ + 0.0055, 'guitar-single-coil-pole', 8);
        p.rotation.x = Math.PI / 2;
      }
    }

    // chrome tremolo bridge with 6 saddles and whammy bar
    box(g, 0.074, 0.034, 0.008, matChrome, 0.012, 0.075, PZ + 0.004, 'guitar-tremolo-bridge', false);
    for (let i = 0; i < 6; i++) {
      box(g, 0.0085, 0.016, 0.005, matNickel, 0.012 - 0.0275 + i * 0.011, 0.078, PZ + 0.0105, 'guitar-bridge-saddle', false);
    }
    const bar = cyl(g, 0.0025, 0.0025, 0.13, matChrome, 0.052, 0.045, PZ + 0.02, 'guitar-whammy-bar', 8);
    bar.rotation.z = 0.25;
    bar.rotation.x = -0.35;

    // control knobs (3 white) and pickup selector on the lower right bout
    const knobPos = [[0.066, 0.15], [0.092, 0.108], [0.108, 0.062]];
    for (const [x, y] of knobPos) {
      const k = cyl(g, 0.0105, 0.0115, 0.014, matWhiteGloss, x, y, PZ + 0.007, 'guitar-control-knob', 20);
      k.rotation.x = Math.PI / 2;
      const top = cyl(g, 0.0085, 0.0085, 0.002, matWhite, x, y, PZ + 0.0145, 'guitar-knob-top', 20);
      top.rotation.x = Math.PI / 2;
    }
    // selector switch slot + white tip
    const slot = box(g, 0.006, 0.034, 0.001, matGuitarBlack, 0.074, 0.225, PZ + 0.0006, 'guitar-selector-slot', false);
    slot.rotation.z = -0.35;
    const tip = cyl(g, 0.0035, 0.004, 0.016, matWhiteGloss, 0.076, 0.222, PZ + 0.008, 'guitar-selector-tip', 10);
    tip.rotation.x = Math.PI / 2;
    tip.rotation.z = -0.35;
    // output jack plate on the lower front edge (small chrome dish)
    const jackPlate = cyl(g, 0.014, 0.016, 0.004, matChrome, 0.07, 0.02, PZ - 0.004, 'guitar-output-jack-plate', 18);
    jackPlate.rotation.x = Math.PI / 2 + 0.9;

    // strap buttons
    const sb1 = cyl(g, 0.005, 0.006, 0.008, matChrome, 0.0, 0.004, 0.0, 'guitar-strap-button', 10);

    // ------------------------------------------------ neck
    const neckStart = 0.365, neckEnd = 0.805;
    const neckLen = neckEnd - neckStart;
    // maple neck (back), slightly tapered
    const neckShape = new THREE.Shape();
    neckShape.moveTo(-0.021, neckStart);
    neckShape.lineTo(0.021, neckStart);
    neckShape.lineTo(0.028, neckEnd);
    neckShape.lineTo(-0.028, neckEnd);
    neckShape.closePath();
    const neckGeo = new THREE.ExtrudeGeometry(neckShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.001, bevelSegments: 2 });
    const neck = new THREE.Mesh(neckGeo, matMaple);
    neck.position.z = -0.014;
    add(g, neck, 'guitar-neck');
    // rosewood fretboard on the front
    const fbShape = new THREE.Shape();
    fbShape.moveTo(-0.0215, neckStart - 0.005);
    fbShape.lineTo(0.0215, neckStart - 0.005);
    fbShape.lineTo(0.0285, neckEnd);
    fbShape.lineTo(-0.0285, neckEnd);
    fbShape.closePath();
    const fb = new THREE.Mesh(new THREE.ExtrudeGeometry(fbShape, { depth: 0.006, bevelEnabled: false }), matRose);
    fb.position.z = 0.006;
    add(g, fb, 'guitar-fretboard', false);
    const FBZ = 0.012;

    // frets: 21 frets, spacing shrinks toward the body
    const scale = 0.648; // scale length
    const nutY = neckEnd;
    const fretYs = [];
    for (let n = 1; n <= 21; n++) {
      const y = nutY - scale * (1 - Math.pow(2, -n / 12));
      fretYs.push(y);
      const t = (nutY - y) / neckLen;
      const halfW = 0.0285 - t * 0.007;
      const f = cyl(g, 0.0012, 0.0012, halfW * 2, matNickel, 0, y, FBZ + 0.0008, 'guitar-fret', 6);
      f.rotation.z = Math.PI / 2;
    }
    // dot inlays at 3,5,7,9,15,17,19,21 and double at 12
    const dotFrets = [3, 5, 7, 9, 15, 17, 19, 21];
    const midOf = (n) => (fretYs[n - 1] + (n >= 2 ? fretYs[n - 2] : neckStart)) / 2;
    for (const n of dotFrets) {
      const d = cyl(g, 0.003, 0.003, 0.0008, matDot, 0, midOf(n), FBZ + 0.0004, 'guitar-fret-dot', 12);
      d.rotation.x = Math.PI / 2;
    }
    for (const sx of [-1, 1]) {
      const d = cyl(g, 0.003, 0.003, 0.0008, matDot, sx * 0.008, midOf(12), FBZ + 0.0004, 'guitar-fret-dot', 12);
      d.rotation.x = Math.PI / 2;
    }
    // side dots on the bass edge of the neck
    for (const n of [3, 5, 7, 9, 12, 15, 17, 19]) {
      const t = (nutY - midOf(n)) / neckLen;
      const halfW = 0.0285 - t * 0.007;
      const d = cyl(g, 0.0015, 0.0015, 0.0008, matDot, -halfW - 0.0002, midOf(n), 0.002, 'guitar-side-dot', 8);
      d.rotation.z = Math.PI / 2;
    }
    // nut
    box(g, 0.057, 0.004, 0.006, matWhite, 0, nutY + 0.002, FBZ - 0.002, 'guitar-nut', false);

    // ------------------------------------------------ headstock
    const hs = new THREE.Shape();
    const h0 = nutY + 0.004;
    hs.moveTo(-0.028, h0);
    hs.lineTo(0.028, h0);
    hs.lineTo(0.03, h0 + 0.03);
    hs.bezierCurveTo(0.03, h0 + 0.06, 0.012, h0 + 0.07, 0.012, h0 + 0.095);
    hs.bezierCurveTo(0.012, h0 + 0.125, 0.05, h0 + 0.13, 0.058, h0 + 0.16);
    hs.bezierCurveTo(0.064, h0 + 0.185, 0.03, h0 + 0.2, -0.005, h0 + 0.196);
    hs.bezierCurveTo(-0.04, h0 + 0.192, -0.05, h0 + 0.17, -0.046, h0 + 0.14);
    hs.lineTo(-0.036, h0 + 0.05);
    hs.lineTo(-0.028, h0);
    const headGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1, curveSegments: 12 });
    const head = new THREE.Mesh(headGeo, matGuitarBlack);
    head.position.z = -0.012;
    const headPivot = new THREE.Group();
    headPivot.add(head);
    headPivot.position.set(0, h0, 0);
    head.position.y = -h0;
    headPivot.rotation.x = 0.1;
    g.add(headPivot);
    head.name = 'guitar-headstock';
    // decal: headstock outline as a flat shape with UVs mapped onto the decal canvas
    const decalGeo = new THREE.ShapeGeometry(hs, 12);
    {
      const pos = decalGeo.attributes.position;
      const uv = decalGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + 0.06) / 0.13, (pos.getY(i) - h0) / 0.2);
      }
      uv.needsUpdate = true;
    }
    const decal = new THREE.Mesh(decalGeo, new THREE.MeshStandardMaterial({ map: headTex, transparent: true, roughness: 0.15, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2 }));
    if (!headTex) decal.visible = false;
    decal.position.set(0, -h0, 0.0032);
    headPivot.add(decal);
    decal.name = 'guitar-headstock-decal';

    // 6 inline tuners on the bass side (left when facing the guitar)
    for (let i = 0; i < 6; i++) {
      const y = 0.04 + i * 0.024;
      const post = cyl(headPivot, 0.0035, 0.0035, 0.012, matChrome, -0.02 + i * -0.0022, y, 0.008, 'guitar-tuner-post', 10);
      post.rotation.x = Math.PI / 2;
      const shaft = cyl(headPivot, 0.0025, 0.0025, 0.022, matChrome, -0.05 - i * 0.0022, y, -0.004, 'guitar-tuner-shaft', 8);
      shaft.rotation.z = Math.PI / 2;
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 12, 8), matChrome);
      btn.scale.set(1.3, 0.55, 0.9);
      btn.position.set(-0.066 - i * 0.0022, y, -0.004);
      add(headPivot, btn, 'guitar-tuner-button', false);
    }
    // string tree
    const tree = cyl(headPivot, 0.004, 0.004, 0.004, matChrome, 0.0, 0.035, 0.004, 'guitar-string-tree', 10);
    tree.rotation.x = Math.PI / 2;

    // ------------------------------------------------ strings
    const topY = h0 + 0.04 + 5 * 0.024;
    for (let i = 0; i < 6; i++) {
      const xb = 0.012 - 0.0275 + i * 0.011;
      const xn = -0.024 + i * 0.0096;
      const xh = -0.02 - i * 0.001;
      const yh = h0 + 0.04 + (5 - i) * 0.024;
      const pts = [
        new THREE.Vector3(xb, 0.07, PZ + 0.013),
        new THREE.Vector3(xb * 0.6 + xn * 0.4, neckStart, FBZ + 0.006),
        new THREE.Vector3(xn, nutY + 0.003, FBZ + 0.005),
        new THREE.Vector3(xh, yh, 0.012),
      ];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0);
      const r = 0.0006 + (5 - i) * 0.00012;
      add(g, new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 5, false), matString), 'guitar-string', false);
    }

    guitar.add(g);
  }

  // Lean the guitar: roll it sideways so the neck tilts toward the amp, then lean it back.
  const pivot = new THREE.Group();
  pivot.name = 'starcaster-guitar-lean';
  pivot.add(guitar);
  guitar.rotation.z = roll; // neck tips toward -X (toward the amp)
  pivot.rotation.x = -lean; // top leans back toward -Z
  // place to the right of the amp, slightly in front
  pivot.position.set(opts.guitarX ?? 0.30, 0, opts.guitarZ ?? 0.07);
  group.add(pivot);

  // settle: compute bounds and lift so the lowest point is y = 0
  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(pivot);
  pivot.position.y -= bb.min.y;
  group.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(group);
  group.userData.bounds = { min: bounds.min.toArray(), max: bounds.max.toArray() };
  group.userData.amp = amp;
  group.userData.guitar = pivot;

  function animate() {}
  return { group, amp, guitar: pivot, animate };
}

export default createStarcasterGuitarAndAmp;
