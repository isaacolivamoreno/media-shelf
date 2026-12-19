// Dyson Purifier Cool style bladeless purifier fan from Isaac's bedroom (next to the galvanized IKEA HYLLIS shelves).
// Pure browser ES module, zero imports. Pass the THREE namespace to createDysonPurifier(THREE, opts).
// SCALE: authored in the listening-room unit system, 1 unit = 35 in = 0.889 m (IN = 1.8 / 63), so it can be
// added to listening-room.js with no extra scaling. Real size about 1.05 m tall, base diameter about 0.25 m.
// y = 0 is the floor under the base ring. The LCD display and the dyson wordmark face +Z.

const IN = 1.8 / 63;

export const DEVICE_META = {
  id: 'dyson-purifier',
  title: 'Dyson Bladeless Purifier Fan',
  name: 'Dyson Bladeless Purifier Fan',
  brand: 'Dyson',
  model: 'Purifier Cool (bladeless loop amplifier)',
  category: 'appliance',
  setupGroup: 'Bedroom Decor',
  subFormat: 'Bladeless Purifier Fan',
  notes: 'Tall Dyson bladeless purifier fan: matte black base ring with dyson wordmark, gunmetal perforated filter drum, tapered gunmetal collar with round LCD showing air quality and 73 degrees, and a tall matte black hollow stadium loop with a silver accent strip on the outer spine.',
  dimensionsMm: { w: 250, d: 250, h: 1050 },
  accentColor: '#3ddc84',
};

export function createDysonPurifier(THREE, opts = {}) {
  const group = new THREE.Group();
  group.name = 'dyson-purifier';
  const HAS_DOM = typeof document !== 'undefined';

  function makeCanvas(w, h) {
    if (!HAS_DOM) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function texFrom(c, srgb = true) {
    if (!c) return null;
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const add = (parent, mesh, name, cast = true, recv = true) => {
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = recv;
    parent.add(mesh);
    return mesh;
  };

  // ---------------- textures ----------------
  // Perforated dot grid: brushed gunmetal with staggered round holes.
  function perfCanvas() {
    const W = 1024, H = 1024;
    const c = makeCanvas(W, H);
    if (!c) return { map: null, bump: null };
    const g = c.getContext('2d');
    const rnd = mulberry32(41);
    const grd = g.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, '#8d8780');
    grd.addColorStop(0.35, '#a39c93');
    grd.addColorStop(0.6, '#938d86');
    grd.addColorStop(1, '#857f78');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // brushed streaks
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      g.fillRect(rnd() * W, rnd() * H, 20 + rnd() * 90, 1);
    }
    const b = makeCanvas(W, H);
    const bg = b.getContext('2d');
    bg.fillStyle = '#ffffff';
    bg.fillRect(0, 0, W, H);
    const pitch = 32; // about 11 mm in room scale
    const r = 9.2;
    for (let row = 0, y = pitch / 2; y < H + pitch; y += pitch * 0.866, row++) {
      const off = row % 2 ? pitch / 2 : 0;
      for (let x = -pitch; x < W + pitch; x += pitch) {
        const cx = x + off, cy = y;
        // hole with a soft rim highlight
        g.fillStyle = 'rgba(220,214,205,0.55)';
        g.beginPath(); g.arc(cx, cy + 1.6, r + 1.6, 0, Math.PI * 2); g.fill();
        const hg = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
        hg.addColorStop(0, '#15120f');
        hg.addColorStop(0.8, '#221e1a');
        hg.addColorStop(1, '#3a342e');
        g.fillStyle = hg;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        bg.fillStyle = '#202020';
        bg.beginPath(); bg.arc(cx, cy, r, 0, Math.PI * 2); bg.fill();
      }
    }
    return { map: c, bump: b };
  }

  function wordmarkCanvas() {
    const W = 512, H = 128;
    const c = makeCanvas(W, H);
    if (!c) return null;
    const g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#b9b3aa';
    g.font = '600 92px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('dyson', W / 2, H / 2 + 4);
    return c;
  }

  function lcdCanvas() {
    const S = 512;
    const c = makeCanvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = '#020304';
    g.fillRect(0, 0, S, S);
    // circular glass vignette
    const vg = g.createRadialGradient(S * 0.45, S * 0.4, S * 0.05, S / 2, S / 2, S * 0.5);
    vg.addColorStop(0, 'rgba(40,50,60,0.35)');
    vg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = vg;
    g.fillRect(0, 0, S, S);
    // top readouts: blue fan bars, red 10, red 73 degrees
    g.fillStyle = '#2f7bff';
    for (let i = 0; i < 3; i++) g.fillRect(118 + i * 16, 150 - i * 14, 10, 18 + i * 14);
    g.fillStyle = '#ff3b30';
    g.font = '700 54px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillText('10', 172, 152);
    g.fillText('73', 262, 152);
    g.font = '700 30px "Helvetica Neue", Arial, sans-serif';
    g.fillText('\u00b0', 330, 118);
    // graph axes
    g.strokeStyle = '#8d96a0';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(196, 190); g.lineTo(196, 372); g.lineTo(392, 372);
    g.stroke();
    g.fillStyle = '#3b82ff';
    for (let i = 0; i < 4; i++) g.fillRect(160, 214 + i * 36, 24, 9);
    // green air quality trace
    g.strokeStyle = '#3dff6a';
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.shadowColor = '#3dff6a';
    g.shadowBlur = 14;
    g.beginPath();
    g.moveTo(214, 352);
    g.lineTo(236, 344);
    g.lineTo(252, 350);
    g.lineTo(270, 336);
    g.lineTo(292, 342);
    g.lineTo(312, 330);
    g.lineTo(334, 336);
    g.lineTo(378, 326);
    g.stroke();
    g.shadowBlur = 0;
    return c;
  }

  function innerLoopTextCanvas() {
    const W = 512, H = 64;
    const c = makeCanvas(W, H);
    if (!c) return null;
    const g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(210,210,210,0.85)';
    g.font = '500 34px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('air multiplier technology', W / 2, H / 2);
    return c;
  }

  const perf = perfCanvas();
  const perfMap = texFrom(perf.map);
  const perfBump = texFrom(perf.bump, false);
  if (perfMap) { perfMap.wrapS = perfMap.wrapT = THREE.RepeatWrapping; perfMap.repeat.set(2, 1); }
  if (perfBump) { perfBump.wrapS = perfBump.wrapT = THREE.RepeatWrapping; perfBump.repeat.set(2, 1); }

  // ---------------- materials ----------------
  const matBlackMatte = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.62, metalness: 0.12 });
  const matBlackSoft = new THREE.MeshStandardMaterial({ color: '#1d1e21', roughness: 0.48, metalness: 0.2 });
  const matLoop = new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.5, metalness: 0.18 });
  const matLoopInner = new THREE.MeshStandardMaterial({ color: '#141517', roughness: 0.42, metalness: 0.2 });
  const matBaseGloss = new THREE.MeshStandardMaterial({ color: '#121214', roughness: 0.22, metalness: 0.35 });
  const matGunCollar = new THREE.MeshStandardMaterial({ color: '#4a4744', roughness: 0.36, metalness: 0.62 });
  const matGunDrum = new THREE.MeshStandardMaterial({
    map: perfMap, bumpMap: perfBump, bumpScale: 0.6,
    color: perfMap ? '#ffffff' : '#948d85', roughness: 0.42, metalness: 0.7,
  });
  const matSilver = new THREE.MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.28, metalness: 0.9 });
  const matSeam = new THREE.MeshStandardMaterial({ color: '#070708', roughness: 0.6, metalness: 0.1 });
  const lcdMap = texFrom(lcdCanvas());
  const matLcd = new THREE.MeshStandardMaterial({
    map: lcdMap, emissive: '#ffffff', emissiveMap: lcdMap, emissiveIntensity: opts.displayOn === false ? 0 : 0.95,
    color: lcdMap ? '#ffffff' : '#050607', roughness: 0.12, metalness: 0.1,
  });
  const matLcdBezel = new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.25, metalness: 0.4 });

  // ---------------- dimensions (room units) ----------------
  const H_TOTAL = 1.05 / 0.889;           // about 1.181
  const baseR = 0.125 / 0.889;            // base ring radius, diameter about 0.25 m
  const drumR = 0.100 / 0.889;
  const yBaseTop = 0.012 / 0.889;
  const ySkirtTop = 0.050 / 0.889;
  const yDrumTop = 0.352 / 0.889;
  const yCollarTop = 0.505 / 0.889;

  // base ring: wide flat matte black disc with a slightly raised lip
  {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(baseR, baseR * 1.01, yBaseTop, 64), matBlackMatte);
    ring.position.y = yBaseTop / 2;
    add(group, ring, 'dyson-base-ring');
    const lip = new THREE.Mesh(new THREE.TorusGeometry(baseR * 0.985, yBaseTop * 0.28, 8, 64), matBlackSoft);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = yBaseTop * 0.9;
    add(group, lip, 'dyson-base-lip', false, false);
    // glossy black lower skirt under the filter
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(drumR * 1.005, drumR * 1.02, ySkirtTop - yBaseTop + 0.002, 64), matBaseGloss);
    skirt.position.y = (ySkirtTop + yBaseTop) / 2;
    add(group, skirt, 'dyson-base-skirt');
    // dyson wordmark on the front of the skirt
    const wm = texFrom(wordmarkCanvas());
    if (wm) {
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(drumR * 0.62, drumR * 0.155),
        new THREE.MeshStandardMaterial({ map: wm, transparent: true, roughness: 0.5, metalness: 0.2, depthWrite: false }),
      );
      label.position.set(0, (ySkirtTop + yBaseTop) / 2 - 0.002, drumR * 1.022);
      add(group, label, 'dyson-wordmark', false, false);
    }
  }

  // perforated gunmetal filter drum
  {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(drumR, drumR, yDrumTop - ySkirtTop, 96, 1, true), matGunDrum);
    drum.position.y = (yDrumTop + ySkirtTop) / 2;
    add(group, drum, 'dyson-filter-drum');
    // inner dark shell so the holes read as depth
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(drumR * 0.965, drumR * 0.965, yDrumTop - ySkirtTop, 48, 1, true), matSeam);
    inner.position.y = drum.position.y;
    add(group, inner, 'dyson-filter-inner', false, false);
    // back filter door seam and latch (rear, -Z)
    const door = new THREE.Mesh(new THREE.CylinderGeometry(drumR * 1.004, drumR * 1.004, (yDrumTop - ySkirtTop) * 0.94, 24, 1, true, Math.PI - 0.42, 0.84), matGunDrum);
    door.position.y = drum.position.y;
    add(group, door, 'dyson-filter-door', false, false);
    for (const a of [-0.42, 0.42]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.0025, (yDrumTop - ySkirtTop) * 0.94, 0.003), matSeam);
      seam.position.set(Math.sin(Math.PI + a) * drumR * 1.006, drum.position.y, Math.cos(Math.PI + a) * drumR * 1.006);
      seam.rotation.y = Math.PI + a;
      add(group, seam, 'dyson-filter-door-seam', false, false);
    }
    const latch = new THREE.Mesh(new THREE.BoxGeometry(drumR * 0.16, drumR * 0.2, 0.006), matBlackSoft);
    latch.position.set(0, drum.position.y - (yDrumTop - ySkirtTop) * 0.12, -drumR * 1.01);
    add(group, latch, 'dyson-filter-latch', false, false);
  }

  // tapered gunmetal collar with LCD
  {
    const topR = drumR * 0.80;
    const collarH = yCollarTop - yDrumTop;
    const pts = [
      new THREE.Vector2(0.0001, 0),
      new THREE.Vector2(drumR * 1.0, 0),
      new THREE.Vector2(drumR * 1.0, collarH * 0.08),
      new THREE.Vector2(drumR * 0.985, collarH * 0.35),
      new THREE.Vector2(drumR * 0.94, collarH * 0.62),
      new THREE.Vector2(drumR * 0.875, collarH * 0.84),
      new THREE.Vector2(topR, collarH * 0.97),
      new THREE.Vector2(topR * 0.9, collarH),
      new THREE.Vector2(0.0001, collarH),
    ];
    const collar = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), matGunCollar);
    collar.position.y = yDrumTop;
    add(group, collar, 'dyson-collar');
    // thin bright seam line where collar meets drum
    const seam = new THREE.Mesh(new THREE.TorusGeometry(drumR * 1.001, 0.0018, 6, 72), matSilver);
    seam.rotation.x = Math.PI / 2;
    seam.position.y = yDrumTop + 0.001;
    add(group, seam, 'dyson-collar-seam', false, false);

    // LCD: sits on the sloped front of the collar
    const lcdY = yDrumTop + collarH * 0.5;
    const slopeR = drumR * 0.955;
    const lcdR = drumR * 0.36;
    const tilt = -0.2;
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(lcdR * 1.12, lcdR * 1.12, 0.004, 40), matLcdBezel);
    bezel.rotation.x = Math.PI / 2 + tilt;
    bezel.position.set(0, lcdY, slopeR);
    add(group, bezel, 'dyson-lcd-bezel', false, false);
    const lcd = new THREE.Mesh(new THREE.CircleGeometry(lcdR, 40), matLcd);
    lcd.rotation.x = tilt;
    lcd.position.set(0, lcdY + 0.0008, slopeR + 0.0026);
    add(group, lcd, 'dyson-lcd', false, false);
    // power button above the display
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(lcdR * 0.2, lcdR * 0.2, 0.002, 20), matSilver);
    btn.rotation.x = Math.PI / 2 - 0.35;
    btn.position.set(0, yDrumTop + collarH * 0.86, drumR * 0.885);
    add(group, btn, 'dyson-power-button', false, false);
    // rear vents on the collar
    for (const dx of [-1, 1]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(drumR * 0.2, 0.004, 0.004), matSeam);
      vent.position.set(dx * drumR * 0.16, yDrumTop + collarH * 0.45, -drumR * 0.965);
      vent.rotation.x = 0.2;
      add(group, vent, 'dyson-collar-vent', false, false);
    }
    group.userData.lcd = lcd;
  }

  // ---------------- bladeless stadium loop ----------------
  // Cross-section profile of the loop wall: rounded rectangle in (radial, depth), traced counter-clockwise.
  function loopGeometry() {
    const a = 0.040;   // half thickness in radial direction (outer minus inner) / 2
    const b = 0.066;   // half depth
    const cr = 0.03;   // corner radius
    const prof = [];
    const corners = [
      [a - cr, b - cr, 0],
      [-(a - cr), b - cr, Math.PI / 2],
      [-(a - cr), -(b - cr), Math.PI],
      [a - cr, -(b - cr), Math.PI * 1.5],
    ];
    const seg = 6;
    for (const [cx, cy, a0] of corners) {
      for (let i = 0; i <= seg; i++) {
        const t = a0 + (i / seg) * (Math.PI / 2);
        prof.push([cx + Math.cos(t) * cr, cy + Math.sin(t) * cr]);
      }
    }
    // stadium path in XY: straight sides plus semicircle top and bottom
    const R = 0.128;           // centerline half width
    const S = 0.19;            // half length of straight sides
    const path = [];
    const nStraight = 28, nArc = 36;
    for (let i = 0; i < nStraight; i++) path.push([R, -S + (2 * S * i) / nStraight, 1, 0]);
    for (let i = 0; i < nArc; i++) {
      const t = (Math.PI * i) / nArc;
      path.push([Math.cos(t) * R, S + Math.sin(t) * R, Math.cos(t), Math.sin(t)]);
    }
    for (let i = 0; i < nStraight; i++) path.push([-R, S - (2 * S * i) / nStraight, -1, 0]);
    for (let i = 0; i < nArc; i++) {
      const t = Math.PI + (Math.PI * i) / nArc;
      path.push([Math.cos(t) * R, -S + Math.sin(t) * R, Math.cos(t), Math.sin(t)]);
    }
    const P = path.length, Q = prof.length;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < P; i++) {
      const [px, py, nx, ny] = path[i];
      for (let j = 0; j < Q; j++) {
        const [u, v] = prof[j];
        pos.push(px + nx * u, py + ny * u, v);
        uv.push(i / P, j / Q);
      }
    }
    for (let i = 0; i < P; i++) {
      const i2 = (i + 1) % P;
      for (let j = 0; j < Q; j++) {
        const j2 = (j + 1) % Q;
        const A = i * Q + j, B = i2 * Q + j, C = i2 * Q + j2, D = i * Q + j2;
        idx.push(A, B, C, A, C, D);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return { geo, R, S, a, b };
  }

  const loopInfo = loopGeometry();
  const loopCenterY = yCollarTop - 0.012 + loopInfo.S + loopInfo.R;
  {
    const loop = new THREE.Mesh(loopInfo.geo, matLoop);
    loop.position.y = loopCenterY;
    add(group, loop, 'dyson-loop');
    // neck where the loop meets the collar
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(loopInfo.R * 0.62, loopInfo.R * 0.7, 0.03, 32), matLoop);
    neck.scale.z = 0.8;
    neck.position.y = yCollarTop + 0.002;
    add(group, neck, 'dyson-loop-neck');

    // silver accent strip along the outer spine, slightly toward the back (-Z side)
    const spineR = loopInfo.R + loopInfo.a;
    const stripPts = [];
    const zOff = -loopInfo.b * 0.55;
    const nS = 24, nA = 32;
    for (let i = 0; i <= nS; i++) stripPts.push(new THREE.Vector3(spineR + 0.0008, -loopInfo.S + (2 * loopInfo.S * i) / nS, zOff));
    for (let i = 1; i <= nA; i++) {
      const t = (Math.PI * i) / nA;
      stripPts.push(new THREE.Vector3(Math.cos(t) * (spineR + 0.0008), loopInfo.S + Math.sin(t) * (spineR + 0.0008), zOff * Math.max(0.25, Math.cos(t) * 0.6 + 0.4)));
    }
    for (let i = 1; i <= nS; i++) stripPts.push(new THREE.Vector3(-(spineR + 0.0008), loopInfo.S - (2 * loopInfo.S * i) / nS, zOff));
    const strip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripPts), 160, 0.0032, 6, false), matSilver);
    strip.position.y = loopCenterY;
    add(group, strip, 'dyson-loop-silver-spine', false, false);

    // side seam with small silver fasteners on the right outer flank (seen in the rear photo)
    const seamX = spineR + 0.0005;
    for (const yy of [-loopInfo.S * 0.7, 0, loopInfo.S * 0.7]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), matSilver);
      f.position.set(seamX, loopCenterY + yy, loopInfo.b * 0.35);
      add(group, f, 'dyson-loop-fastener', false, false);
    }

    // small printed text on the inner bottom of the loop opening
    const it = texFrom(innerLoopTextCanvas());
    if (it) {
      const innerR = loopInfo.R - loopInfo.a;
      const txt = new THREE.Mesh(
        new THREE.PlaneGeometry(innerR * 1.25, innerR * 0.16),
        new THREE.MeshStandardMaterial({ map: it, transparent: true, roughness: 0.6, depthWrite: false }),
      );
      // lies on the inner bottom curve, facing up and slightly forward
      txt.position.set(0, loopCenterY - loopInfo.S - innerR + 0.004, loopInfo.b * 0.25);
      txt.rotation.x = -Math.PI / 2 + 0.55;
      add(group, txt, 'dyson-loop-inner-text', false, false);
    }
  }

  // rest exactly on y = 0
  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(group);
  if (isFinite(bb.min.y)) group.position.y -= bb.min.y;
  const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());

  function animate(timeSec) {
    if (opts.displayOn === false) return;
    matLcd.emissiveIntensity = 0.92 + Math.sin(timeSec * 1.4) * 0.05;
  }

  group.userData.height = size.y;
  group.userData.topY = H_TOTAL;
  return { group, animate, meta: DEVICE_META };
}

export default createDysonPurifier;
