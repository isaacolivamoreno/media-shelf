// Sony WH-1000XM4 - procedural Three.js model.
// Pure browser ES module, zero imports. Pass the THREE namespace into createDeviceModel.
// Units: millimetres internally, scaled so the largest dimension is ~1.7 units.
// Axes: +Y up, +Z front (the face side of the wearer), +X = wearer's left.

export const DEVICE_META = { id: 'sony-wh1000xm4', title: 'Sony WH-1000XM4', brand: 'Sony', category: 'audio_gear', setupGroup: 'Audio Devices', year: 2020, subFormat: 'Wireless Noise-Canceling Headphones', notes: 'Matte black Sony WH-1000XM4 over-ear headphones with signature copper accents and plush earpads.', dimensionsMm: { w: 185, d: 80, h: 253 }, accentColor: '#d49a6a' };

const TARGET_SIZE = 1.7;

// ---------------------------------------------------------------- helpers

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function finishTex(THREE, c, srgb, repeat) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// Fine leatherette grain, used as bump.
function leatherBump(THREE) {
  const N = 256, c = canvas(N, N), g = c.getContext('2d');
  const img = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const v = 118 + Math.random() * 30;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 2600; k++) {
    const x = Math.random() * N, y = Math.random() * N, r = 1.2 + Math.random() * 2.6;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.6 + Math.random() * 0.5), Math.random() * Math.PI, 0, Math.PI * 2);
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(40,40,40,0.35)' : 'rgba(220,220,220,0.28)';
    g.lineWidth = 0.7;
    g.stroke();
  }
  return finishTex(THREE, c, false, [3, 3]);
}

// Very fine soft-touch plastic noise.
function plasticBump(THREE) {
  const N = 128, c = canvas(N, N), g = c.getContext('2d');
  const img = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const v = 110 + Math.random() * 36;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return finishTex(THREE, c, false, [6, 6]);
}

// Woven acoustic cloth inside the earpad.
function clothTex(THREE, base) {
  const N = 256, c = canvas(N, N), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 4) {
    for (let x = 0; x < N; x += 4) {
      const a = ((x + y) / 4) % 2 === 0;
      g.fillStyle = a ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.22)';
      g.fillRect(x, y, 4, 4);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(x + 1, y + 1, 2, 1);
    }
  }
  return finishTex(THREE, c, true, [5, 5]);
}

function grainyGrilleTex(THREE) {
  const N = 128, c = canvas(N, N), g = c.getContext('2d');
  g.fillStyle = '#070605'; g.fillRect(0, 0, N, N);
  for (let y = 2; y < N; y += 5) for (let x = 2 + ((y / 5) % 2) * 2.5; x < N; x += 5) {
    g.fillStyle = 'rgba(120,100,85,0.55)';
    g.beginPath(); g.arc(x, y, 1.1, 0, Math.PI * 2); g.fill();
  }
  return finishTex(THREE, c, true);
}

// Copper "SONY" wordmark. mirror=true for the wearer's right side (seen from -X).
function sonyLogoTex(THREE, mirror) {
  const W = 512, H = 128, c = canvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
  const grad = g.createLinearGradient(0, 20, 0, 108);
  grad.addColorStop(0, '#f0cfae');
  grad.addColorStop(0.45, '#d9a57c');
  grad.addColorStop(0.55, '#c68d63');
  grad.addColorStop(1, '#e8bf9c');
  g.fillStyle = grad;
  g.font = '600 92px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const text = 'SONY', spacing = 10;
  const widths = [...text].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let x = (W - total) / 2;
  [...text].forEach((ch, i) => { g.fillText(ch, x, H / 2 + 4); x += widths[i] + spacing; });
  return finishTex(THREE, c, true);
}

// Small debossed NFC "N" mark.
function nfcTex(THREE) {
  const N = 128, c = canvas(N, N), g = c.getContext('2d');
  g.clearRect(0, 0, N, N);
  g.strokeStyle = 'rgba(120,112,104,0.85)';
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.strokeRect(22, 22, 84, 84);
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(44, 86); g.lineTo(44, 44); g.lineTo(84, 84); g.lineTo(84, 42);
  g.stroke();
  return finishTex(THREE, c, true);
}

function radialGlowTex(THREE) {
  const N = 128, c = canvas(N, N), g = c.getContext('2d');
  const grd = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  grd.addColorStop(0, 'rgba(120,180,255,0.95)');
  grd.addColorStop(0.25, 'rgba(60,130,255,0.55)');
  grd.addColorStop(1, 'rgba(30,90,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, N, N);
  return finishTex(THREE, c, true);
}

// Closed Catmull-Rom curve through 2D points [x, y].
function closedCurve(THREE, pts) {
  return new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal');
}

// Outline polygon with rounded corners (corner radius r), sampled.
function roundedPoly(pts, r, seg = 6) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const v1 = [p0[0] - p1[0], p0[1] - p1[1]], v2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
    const u1 = [v1[0] / l1, v1[1] / l1], u2 = [v2[0] / l2, v2[1] / l2];
    const dot = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]));
    const ang = Math.acos(dot);
    let t = r / Math.tan(ang / 2);
    t = Math.min(t, l1 * 0.5, l2 * 0.5);
    const a = [p1[0] + u1[0] * t, p1[1] + u1[1] * t];
    const b = [p1[0] + u2[0] * t, p1[1] + u2[1] * t];
    // bisector centre
    let bx = u1[0] + u2[0], by = u1[1] + u2[1];
    const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
    const rr = t * Math.tan(ang / 2);
    const cx = p1[0] + bx * (rr / Math.sin(ang / 2)), cy = p1[1] + by * (rr / Math.sin(ang / 2));
    const a0 = Math.atan2(a[1] - cy, a[0] - cx);
    let a1 = Math.atan2(b[1] - cy, b[0] - cx);
    let d = a1 - a0;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    for (let s = 0; s <= seg; s++) {
      const an = a0 + d * (s / seg);
      out.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]);
    }
  }
  return out;
}

function resampleClosed(pts, count) {
  const n = pts.length;
  const seg = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push(l); total += l;
  }
  const out = [];
  for (let k = 0; k < count; k++) {
    let d = (k / count) * total;
    let i = 0;
    while (d > seg[i] && i < n - 1) { d -= seg[i]; i++; }
    const a = pts[i], b = pts[(i + 1) % n];
    const f = seg[i] > 0 ? d / seg[i] : 0;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

function ensureCCW(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area < 0 ? pts.slice().reverse() : pts;
}

// Loft between rings. rings: arrays of [x,y,z] of equal length, closed around.
function loft(THREE, rings, capStart, capEnd) {
  const R = rings.length, N = rings[0].length;
  const pos = [], uv = [], idx = [];
  for (let r = 0; r < R; r++) {
    for (let i = 0; i <= N; i++) {
      const p = rings[r][i % N];
      pos.push(p[0], p[1], p[2]);
      uv.push(i / N, r / (R - 1));
    }
  }
  const stride = N + 1;
  for (let r = 0; r < R - 1; r++) {
    for (let i = 0; i < N; i++) {
      const a = r * stride + i, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const addCap = (ring, flip) => {
    let cx = 0, cy = 0, cz = 0;
    ring.forEach((p) => { cx += p[0]; cy += p[1]; cz += p[2]; });
    cx /= N; cy /= N; cz /= N;
    const base = pos.length / 3;
    pos.push(cx, cy, cz); uv.push(0.5, 0.5);
    for (let i = 0; i <= N; i++) { const p = ring[i % N]; pos.push(p[0], p[1], p[2]); uv.push(0.5, 0.5); }
    for (let i = 0; i < N; i++) {
      if (flip) idx.push(base, base + 1 + i + 1, base + 1 + i);
      else idx.push(base, base + 1 + i, base + 1 + i + 1);
    }
  };
  if (capStart) addCap(rings[0], true);
  if (capEnd) addCap(rings[R - 1], false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Signed distance to a closed polygon (negative inside).
function sdPoly(px, py, poly) {
  let d = Infinity, inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = poly[i], b = poly[j];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    const wx = px - a[0], wy = py - a[1];
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    const dx = wx - ex * t, dy = wy - ey * t;
    d = Math.min(d, Math.hypot(dx, dy));
    if ((a[1] > py) !== (b[1] > py) && px < ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside ? -d : d;
}

// ---------------------------------------------------------------- model

export function createDeviceModel(THREE) {
  const root = new THREE.Group();
  root.name = 'sony-wh1000xm4';
  const model = new THREE.Group();
  model.name = 'xm4-mm';
  root.add(model);

  // materials
  const leatherBumpTex = leatherBump(THREE);
  const plasticBumpTex = plasticBump(THREE);
  const matShell = new THREE.MeshPhysicalMaterial({ color: 0x1b1b1d, roughness: 0.56, metalness: 0.0, clearcoat: 0.12, clearcoatRoughness: 0.6, bumpMap: plasticBumpTex, bumpScale: 0.015 });
  const matShellSoft = new THREE.MeshPhysicalMaterial({ color: 0x171719, roughness: 0.72, metalness: 0.0, bumpMap: plasticBumpTex, bumpScale: 0.02 });
  const matPanel = new THREE.MeshPhysicalMaterial({ color: 0x1d1d1f, roughness: 0.5, metalness: 0.0, clearcoat: 0.18, clearcoatRoughness: 0.5, bumpMap: plasticBumpTex, bumpScale: 0.012 });
  const matSlider = new THREE.MeshPhysicalMaterial({ color: 0x1a1a1c, roughness: 0.42, metalness: 0.15, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const matBandCushion = new THREE.MeshPhysicalMaterial({ color: 0x151517, roughness: 0.82, metalness: 0.0, bumpMap: leatherBumpTex, bumpScale: 0.05 });
  const matPad = new THREE.MeshPhysicalMaterial({ color: 0x1a1918, roughness: 0.62, metalness: 0.0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x3a3633), bumpMap: leatherBumpTex, bumpScale: 0.08 });
  const matCloth = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.95, map: clothTex(THREE, '#1e1d1c') });
  const matCopper = new THREE.MeshPhysicalMaterial({ color: 0xd49a6a, roughness: 0.3, metalness: 0.9, clearcoat: 0.2 });
  const matCopperDark = new THREE.MeshStandardMaterial({ color: 0x9c6a45, roughness: 0.45, metalness: 0.8 });
  const matGrille = new THREE.MeshStandardMaterial({ color: 0xffffff, map: grainyGrilleTex(THREE), roughness: 0.9 });
  const matBlack = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6 });
  const matButton = new THREE.MeshPhysicalMaterial({ color: 0x202022, roughness: 0.5, metalness: 0.0 });
  const matSeam = new THREE.MeshStandardMaterial({ color: 0x070708, roughness: 0.8 });

  const M = 96; // samples around cup cross-sections

  // ---------------- earcup geometry (built for wearer's LEFT, side sign +1; right is mirrored)
  // Cup local frame: a = outward axis (away from head), v = vertical, w = front/back.
  // Outline in (w, v), mm.
  const outline = ensureCCW(resampleClosed(roundedPoly([
    [-40, 2], [-35, 36], [-22, 52], [0, 55.5], [22, 52], [35, 36], [40, 2], [35, -33], [21, -49], [0, -52.5], [-21, -49], [-35, -33],
  ], 16, 8), M));

  const centroid = outline.reduce((s, p) => [s[0] + p[0] / M, s[1] + p[1] / M], [0, 0]);

  function ring(scale, a, off = [0, 0]) {
    return outline.map((p) => [
      a,
      centroid[1] + (p[1] - centroid[1]) * scale + off[1],
      centroid[0] + (p[0] - centroid[0]) * scale + off[0],
    ]);
  }

  // Outer housing: from pad side (a=0) to the outer rim.
  const housingRings = [
    ring(0.955, 0.0),
    ring(0.985, 1.5),
    ring(1.0, 5.0),
    ring(1.0, 19.0),
    ring(0.995, 22.5),
    ring(0.975, 25.0),
    ring(0.94, 26.6),
  ];
  const housingGeo = loft(THREE, housingRings, true, true);

  // Outer plate (the slightly raised oval panel), with a shallow dome.
  const plateBase = 25.6;
  const dome = (s) => plateBase + 2.6 * (1 - s * s) ** 0.8;
  const plateScales = [0.955, 0.95, 0.93, 0.88, 0.78, 0.64, 0.46, 0.26, 0.0];
  const plateRings = plateScales.map((s) => ring(Math.max(s, 0.0001), s === 0.955 ? plateBase - 0.2 : dome(s) - (s > 0.94 ? 1.2 : 0)));
  const plateGeo = loft(THREE, plateRings, false, false);
  // close the rim side of the plate
  const plateSideGeo = loft(THREE, [ring(0.955, plateBase - 1.4), ring(0.955, plateBase + 0.1)], false, false);

  // Seam groove between housing rim and plate
  const seamGeo = loft(THREE, [ring(0.966, plateBase - 1.6), ring(0.94, plateBase - 1.6)], false, false);

  // Earpad: plush ring, section swept around the outline.
  const padOuterScale = 0.985, padInnerScale = 0.66;
  const padMid = (padOuterScale + padInnerScale) / 2;
  const padHalfW = (padOuterScale - padInnerScale) / 2;
  // section: [radial fraction from mid (-1 outer .. +1 inner), height]
  const padSection = [
    [1.0, -1.0], [1.12, 3.0], [1.05, 11.0], [0.86, 17.5], [0.55, 21.6], [0.15, 23.4], [-0.3, 23.2], [-0.68, 20.8], [-0.95, 16.0], [-1.1, 9.0], [-1.12, 2.0], [-1.0, -1.0],
  ];
  const padRings = padSection.map(([rf, h]) => ring(padMid + rf * padHalfW, -h));
  const padGeo = loft(THREE, padRings, false, false);

  // Inner cloth across the pad opening, slightly recessed.
  const clothRings = [ring(padInnerScale + 0.03, -16.5), ring(0.4, -17.6), ring(0.0001, -18.0)];
  const clothGeo = loft(THREE, clothRings, false, false);

  // Cup placement
  const cupTiltZ = THREE.MathUtils.degToRad(15); // inward axis: bottoms closer to the head
  const cupYaw = THREE.MathUtils.degToRad(7);   // fronts slightly closer together
  const cupPos = [65.0, 56.0, 0];

  const ledMat = new THREE.MeshStandardMaterial({ color: 0x3b82ff, emissive: 0x2f7dff, emissiveIntensity: 1.4, roughness: 0.3 });
  const glowMat = new THREE.SpriteMaterial({ map: radialGlowTex(THREE), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });

  function makeCup(side) {
    // side = +1 left, -1 right
    const g = new THREE.Group();
    g.name = side > 0 ? 'earcup-left' : 'earcup-right';
    const inner = new THREE.Group();
    if (side < 0) inner.scale.x = -1;
    g.add(inner);

    inner.add(new THREE.Mesh(housingGeo, matShell));
    inner.add(new THREE.Mesh(plateGeo, matPanel));
    inner.add(new THREE.Mesh(plateSideGeo, matPanel));
    inner.add(new THREE.Mesh(seamGeo, matSeam));
    inner.add(new THREE.Mesh(padGeo, matPad));
    inner.add(new THREE.Mesh(clothGeo, matCloth));

    // plate surface height at local (w, v)
    const plateA = (w, v) => {
      const s = Math.min(1, Math.hypot((w - centroid[0]) / 40, (v - centroid[1]) / 54) / 0.955);
      return dome(s);
    };

    // copper-ringed feed-forward mic slot near the top edge of the outer plate
    {
      const w = 7.5, v = 43.0;
      const a = plateA(w, v);
      const rim = new THREE.Mesh(new THREE.CapsuleGeometry(1.55, 6.2, 6, 18), matCopper);
      rim.rotation.x = Math.PI / 2; // capsule axis along Z -> along w
      rim.rotation.z = Math.PI / 2;
      rim.scale.set(1, 1, 0.45);
      rim.position.set(a - 0.15, v, w);
      inner.add(rim);
      const slot = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 6.0, 4, 14), matGrille);
      slot.rotation.z = Math.PI / 2;
      slot.scale.set(1, 1, 0.35);
      slot.position.set(a + 0.35, v, w);
      inner.add(slot);
    }

    // debossed NFC mark low on the plate (left cup only on the real unit; kept subtle)
    if (side > 0) {
      const w = 1.0, v = -27.0;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), new THREE.MeshStandardMaterial({ map: nfcTex(THREE), transparent: true, roughness: 0.6, metalness: 0.2, depthWrite: false }));
      m.rotation.y = Math.PI / 2;
      m.position.set(plateA(w, v) + 0.08, v, w);
      inner.add(m);
    }

    // Bottom edge controls, placed on the housing underside.
    // local bottom surface near v ~ -50.
    const bottomY = (w) => {
      // find outline min v near given w
      let best = Infinity;
      outline.forEach((p) => { if (Math.abs(p[0] - w) < 4) best = Math.min(best, p[1]); });
      return best;
    };
    const putBottom = (mesh, w, a, sink = 0.4) => {
      mesh.position.set(a, bottomY(w) + sink, w);
      inner.add(mesh);
      return mesh;
    };

    if (side > 0) {
      // power button (round) with tiny blue LED beside it
      const pw = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.0, 24), matButton);
      putBottom(pw, 9, 12, 0.1);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8), ledMat);
      led.scale.y = 0.5;
      putBottom(led, 9, 18.5, -0.05);
      const glow = new THREE.Sprite(glowMat);
      glow.scale.set(7, 7, 1);
      glow.position.copy(led.position); glow.position.y -= 1.2;
      inner.add(glow);
      // custom / NC-ambient button
      const cu = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.0, 24), matButton);
      putBottom(cu, -12, 12, 0.1);
      // 3.5 mm jack
      const jackRing = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.8, 24), matShellSoft);
      putBottom(jackRing, 24, 12, 0.1);
      const jackHole = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 1.0, 20), matBlack);
      putBottom(jackHole, 24, 12, -0.1);
    } else {
      // USB-C charging port on the right cup
      const usb = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 5.6, 4, 12), matBlack);
      usb.rotation.x = Math.PI / 2;
      usb.scale.set(1, 0.45, 1);
      putBottom(usb, 8, 12, -0.1);
      const usbRim = new THREE.Mesh(new THREE.CapsuleGeometry(1.95, 5.8, 4, 12), matShellSoft);
      usbRim.rotation.x = Math.PI / 2;
      usbRim.scale.set(1, 0.3, 1);
      putBottom(usbRim, 8, 12, 0.25);
    }

    // feedback mic: tiny pinhole on the inner baffle next to the cloth
    {
      const fb = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.6, 10), matBlack);
      fb.rotation.z = Math.PI / 2;
      fb.position.set(-1.0, -30, 24);
      inner.add(fb);
    }

    g.position.set(side * cupPos[0], cupPos[1], cupPos[2]);
    g.rotation.order = 'ZYX';
    g.rotation.z = side * cupTiltZ;
    g.rotation.y = side * cupYaw;
    return g;
  }

  model.add(makeCup(1));
  model.add(makeCup(-1));

  // ---------------- headband arch + slider arms + yokes (one continuous swept band)
  // Centreline in the XY plane, from left yoke tip over the top to right yoke tip.
  const bandPts = [
    [-81.8, 50], [-83.2, 62], [-84.5, 75], [-86.2, 100], [-86.0, 130], [-83.8, 158], [-79.5, 183], [-71.5, 205],
    [-58.5, 222.5], [-41, 235.5], [-21, 243.8], [0, 246.5],
    [21, 243.8], [41, 235.5], [58.5, 222.5], [71.5, 205], [79.5, 183], [83.8, 158],
    [86.0, 130], [86.2, 100], [84.5, 75], [83.2, 62], [81.8, 50],
  ].map((p) => new THREE.Vector3(p[0], p[1], 0));
  const bandCurve = new THREE.CatmullRomCurve3(bandPts, false, 'centripetal');

  // cross-section of the band: rounded rectangle, half-width along Z (hw), half-thickness radial (ht)
  function bandSection(hw, ht, r, n = 5) {
    const pts = roundedPoly([[hw, ht], [-hw, ht], [-hw, -ht], [hw, -ht]], r, n);
    return ensureCCW(pts);
  }

  function sweepBand(samples, sectionFn, radialOffset = 0) {
    const rings = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const p = bandCurve.getPointAt(t);
      const tan = bandCurve.getTangentAt(t);
      // outward normal in XY
      let nx = tan.y, ny = -tan.x;
      if (nx * p.x + ny * (p.y - 150) < 0) { nx = -nx; ny = -ny; }
      const sec = sectionFn(t, p);
      const ringPts = sec.map(([u, v]) => [
        p.x + nx * (v + radialOffset),
        p.y + ny * (v + radialOffset),
        u,
      ]);
      rings.push(ringPts);
    }
    return loft(THREE, rings, true, true);
  }

  const S = 260;
  // outer shell: wider near the yokes
  const shellSection = (t) => {
    const e = Math.abs(t - 0.5) * 2; // 0 top, 1 ends
    const hw = 15.2 + 4.6 * Math.max(0, (e - 0.62) / 0.38) ** 1.4;
    return bandSection(hw, 3.3, 2.2, 5);
  };
  model.add(new THREE.Mesh(sweepBand(S, shellSection, 0), matShell));

  // slider arm segments: the lower portions have a slightly prouder, smoother surface
  const sliderSection = (t) => {
    const e = Math.abs(t - 0.5) * 2;
    const hw = 15.2 + 4.6 * Math.max(0, (e - 0.62) / 0.38) ** 1.4;
    return bandSection(hw + 0.15, 3.45, 2.2, 5);
  };
  const sliderBand = (t0, t1) => {
    const rings = [];
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const t = t0 + (t1 - t0) * (i / n);
      const p = bandCurve.getPointAt(t);
      const tan = bandCurve.getTangentAt(t);
      let nx = tan.y, ny = -tan.x;
      if (nx * p.x + ny * (p.y - 150) < 0) { nx = -nx; ny = -ny; }
      rings.push(sliderSection(t).map(([u, v]) => [p.x + nx * v, p.y + ny * v, u]));
    }
    return loft(THREE, rings, true, true);
  };
  model.add(new THREE.Mesh(sliderBand(0.0, 0.27), matSlider));
  model.add(new THREE.Mesh(sliderBand(0.73, 1.0), matSlider));

  // seam lines where headband meets the slider arms (around t=0.2 and 0.8)
  [0.27, 0.73].forEach((t) => {
    const p = bandCurve.getPointAt(t);
    const tan = bandCurve.getTangentAt(t);
    const seam = new THREE.Mesh(sweepBand(S, (tt) => bandSection(21.5, 3.75, 2.4, 4), 0), matSeam);
    // clip by scaling? Instead build a thin ring: simpler to build a short sweep
    seam.geometry.dispose();
    const rings = [];
    [t - 0.0035, t + 0.0035].forEach((tt) => {
      const q = bandCurve.getPointAt(tt);
      const tg = bandCurve.getTangentAt(tt);
      let nx = tg.y, ny = -tg.x;
      if (nx * q.x + ny * (q.y - 150) < 0) { nx = -nx; ny = -ny; }
      rings.push(bandSection(15.45, 3.5, 2.2, 4).map(([u, v]) => [q.x + nx * v, q.y + ny * v, u]));
    });
    model.add(new THREE.Mesh(loft(THREE, rings, true, true), matSeam));
  });

  // headband cushion on the inside of the arch (top portion only)
  {
    const rings = [];
    const n = 90, t0 = 0.27, t1 = 0.73;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const t = t0 + (t1 - t0) * f;
      const p = bandCurve.getPointAt(t);
      const tan = bandCurve.getTangentAt(t);
      let nx = tan.y, ny = -tan.x;
      if (nx * p.x + ny * (p.y - 150) < 0) { nx = -nx; ny = -ny; }
      const taper = Math.min(1, Math.sin(Math.PI * f) * 2.2);
      const thick = 2.0 + 7.0 * taper; // cushion depth inward
      const hw = 15.6 * (0.75 + 0.25 * taper);
      // section from outer shell inner face inward
      const sec = bandSection(hw, thick / 2, Math.min(hw, thick / 2) * 0.8, 5);
      const off = -3.3 - thick / 2 + 0.6;
      rings.push(sec.map(([u, v]) => [p.x + nx * (v + off), p.y + ny * (v + off), u]));
    }
    model.add(new THREE.Mesh(loft(THREE, rings, true, true), matBandCushion));
  }

  // ---------------- yokes: the arms widen and wrap onto the top of each cup
  // Built in cup-local-ish frame but placed in world. Use a plate whose outline (in w,v of cup side)
  // covers the top of the cup and rises to meet the slider arm.
  function makeYoke(side) {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    if (side < 0) inner.scale.x = -1;
    g.add(inner);
    // outline in (w, v), v up, w front/back.
    // Top matches the slider arm body (hw ~15.6) and stops at the arm end so no rectangular tab sticks above it.
    // Bottom: a smooth arch that follows the top of the cup and overlaps the cup shell.
    const pts = ensureCCW(resampleClosed(roundedPoly([
      [-15.6, 50], [-16.2, 42], [-21.5, 34], [-24.5, 26], [-28.5, 18], [-30.5, 12], [-28.5, 8.5],
      [-20, 13.5], [-10, 17.5], [0, 19], [10, 17.5], [20, 13.5],
      [28.5, 8.5], [30.5, 12], [28.5, 18], [24.5, 26], [21.5, 34], [16.2, 42], [15.6, 50],
    ], 4, 5), 96));
    const c = pts.reduce((s, p) => [s[0] + p[0] / 96, s[1] + p[1] / 96], [0, 0]);
    const yr = (scale, a) => pts.map((p) => [a, c[1] + (p[1] - c[1]) * scale, c[0] + (p[0] - c[0]) * scale]);
    // inner face starts inside the cup shell (shell outer ~a=26) -> solid overlap, no gap
    const rings = [
      yr(0.985, 17.0),
      yr(1.0, 21.0),
      yr(1.0, 27.5),
      yr(0.99, 29.6),
      yr(0.955, 31.0),
      yr(0.001, 31.5),
    ];
    inner.add(new THREE.Mesh(loft(THREE, rings, true, false), matShell));

    // swivel hinges: pivot barrels on the front and back of the cup, partly sunk into the cup
    // shell and into the lower tips of the yoke, so the cup hangs from the yoke on both sides.
    [-1, 1].forEach((sgn) => {
      const piv = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 9.0, 28), matSlider);
      piv.rotation.z = Math.PI / 2; // axis along a (outward)
      piv.position.set(21.5, 12.0, sgn * 29.0);
      inner.add(piv);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.8, 24), matShellSoft);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(26.2, 12.0, sgn * 29.0);
      inner.add(cap);
    });

    // copper SONY wordmark on the yoke face
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), new THREE.MeshStandardMaterial({
      map: sonyLogoTex(THREE, side < 0), transparent: true, roughness: 0.35, metalness: 0.7, depthWrite: false,
    }));
    logo.rotation.y = Math.PI / 2;
    logo.position.set(31.65, 27.0, 0);
    inner.add(logo);

    g.position.set(side * cupPos[0], cupPos[1], cupPos[2]);
    g.rotation.order = 'ZYX';
    g.rotation.z = side * cupTiltZ;
    g.rotation.y = side * cupYaw;
    return g;
  }
  model.add(makeYoke(1));
  model.add(makeYoke(-1));

  // ---------------- mirrored parts (right cup / yoke use scale.x = -1) and a few lofts have
  // inward-facing triangles, so their outer faces get culled and the cups look hollow/detached.
  // Draw both sides so every surface renders regardless of winding.
  model.traverse((o) => {
    if (!o.isMesh && !o.isSprite) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => { if (m && !m.transparent) m.side = THREE.DoubleSide; });
  });

  // ---------------- fit: scale to ~1.7 and centre at origin
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const k = TARGET_SIZE / Math.max(size.x, size.y, size.z);
  model.scale.setScalar(k);
  model.position.copy(center).multiplyScalar(-k);

  const anim = new THREE.Group();
  // re-parent so root animation does not fight external placement
  root.remove(model);
  anim.add(model);
  root.add(anim);

  function animate(timeSec, isActive) {
    if (isActive) {
      anim.position.y = Math.sin(timeSec * 1.1) * 0.025;
      anim.rotation.y = Math.sin(timeSec * 0.45) * 0.12;
      anim.rotation.z = Math.sin(timeSec * 0.7) * 0.015;
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.4);
      ledMat.emissiveIntensity = 0.7 + 1.3 * pulse;
      glowMat.opacity = 0.25 + 0.5 * pulse;
    } else {
      anim.position.y = 0;
      anim.rotation.y = 0;
      anim.rotation.z = 0;
      ledMat.emissiveIntensity = 0.35;
      glowMat.opacity = 0.08;
    }
  }
  animate(0, false);

  return { group: root, animate };
}
