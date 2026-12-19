// Singer Heavy Duty sewing machine (matte black), procedural Three.js model.
// Pure browser ES module, zero imports. Pass the THREE namespace to createSingerHeavyDuty(THREE).
// Real-world meters: 1 unit = 1 meter. About 0.40m wide (X) x 0.30m tall (Y, without spool) x 0.17m deep (Z).
// With the purple spool of black thread on the top pin the total height is about 0.335m, which fits under
// the HYLLIS shelf deck above the middle-left bay (about 0.347m of clearance).
// Axes: +Z front (logo and dials face +Z), +X right (handwheel side), +Y up, y = 0 at the bottom feet.

export const DEVICE_META = {
  id: 'singer-heavy-duty',
  title: 'Singer Heavy Duty Sewing Machine',
  brand: 'Singer',
  category: 'other',
  setupGroup: 'Listening Room',
  year: 2026,
  subFormat: 'Sewing Machine',
  notes: 'Matte black Singer Heavy Duty with free arm, stainless needle plate, red S logo, grey stitch dials, top dials, recessed carry handle, grey handwheel and a purple spool of black thread.',
  dimensionsMm: { w: 400, d: 170, h: 335 },
  accentColor: '#1a1a1c',
};

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(THREE, c) {
  if (!c) return null;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Front decal: red circle S, red SINGER, grey bar, grey Heavy Duty.
function frontDecalCanvas() {
  const W = 1024, H = 128;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  // red ring with S
  g.strokeStyle = '#d8232a';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(70, 64, 48, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#d8232a';
  g.font = 'italic 800 70px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('S', 70, 68);
  g.textAlign = 'left';
  g.font = '800 78px Arial, sans-serif';
  g.fillText('SINGER', 140, 68);
  g.fillStyle = '#c9c9cc';
  g.fillRect(470, 22, 6, 84);
  g.font = '300 74px Arial, sans-serif';
  g.fillText('Heavy Duty', 500, 68);
  return c;
}

// Top strip labels: TENSION, NEEDLE POSITION, WIDTH and stitch marks.
function topDecalCanvas() {
  const W = 1024, H = 256;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#d6d6d8';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 34px Arial, sans-serif';
  g.fillText('TENSION', 190, 215);
  g.fillText('NEEDLE POSITION', 500, 215);
  g.fillText('WIDTH', 790, 215);
  // small stitch icons
  g.strokeStyle = '#d6d6d8';
  g.lineWidth = 4;
  g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(60, 40); g.lineTo(150, 40); g.stroke();
  g.setLineDash([]);
  g.beginPath();
  for (let x = 60; x <= 150; x += 6) g.lineTo(x, 90 + Math.sin(x * 0.25) * 10);
  g.stroke();
  // numbers near tension
  g.font = '500 24px Arial, sans-serif';
  for (let i = 0; i < 5; i++) g.fillText(String(i * 2 + 1), 130 + i * 30, 170);
  return c;
}

// Grey dial face with numbers around the rim.
function dialFaceCanvas(numbers, centerS = false) {
  const S = 256;
  const c = makeCanvas(S, S);
  if (!c) return null;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#e4e4e6';
  g.font = '600 26px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  numbers.forEach((n, i) => {
    const a = -Math.PI / 2 + (i / numbers.length) * Math.PI * 2 * 0.8 - 0.8;
    g.fillText(String(n), S / 2 + Math.cos(a) * 92, S / 2 + Math.sin(a) * 92);
  });
  if (centerS) {
    g.fillStyle = '#d8232a';
    g.beginPath();
    g.arc(S / 2, S / 2, 52, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4f4f4';
    g.font = 'italic 800 70px Georgia, serif';
    g.fillText('S', S / 2, S / 2 + 4);
  }
  return c;
}

// Spool end label: lilac ring with small text.
function spoolLabelCanvas() {
  const S = 256;
  const c = makeCanvas(S, S);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = '#c9a6e6';
  g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b48fd6';
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1a1a1a';
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.07, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#3a2a4a';
  g.lineWidth = 3;
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2); g.stroke();
  return c;
}

// Brushed stainless steel.
function brushedCanvas() {
  const W = 256, H = 256;
  const c = makeCanvas(W, H);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = '#c9cccf';
  g.fillRect(0, 0, W, H);
  let s = 7;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 700; i++) {
    const y = r() * H;
    g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(90,94,98,0.22)';
    g.lineWidth = 0.6 + r();
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + (r() - 0.5) * 2); g.stroke();
  }
  return c;
}

export function createSingerHeavyDuty(THREE, opts = {}) {
  const group = new THREE.Group();
  group.name = 'singer-heavy-duty';

  const frontTex = toTexture(THREE, frontDecalCanvas());
  const topTex = toTexture(THREE, topDecalCanvas());
  const lengthTex = toTexture(THREE, dialFaceCanvas([0, 1, 2, 3, 4]));
  const stitchTex = toTexture(THREE, dialFaceCanvas([], true));
  const spoolTex = toTexture(THREE, spoolLabelCanvas());
  const brushTex = toTexture(THREE, brushedCanvas());

  const matBlack = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.62, metalness: 0.06 });
  const matBlackSoft = new THREE.MeshStandardMaterial({ color: '#1e1e21', roughness: 0.55, metalness: 0.05 });
  const matDark = new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.7 });
  const matGrey = new THREE.MeshStandardMaterial({ color: '#9b9ca1', roughness: 0.5, metalness: 0.08 });
  const matGreyLight = new THREE.MeshStandardMaterial({ color: '#b4b5ba', roughness: 0.45, metalness: 0.1 });
  const matSteel = new THREE.MeshStandardMaterial({ color: brushTex ? '#ffffff' : '#c9cccf', map: brushTex, roughness: 0.32, metalness: 0.85 });
  const matChrome = new THREE.MeshStandardMaterial({ color: '#e0e2e5', roughness: 0.18, metalness: 0.92 });
  const matNeedle = new THREE.MeshStandardMaterial({ color: '#f0f1f3', roughness: 0.12, metalness: 0.95 });
  const matLilac = new THREE.MeshStandardMaterial({ color: '#c9a6e6', roughness: 0.45 });
  const matThread = new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.85 });
  const matCord = new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.7 });
  const matWhite = new THREE.MeshStandardMaterial({ color: '#eeeeee', roughness: 0.5 });
  const decalMat = (tex) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });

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
  const cyl = (parent, rt, rb, h, mat, x, y, z, name, seg = 24) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    return add(parent, m, name);
  };
  // rounded box via extrusion of a rounded rectangle in XY, extruded along Z
  const roundedBox = (parent, w, h, d, r, mat, x, y, z, name) => {
    const s = new THREE.Shape();
    const x0 = -w / 2, y0 = -h / 2;
    s.moveTo(x0 + r, y0);
    s.lineTo(x0 + w - r, y0);
    s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
    s.lineTo(x0 + w, y0 + h - r);
    s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    s.lineTo(x0 + r, y0 + h);
    s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
    s.lineTo(x0, y0 + r);
    s.quadraticCurveTo(x0, y0, x0 + r, y0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 8 });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z - d / 2);
    return add(parent, m, name);
  };

  // ---------------------------------------------------------------- dimensions
  const W = 0.40, D = 0.165;
  const baseTop = 0.082;

  // ---------------------------------------------------------------- base / bed with free arm
  // Lower plinth
  box(group, W - 0.01, 0.018, D - 0.004, matDark, 0, 0.009, 0, 'singer-plinth');
  // Main bed: left free-arm section is narrower in depth, right side is full depth
  box(group, 0.2, baseTop - 0.018, D * 0.62, matBlack, -0.095, 0.018 + (baseTop - 0.018) / 2, 0.012, 'singer-free-arm');
  box(group, W - 0.2, baseTop - 0.018, D, matBlack, 0.1, 0.018 + (baseTop - 0.018) / 2, 0, 'singer-bed-right');
  // front lip seam line
  box(group, W - 0.2, 0.002, 0.001, matDark, 0.1, 0.036, D / 2 + 0.0005, 'singer-bed-seam', false);

  // stainless needle plate on the free arm top, left-center
  box(group, 0.15, 0.002, 0.085, matSteel, -0.085, baseTop + 0.001, 0.012, 'singer-needle-plate', false);
  box(group, 0.06, 0.0025, 0.05, matSteel, -0.1, baseTop + 0.0022, 0.012, 'singer-bobbin-cover', false);
  // stitch lines on plate
  for (let i = 0; i < 6; i++) box(group, 0.022, 0.0006, 0.001, matDark, -0.14, baseTop + 0.0022, -0.012 + i * 0.008, 'singer-plate-mark', false);
  // stainless extension on the right of the bed top
  box(group, 0.1, 0.002, D - 0.03, matSteel, 0.045, baseTop + 0.001, 0, 'singer-bed-steel', false);
  // bobbin winder base on the bed near the pillar
  const bob = roundedBox(group, 0.03, 0.012, 0.05, 0.005, matChrome, 0.035, baseTop + 0.007, -0.02, 'singer-bobbin-winder');
  bob.rotation.x = 0;

  // ---------------------------------------------------------------- right pillar
  const pillarX0 = 0.085, pillarX1 = W / 2;
  const armBot = 0.19, armTop = 0.295;
  roundedBox(group, pillarX1 - pillarX0, armTop - baseTop + 0.01, D - 0.004, 0.012, matBlack, (pillarX0 + pillarX1) / 2, baseTop + (armTop - baseTop) / 2, 0, 'singer-pillar');

  // ---------------------------------------------------------------- top arm
  const armX0 = -W / 2, armX1 = W / 2;
  roundedBox(group, armX1 - armX0, armTop - armBot, D - 0.002, 0.014, matBlack, 0, (armTop + armBot) / 2, 0, 'singer-arm');
  // left head (needle head) slightly deeper and rounded at the front-left
  roundedBox(group, 0.075, armTop - armBot + 0.012, D + 0.004, 0.016, matBlack, -W / 2 + 0.0375, (armTop + armBot) / 2 - 0.004, 0.002, 'singer-head');

  // ---------------------------------------------------------------- needle bar, presser foot
  const nx = -0.105;
  cyl(group, 0.0035, 0.0035, 0.05, matChrome, nx + 0.012, armBot - 0.02, 0.012, 'singer-needle-bar', 12);
  cyl(group, 0.003, 0.003, 0.055, matChrome, nx - 0.004, armBot - 0.024, 0.012, 'singer-presser-bar', 12);
  box(group, 0.012, 0.012, 0.01, matChrome, nx, armBot - 0.048, 0.012, 'singer-needle-clamp', false);
  cyl(group, 0.0008, 0.0008, 0.03, matNeedle, nx, armBot - 0.066, 0.012, 'singer-needle', 6);
  // presser foot
  box(group, 0.016, 0.003, 0.022, matChrome, nx - 0.004, baseTop + 0.006, 0.014, 'singer-presser-foot', false);
  box(group, 0.004, 0.012, 0.006, matChrome, nx - 0.004, baseTop + 0.012, 0.006, 'singer-presser-foot-shank', false);
  // thread take-up lever slot on the head front
  box(group, 0.004, 0.05, 0.002, matDark, nx + 0.03, armBot + 0.03, D / 2 + 0.004, 'singer-takeup-slot', false);
  box(group, 0.003, 0.03, 0.003, matChrome, nx + 0.03, armBot + 0.035, D / 2 + 0.005, 'singer-takeup-lever', false);

  // ---------------------------------------------------------------- reverse lever on front of arm
  const FZ = D / 2;
  {
    const rx = -0.125;
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.008), new THREE.MeshStandardMaterial({ color: '#d9d9db', transparent: true, opacity: 0, roughness: 1 }));
    lab.visible = false;
    group.add(lab);
    box(group, 0.022, 0.03, 0.003, matDark, rx, armBot + 0.04, FZ + 0.001, 'singer-reverse-recess', false);
    box(group, 0.017, 0.014, 0.008, matGreyLight, rx, armBot + 0.036, FZ + 0.005, 'singer-reverse-lever', false);
  }

  // ---------------------------------------------------------------- front decal
  if (frontTex) {
    const dec = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.025), decalMat(frontTex));
    dec.position.set(-0.012, armBot + 0.068, FZ + 0.0035);
    add(group, dec, 'singer-front-decal', false);
  } else {
    box(group, 0.012, 0.012, 0.001, new THREE.MeshStandardMaterial({ color: '#d8232a' }), -0.1, armBot + 0.068, FZ + 0.0035, 'singer-logo-fallback', false);
  }

  // ---------------------------------------------------------------- front dials on the right
  const dial = (x, y, r, thick, faceTex, name, ridges = 36) => {
    const d = new THREE.Group();
    d.name = name;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, thick, 48), matGrey);
    body.rotation.x = Math.PI / 2;
    add(d, body, name + '-body');
    for (let i = 0; i < ridges; i++) {
      const a = (i / ridges) * Math.PI * 2;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0022, thick * 0.9), matGreyLight);
      ridge.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      ridge.rotation.z = a;
      add(d, ridge, name + '-ridge', false);
    }
    if (faceTex) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.97, 40), decalMat(faceTex));
      face.position.z = thick / 2 + 0.0006;
      add(d, face, name + '-face', false);
    }
    d.position.set(x, y, FZ + thick / 2 - 0.002);
    group.add(d);
    return d;
  };
  dial(0.14, armBot + 0.066, 0.031, 0.016, lengthTex, 'singer-length-dial');
  dial(0.14, baseTop + 0.062, 0.037, 0.018, stitchTex, 'singer-stitch-dial', 44);

  // ---------------------------------------------------------------- top: recessed handle, dials, spool
  {
    // recessed carry handle: a rectangular opening with a bar across
    const hx = 0.045, hz = -0.012;
    box(group, 0.13, 0.004, 0.05, matDark, hx, armTop - 0.002, hz, 'singer-handle-recess', false);
    const bar = roundedBox(group, 0.12, 0.012, 0.016, 0.004, matBlackSoft, hx, armTop + 0.002, hz - 0.012, 'singer-handle-bar');
    // top dials inset: tension (left), needle position, width
    const topDial = (x, z, r, name) => {
      const m = cyl(group, r, r, 0.006, matGrey, x, armTop + 0.001, z, name, 32);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const ridge = box(group, 0.0014, 0.005, 0.0014, matGreyLight, x + Math.cos(a) * r, armTop + 0.001, z + Math.sin(a) * r, name + '-ridge', false);
        ridge.rotation.y = -a;
      }
      return m;
    };
    topDial(-0.128, -0.03, 0.012, 'singer-tension-dial');
    topDial(-0.02, 0.045, 0.017, 'singer-needle-position-dial');
    topDial(0.13, 0.045, 0.017, 'singer-width-dial');
    if (topTex) {
      const dec = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.0825), decalMat(topTex));
      dec.rotation.x = -Math.PI / 2;
      dec.position.set(-0.005, armTop + 0.0032, -0.005);
      add(group, dec, 'singer-top-decal', false);
    }
    // thread guide pins and tension discs
    cyl(group, 0.0025, 0.0025, 0.012, matChrome, -0.1, armTop + 0.006, 0.04, 'singer-thread-guide', 8);
    cyl(group, 0.006, 0.006, 0.004, matWhite, -0.1, armTop + 0.012, 0.04, 'singer-thread-guide-cap', 12);

    // spool pin and purple spool of black thread
    const sx = 0.145, sz = -0.035;
    cyl(group, 0.0025, 0.0025, 0.04, matChrome, sx, armTop + 0.02, sz, 'singer-spool-pin', 8);
    const spoolH = 0.03;
    const spoolBase = armTop + 0.001;
    cyl(group, 0.012, 0.012, spoolH, matThread, sx, spoolBase + spoolH / 2, sz, 'singer-thread-spool', 28);
    // thread winding lines
    for (let i = 0; i < 7; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0121, 0.0004, 4, 28), new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: 0.8 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(sx, spoolBase + 0.003 + i * 0.004, sz);
      add(group, ring, 'singer-thread-wrap', false);
    }
    for (const yy of [spoolBase + 0.0015, spoolBase + spoolH - 0.0015]) {
      const flange = cyl(group, 0.0175, 0.0175, 0.003, matLilac, sx, yy, sz, 'singer-spool-flange', 32);
    }
    if (spoolTex) {
      const lab = new THREE.Mesh(new THREE.CircleGeometry(0.0172, 32), new THREE.MeshStandardMaterial({ map: spoolTex, roughness: 0.45 }));
      lab.rotation.x = -Math.PI / 2;
      lab.position.set(sx, spoolBase + spoolH + 0.0002, sz);
      add(group, lab, 'singer-spool-label', false);
    }
    // small white bobbin beside the spool pin
    cyl(group, 0.008, 0.008, 0.009, matWhite, 0.1, armTop + 0.0045, -0.05, 'singer-bobbin', 20);
  }

  // ---------------------------------------------------------------- right side handwheel
  {
    const wx = W / 2 + 0.004;
    const wheel = cyl(group, 0.044, 0.044, 0.022, matGrey, wx, armBot + 0.052, 0.0, 'singer-handwheel', 40);
    wheel.rotation.z = Math.PI / 2;
    const rim = cyl(group, 0.046, 0.046, 0.008, matGreyLight, wx + 0.012, armBot + 0.052, 0.0, 'singer-handwheel-rim', 40);
    rim.rotation.z = Math.PI / 2;
    const hub = cyl(group, 0.014, 0.014, 0.006, matGrey, wx + 0.017, armBot + 0.052, 0.0, 'singer-handwheel-hub', 24);
    hub.rotation.z = Math.PI / 2;
  }

  // ---------------------------------------------------------------- power socket and cord at bottom right
  {
    const sock = box(group, 0.004, 0.02, 0.028, matDark, W / 2 + 0.001, 0.04, 0.04, 'singer-power-socket', false);
    const plug = box(group, 0.018, 0.016, 0.024, matDark, W / 2 + 0.011, 0.04, 0.04, 'singer-power-plug', false);
    if (opts.cord !== false) {
      const pts = [
        new THREE.Vector3(W / 2 + 0.02, 0.04, 0.04),
        new THREE.Vector3(W / 2 + 0.05, 0.012, 0.06),
        new THREE.Vector3(W / 2 + 0.07, 0.003, 0.11),
        new THREE.Vector3(W / 2 + 0.02, 0.003, 0.13),
        new THREE.Vector3(W / 2 - 0.02, 0.003, 0.1),
      ];
      add(group, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0028, 6, false), matCord), 'singer-power-cord', false);
    }
  }

  // feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(group, 0.02, 0.003, 0.02, matDark, sx * (W / 2 - 0.03), 0.0015, sz * (D / 2 - 0.025), 'singer-foot', false);
  }

  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(group);
  group.userData.bounds = { min: bb.min.toArray(), max: bb.max.toArray() };

  function animate() {}
  return { group, animate };
}

export default createSingerHeavyDuty;
