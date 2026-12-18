// Isaac's distressed brown leather front-zip Dr. Martens platform boots (pair)
// Pure browser ES module, zero imports. Pass the THREE namespace to createDocMartensBoots(THREE, opts).
// Real-world meters scale: 1 unit = 1 meter. Each boot ~0.29m long (Z) x ~0.11m wide (X) x ~0.20m tall (Y),
// soles resting flat at y = 0. +Z is the toe direction, +Y is up.
// The pair is arranged casually kicked off: left boot angled about +14 deg, right boot angled about -24 deg.

export const DEVICE_META = {
  id: 'doc-martens-boots',
  title: "Isaac's Dr. Martens Front-Zip Platform Boots",
  name: 'Dr. Martens Brown Front-Zip Platform Boots',
  brand: 'Dr. Martens',
  model: 'Front-Zip Platform Boot (Jadon style)',
  category: 'footwear',
  setupGroup: 'Bedroom Decor',
  subFormat: 'Pair of Distressed Brown Leather Platform Boots',
  notes: 'Pair of distressed Crazy Horse brown leather front-zip Dr. Martens platform boots with scuffed cap toes, double-row cap-toe stitching, chunky charcoal lugged AirWair soles with yellow welt stitching, antique-brass center zippers and eyelets, loose dark brown laces, hollow suede-lined shafts, and woven AirWair heel loops.',
  dimensionsMm: { w: 330, d: 430, h: 235 },
  accentColor: '#f2cf1d',
};

export function createDocMartensBoots(THREE, opts = {}) {
  const group = new THREE.Group();
  group.name = 'doc-martens-boots';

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
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  // piecewise smooth interpolation through [x, y] keys
  function curveKeys(keys, x) {
    if (x <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [x0, y0] = keys[i], [x1, y1] = keys[i + 1];
      if (x <= x1) return lerp(y0, y1, smooth((x - x0) / (x1 - x0)));
    }
    return keys[keys.length - 1][1];
  }

  // ---------------- procedural textures ----------------
  function leatherCanvas(seed, base) {
    const S = 1024;
    const c = makeCanvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');
    const rnd = mulberry32(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    // large cloudy tonal variation (Crazy Horse pull-up leather)
    for (let i = 0; i < 260; i++) {
      const x = rnd() * S, y = rnd() * S, r = 30 + rnd() * 140;
      const light = rnd() > 0.45;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, light ? 'rgba(150,104,62,' + (0.05 + rnd() * 0.12) + ')' : 'rgba(40,22,12,' + (0.06 + rnd() * 0.14) + ')');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // fine leather grain
    const img = g.getImageData(0, 0, S, S);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 26;
      d[i] += n; d[i + 1] += n * 0.9; d[i + 2] += n * 0.8;
    }
    g.putImageData(img, 0, 0);
    // pores
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = 'rgba(25,14,8,' + (0.05 + rnd() * 0.12) + ')';
      g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    }
    // scuffs and scratches revealing lighter tan
    for (let i = 0; i < 140; i++) {
      const x = rnd() * S, y = rnd() * S;
      const len = 8 + rnd() * 60, ang = rnd() * Math.PI * 2;
      g.strokeStyle = 'rgba(176,132,86,' + (0.08 + rnd() * 0.2) + ')';
      g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(ang) * len * 0.5 + (rnd() - 0.5) * 10, y + Math.sin(ang) * len * 0.5 + (rnd() - 0.5) * 10, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }
    // crease lines: soft dark grooves with a lighter edge
    for (let i = 0; i < 34; i++) {
      const x = rnd() * S, y = rnd() * S;
      const len = 60 + rnd() * 200, ang = (rnd() - 0.5) * 1.2 + (rnd() > 0.5 ? 0 : Math.PI / 2);
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const cx = x + dx * len * 0.5 + (rnd() - 0.5) * 40, cy = y + dy * len * 0.5 + (rnd() - 0.5) * 40;
      g.strokeStyle = 'rgba(30,16,9,0.32)';
      g.lineWidth = 1.4 + rnd() * 2;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, x + dx * len, y + dy * len); g.stroke();
      g.strokeStyle = 'rgba(168,124,80,0.22)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x + 2, y + 2); g.quadraticCurveTo(cx + 2, cy + 2, x + dx * len + 2, y + dy * len + 2); g.stroke();
    }
    return c;
  }

  function bumpFrom(src, contrast = 1) {
    if (!src) return null;
    const c = makeCanvas(src.width, src.height);
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      const v = clamp(128 + (l - 90) * contrast, 0, 255);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function roughCanvas(seed) {
    const S = 512;
    const c = makeCanvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');
    const rnd = mulberry32(seed);
    g.fillStyle = '#b4b4b4';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 160; i++) {
      const x = rnd() * S, y = rnd() * S, r = 15 + rnd() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const v = rnd() > 0.5 ? 255 : 120;
      grd.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',0.35)');
      grd.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    return c;
  }

  // toe-cap scuff overlay: transparent canvas with lighter tan worn patches, drawn on a second shell
  function scuffCanvas(seed) {
    const S = 512;
    const c = makeCanvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');
    const rnd = mulberry32(seed);
    g.clearRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 55;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(150,116,80,' + (0.18 + rnd() * 0.3) + ')');
      grd.addColorStop(1, 'rgba(150,116,80,0)');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(x, y, r, r * (0.4 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = 'rgba(120,92,64,' + (0.15 + rnd() * 0.3) + ')';
      g.lineWidth = 1 + rnd() * 2.5;
      const x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (10 + rnd() * 50), y + Math.sin(a) * (10 + rnd() * 50)); g.stroke();
    }
    return c;
  }

  function suedeCanvas(seed) {
    const S = 256;
    const c = makeCanvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');
    const rnd = mulberry32(seed);
    g.fillStyle = '#3a2a22';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 6000; i++) {
      const v = rnd();
      g.fillStyle = v > 0.5 ? 'rgba(90,66,50,' + rnd() * 0.3 + ')' : 'rgba(15,9,6,' + rnd() * 0.3 + ')';
      g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    return c;
  }

  function soleCanvas(seed) {
    const S = 256;
    const c = makeCanvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');
    const rnd = mulberry32(seed);
    g.fillStyle = '#26262a';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(80,80,84,0.18)' : 'rgba(0,0,0,0.2)';
      g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // dust and scuffs on the sole edge
    for (let i = 0; i < 30; i++) {
      g.fillStyle = 'rgba(120,112,100,' + rnd() * 0.12 + ')';
      g.beginPath(); g.ellipse(rnd() * S, rnd() * S, 5 + rnd() * 20, 3 + rnd() * 8, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
    return c;
  }

  function pullTabCanvas() {
    const c = makeCanvas(256, 96);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = '#9a7a3c';
    g.fillRect(0, 0, 256, 96);
    const rnd = mulberry32(7);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(200,170,100,0.15)' : 'rgba(60,40,15,0.15)';
      g.fillRect(rnd() * 256, rnd() * 96, 1 + rnd() * 3, 1);
    }
    g.strokeStyle = '#3b2a10';
    g.lineWidth = 4;
    g.strokeRect(6, 6, 244, 84);
    g.fillStyle = '#2e2009';
    g.font = 'bold 40px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Dr. Martens', 128, 50);
    return c;
  }

  function airWairCanvas() {
    // ribbon strip: long axis vertical in the texture (loop direction)
    const c = makeCanvas(128, 512);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = '#2a1d15';
    g.fillRect(0, 0, 128, 512);
    const rnd = mulberry32(11);
    // woven texture
    for (let y = 0; y < 512; y += 3) {
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(0, y, 128, 1);
    }
    for (let x = 0; x < 128; x += 3) {
      g.fillStyle = 'rgba(120,90,60,0.10)';
      g.fillRect(x, 0, 1, 512);
    }
    // yellow stitched edge borders
    g.strokeStyle = '#e8c21a';
    g.lineWidth = 5;
    g.setLineDash([9, 5]);
    g.beginPath(); g.moveTo(12, 0); g.lineTo(12, 512); g.moveTo(116, 0); g.lineTo(116, 512); g.stroke();
    g.setLineDash([]);
    // lettering runs along the ribbon, repeated
    g.save();
    g.translate(64, 256);
    g.rotate(-Math.PI / 2);
    g.fillStyle = '#f2cf1d';
    g.font = 'bold 62px Arial, Helvetica, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('AirWair', 0, 4);
    g.restore();
    for (let i = 0; i < 600; i++) {
      g.fillStyle = 'rgba(255,255,255,' + rnd() * 0.04 + ')';
      g.fillRect(rnd() * 128, rnd() * 512, 1, 1);
    }
    return c;
  }

  function laceCanvas() {
    const c = makeCanvas(64, 256);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = '#2b1e16';
    g.fillRect(0, 0, 64, 256);
    g.strokeStyle = 'rgba(90,66,48,0.55)';
    g.lineWidth = 3;
    for (let y = -64; y < 300; y += 10) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 32); g.stroke();
      g.beginPath(); g.moveTo(64, y); g.lineTo(0, y + 32); g.stroke();
    }
    return c;
  }

  // ---------------- materials (shared by both boots) ----------------
  const leatherC = leatherCanvas(21, '#5a3b26');
  const leatherTex = texFrom(leatherC, true);
  const leatherBump = texFrom(bumpFrom(leatherC, 1.0), false);
  const roughTex = texFrom(roughCanvas(5), false);
  const leatherMat = new THREE.MeshStandardMaterial({
    color: leatherTex ? 0xffffff : 0x5a3b26, map: leatherTex, bumpMap: leatherBump, bumpScale: 0.0006,
    roughnessMap: roughTex, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide,
  });
  const capScuff = texFrom(scuffCanvas(33), true);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: capScuff, transparent: true, roughness: 0.75, metalness: 0,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
  });
  const darkLeatherMat = new THREE.MeshStandardMaterial({ color: 0x3a2619, roughness: 0.7, metalness: 0.02, side: THREE.DoubleSide });
  const suedeTex = texFrom(suedeCanvas(9), true);
  const liningMat = new THREE.MeshStandardMaterial({ color: suedeTex ? 0xffffff : 0x3a2a22, map: suedeTex, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  const insoleMat = new THREE.MeshStandardMaterial({ color: 0x2a1f19, roughness: 0.95, metalness: 0 });
  const soleC = soleCanvas(3);
  const soleTex = texFrom(soleC, true);
  const soleMat = new THREE.MeshStandardMaterial({ color: soleTex ? 0xffffff : 0x26262a, map: soleTex, roughness: 0.82, metalness: 0.02 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.9, metalness: 0 });
  const weltMat = new THREE.MeshStandardMaterial({ color: 0x1d1c1e, roughness: 0.8, metalness: 0 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2cf1d, roughness: 0.55, metalness: 0 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xa8843f, roughness: 0.36, metalness: 0.85 });
  const brassDarkMat = new THREE.MeshStandardMaterial({ color: 0x6e5426, roughness: 0.45, metalness: 0.8 });
  const zipTapeMat = new THREE.MeshStandardMaterial({ color: 0x1e1712, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  const tabTex = texFrom(pullTabCanvas(), true);
  const tabMat = new THREE.MeshStandardMaterial({ color: tabTex ? 0xffffff : 0x9a7a3c, map: tabTex, roughness: 0.38, metalness: 0.8 });
  const loopTex = texFrom(airWairCanvas(), true);
  const loopMat = new THREE.MeshStandardMaterial({ color: loopTex ? 0xffffff : 0x2a1d15, map: loopTex, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  const laceTex = texFrom(laceCanvas(), true);
  if (laceTex) { laceTex.wrapS = laceTex.wrapT = THREE.RepeatWrapping; laceTex.repeat.set(1, 8); }
  const laceMat = new THREE.MeshStandardMaterial({ color: laceTex ? 0xffffff : 0x2b1e16, map: laceTex, roughness: 0.9, metalness: 0 });
  const agletMat = new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.6, metalness: 0.1 });
  const stitchMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.8, metalness: 0 });
  const stitchTanMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8, metalness: 0 });

  // ---------------- boot shape definitions ----------------
  const Z_HEEL = -0.145, Z_TOE = 0.145;
  const SOLE_TOP = 0.036;        // top of platform sole / welt
  const SOLE_MID_TOP = 0.040;    // welt lip top

  function soleHalfWidth(z) {
    return curveKeys([
      [Z_HEEL, 0.0], [-0.140, 0.022], [-0.130, 0.034], [-0.112, 0.0415], [-0.085, 0.0435],
      [-0.05, 0.0435], [-0.015, 0.047], [0.02, 0.0525], [0.055, 0.0555], [0.09, 0.0545],
      [0.115, 0.049], [0.132, 0.037], [0.141, 0.021], [Z_TOE, 0.0],
    ], z);
  }
  // upper footprint is inset from the sole edge
  function upperHalfWidth(z) {
    return Math.max(0, soleHalfWidth(z) - 0.0062);
  }
  // height of the top ridge of the foot part (vamp) above ground
  function vampTop(z) {
    return curveKeys([
      [Z_HEEL, 0.100], [-0.12, 0.104], [-0.08, 0.104], [-0.045, 0.100], [-0.02, 0.092],
      [0.01, 0.081], [0.04, 0.072], [0.075, 0.066], [0.11, 0.060], [0.13, 0.053], [Z_TOE, 0.040],
    ], z);
  }

  function outlinePoints(hwFn, n, inset = 0) {
    const pts = [];
    const zs = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // concentrate samples at rounded ends
      const z = Z_HEEL + (Z_TOE - Z_HEEL) * (0.5 - 0.5 * Math.cos(Math.PI * t));
      zs.push(z);
    }
    for (let i = 1; i < n; i++) pts.push(new THREE.Vector2(hwFn(zs[i]) - inset, zs[i]));
    for (let i = n - 1; i > 0; i--) pts.push(new THREE.Vector2(-(hwFn(zs[i]) - inset), zs[i]));
    return pts;
  }

  // map 2D outline (x, z) into shape coords so that after rotateX(-PI/2) z stays z: shape y = -z
  function shapeFromOutline(pts) {
    const s = new THREE.Shape();
    s.moveTo(pts[0].x, -pts[0].y);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i].x, -pts[i].y);
    s.closePath();
    return s;
  }

  function extrudedFootprint(hwFn, height, y0, bevel, inset = 0) {
    const pts = outlinePoints(hwFn, 72, inset);
    const geo = new THREE.ExtrudeGeometry(shapeFromOutline(pts), {
      depth: height - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4,
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeBoundingBox();
    geo.translate(0, y0 - geo.boundingBox.min.y, 0);
    return geo;
  }

  // perimeter samples with outward normals and tangents
  function perimeter(hwFn, n, inset = 0) {
    const pts = outlinePoints(hwFn, n, inset).map(p => new THREE.Vector2(p.x, p.y));
    const out = [];
    const L = pts.length;
    let dist = 0;
    for (let i = 0; i < L; i++) {
      const p = pts[i], prev = pts[(i - 1 + L) % L], next = pts[(i + 1) % L];
      const tx = next.x - prev.x, tz = next.y - prev.y;
      const tl = Math.hypot(tx, tz) || 1;
      let nx = tz / tl, nz = -tx / tl;
      // orient outward (away from center line x=0, z=0)
      if (nx * p.x + nz * p.y < 0) { nx = -nx; nz = -nz; }
      if (i > 0) dist += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
      out.push({ x: p.x, z: p.y, nx, nz, tx: tx / tl, tz: tz / tl, dist });
    }
    return out;
  }

  // ---------------- foot upper loft ----------------
  const NSEG = 40; // across the cross-section
  function sectionPoint(z, a, inflate = 0) {
    const hw = upperHalfWidth(z) + inflate;
    const y0 = SOLE_TOP - 0.004;
    const y1 = vampTop(z) + inflate;
    const x = -Math.cos(a) * hw;
    const s = Math.pow(Math.sin(a), 0.62);
    const y = y0 + (y1 - y0) * s;
    return new THREE.Vector3(x, y, z);
  }

  function buildFootUpper(zStart, zEnd, inflate, mat, name) {
    const NZ = 64;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= NZ; i++) {
      const z = lerp(zStart, zEnd, i / NZ);
      for (let j = 0; j <= NSEG; j++) {
        const a = Math.PI * j / NSEG;
        const p = sectionPoint(z, a, inflate);
        pos.push(p.x, p.y, p.z);
        uv.push(j / NSEG, (z - Z_HEEL) / (Z_TOE - Z_HEEL));
      }
    }
    const row = NSEG + 1;
    for (let i = 0; i < NZ; i++) {
      for (let j = 0; j < NSEG; j++) {
        const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    return m;
  }

  // cap closing the heel back or toe tip of the foot upper
  function buildEndCap(z, dir, mat) {
    const hw = upperHalfWidth(z);
    const depth = dir < 0 ? 0.006 : 0.008;
    const rings = 8;
    const pos = [], uv = [], idx = [];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const phi = t * Math.PI / 2;
      const sc = Math.cos(phi);
      const zz = z + dir * depth * Math.sin(phi);
      for (let j = 0; j <= NSEG; j++) {
        const a = Math.PI * j / NSEG;
        const p = sectionPoint(z, a, 0);
        const yc = SOLE_TOP + 0.012;
        pos.push(p.x * sc, yc + (p.y - yc) * sc, zz);
        uv.push(j / NSEG, t);
      }
    }
    const row = NSEG + 1;
    for (let r = 0; r < rings; r++) for (let j = 0; j < NSEG; j++) {
      const a = r * row + j, b = a + 1, c = a + row, d = c + 1;
      if (dir < 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }

  // ---------------- ankle shaft ----------------
  // shaft center and radii as function of height
  const SHAFT_CZ = -0.064;
  function shaftShape(y) {
    const t = clamp((y - 0.08) / (0.196 - 0.08), 0, 1);
    return {
      rx: lerp(0.0435, 0.0505, smooth(t)) + 0.002 * Math.sin(t * Math.PI),
      rz: lerp(0.056, 0.062, smooth(t)),
      cz: SHAFT_CZ + lerp(0, -0.004, t),
    };
  }
  // top rim is slightly wavy and lower at the front
  function rimHeight(theta) {
    // theta 0 = front (+Z side)
    return 0.196 - 0.006 * (0.5 + 0.5 * Math.cos(theta)) + 0.002 * Math.cos(2 * theta);
  }
  const SHAFT_SEG = 72;
  function shaftPoint(y, theta, inset, out = new THREE.Vector3()) {
    const s = shaftShape(y);
    return out.set(Math.sin(theta) * (s.rx - inset), y, s.cz + Math.cos(theta) * (s.rz - inset));
  }
  function shaftNormal(y, theta, out = new THREE.Vector3()) {
    const s = shaftShape(y);
    return out.set(Math.sin(theta) / s.rx, 0, Math.cos(theta) / s.rz).normalize();
  }

  function buildShaftWall(inset, mat, yBottom, name) {
    const NY = 18;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= SHAFT_SEG; j++) {
      const theta = (j / SHAFT_SEG) * Math.PI * 2;
      const top = rimHeight(theta) - (inset > 0 ? 0.0015 : 0);
      for (let i = 0; i <= NY; i++) {
        const y = lerp(yBottom, top, i / NY);
        const p = shaftPoint(y, theta, inset);
        pos.push(p.x, p.y, p.z);
        uv.push(j / SHAFT_SEG, i / NY);
      }
    }
    const col = NY + 1;
    for (let j = 0; j < SHAFT_SEG; j++) for (let i = 0; i < NY; i++) {
      const a = j * col + i, b = a + 1, c = a + col, d = c + 1;
      if (inset > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    return m;
  }

  // rounded collar rim connecting outer shell to inner lining
  function buildCollarRim() {
    const NR = 8;
    const thick = 0.0042;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= SHAFT_SEG; j++) {
      const theta = (j / SHAFT_SEG) * Math.PI * 2;
      const top = rimHeight(theta);
      for (let k = 0; k <= NR; k++) {
        const ph = Math.PI * k / NR; // 0 outer, PI inner
        const inset = thick * 0.5 * (1 - Math.cos(ph)) + 0.0;
        const y = top + Math.sin(ph) * 0.0022 - (k === NR ? 0.0015 : 0);
        const p = shaftPoint(y, theta, inset);
        pos.push(p.x, p.y, p.z);
        uv.push(j / SHAFT_SEG, k / NR);
      }
    }
    const col = NR + 1;
    for (let j = 0; j < SHAFT_SEG; j++) for (let k = 0; k < NR; k++) {
      const a = j * col + k, b = a + 1, c = a + col, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, leatherMat);
  }

  // collar edge stitching just below the rim
  function buildCollarStitch() {
    const g = new THREE.Group();
    const count = 110;
    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2;
      const y = rimHeight(theta) - 0.007;
      const p = shaftPoint(y, theta, -0.0004);
      const n = shaftNormal(y, theta);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.0009, 0.0006), stitchTanMat);
      s.position.copy(p);
      s.lookAt(p.clone().add(n));
      const tn = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
      s.rotateOnWorldAxis(n, Math.atan2(0, 1));
      s.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p.clone().add(tn), p, new THREE.Vector3(0, 1, 0)));
      g.add(s);
    }
    return g;
  }

  function ellipsePlate(y, inset, mat, name) {
    const s = shaftShape(y);
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, s.rx - inset, s.rz - inset, 0, Math.PI * 2, false, 0);
    const geo = new THREE.ShapeGeometry(shape, 48);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, y, s.cz);
    m.name = name;
    return m;
  }

  // ---------------- stitches helper ----------------
  function stitchAlong(points, mat, spacing = 0.0042, len = 0.0026, lift = 0.0006) {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(points);
    const total = curve.getLength();
    const n = Math.max(2, Math.floor(total / spacing));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const s = new THREE.Mesh(new THREE.BoxGeometry(len, 0.0008, 0.0009), mat);
      s.position.copy(p);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan.clone().normalize());
      s.quaternion.copy(q);
      g.add(s);
    }
    return g;
  }

  // point on the upper surface, a = 0 left side ... PI/2 top ... PI right side
  function upperSurface(z, a, lift = 0) {
    return sectionPoint(z, a, lift);
  }

  // ---------------- one boot ----------------
  function makeBoot(seedShift) {
    const boot = new THREE.Group();

    // sole: main platform body, slightly narrower waist, plus welt lip
    const sole = new THREE.Mesh(extrudedFootprint(soleHalfWidth, 0.0335, 0.0, 0.0018), soleMat);
    sole.name = 'platform-sole';
    boot.add(sole);
    // welt lip: thin band at top of sole, slightly proud
    const welt = new THREE.Mesh(extrudedFootprint((z) => soleHalfWidth(z) + 0.0009, 0.006, 0.0315, 0.0008), weltMat);
    welt.name = 'welt';
    boot.add(welt);

    // vertical ribbed grooves around the sole edge
    const per = perimeter(soleHalfWidth, 200);
    const totalLen = per[per.length - 1].dist + Math.hypot(per[0].x - per[per.length - 1].x, per[0].z - per[per.length - 1].z);
    const grooveCount = Math.round(totalLen / 0.0046);
    const grooveGeo = new THREE.BoxGeometry(0.0019, 0.024, 0.0014);
    const grooves = new THREE.InstancedMesh(grooveGeo, grooveMat, grooveCount);
    const dummy = new THREE.Object3D();
    {
      // resample perimeter by arc length
      const samples = resamplePerimeter(per, grooveCount);
      samples.forEach((s, i) => {
        dummy.position.set(s.x - s.nx * 0.0002, 0.0165, s.z - s.nz * 0.0002);
        dummy.rotation.set(0, Math.atan2(s.nx, s.nz), 0);
        dummy.updateMatrix();
        grooves.setMatrixAt(i, dummy.matrix);
      });
    }
    grooves.name = 'sole-rib-grooves';
    boot.add(grooves);

    // yellow dashed welt stitching around the rim
    const stitchCount = Math.round(totalLen / 0.0062);
    const weltStitchGeo = new THREE.BoxGeometry(0.0036, 0.0013, 0.0011);
    const weltStitch = new THREE.InstancedMesh(weltStitchGeo, yellowMat, stitchCount);
    resamplePerimeter(per, stitchCount).forEach((s, i) => {
      dummy.position.set(s.x + s.nx * 0.0006, 0.0342, s.z + s.nz * 0.0006);
      dummy.rotation.set(0, Math.atan2(s.nx, s.nz) + Math.PI / 2, 0.0);
      // tilt the dash slightly following the welt, dash long axis along tangent
      dummy.updateMatrix();
      weltStitch.setMatrixAt(i, dummy.matrix);
    });
    weltStitch.name = 'yellow-welt-stitching';
    boot.add(weltStitch);

    // foot upper
    const zHeelEnd = Z_HEEL + 0.004, zToeEnd = Z_TOE - 0.004;
    boot.add(buildFootUpper(zHeelEnd, zToeEnd, 0, leatherMat, 'foot-upper'));
    boot.add(buildEndCap(zHeelEnd, -1, leatherMat));
    boot.add(buildEndCap(zToeEnd, 1, leatherMat));
    // bottom filler under the upper so nothing shows hollow from low angles
    const filler = new THREE.Mesh(extrudedFootprint(upperHalfWidth, 0.01, SOLE_TOP - 0.008, 0), darkLeatherMat);
    boot.add(filler);

    // scuffed toe cap overlay (front portion)
    const capStart = 0.052;
    boot.add(buildFootUpper(capStart, zToeEnd, 0.0007, capMat, 'cap-toe-scuffs'));
    const tipScuff = buildEndCap(zToeEnd, 1, capMat);
    tipScuff.scale.set(1.01, 1.01, 1.02);
    boot.add(tipScuff);

    // double-row cap-toe seam stitching: seam across the toe at z = capStart, curving forward at the sides
    for (const rowOff of [0, 0.0032]) {
      const pts = [];
      for (let j = 0; j <= 48; j++) {
        const a = Math.PI * (0.04 + 0.92 * j / 48);
        const side = Math.abs(Math.cos(a));
        const z = capStart - rowOff - 0.012 * side * side;
        pts.push(upperSurface(z, a, 0.0012));
      }
      boot.add(stitchAlong(pts, stitchMat, 0.0044, 0.0024));
    }

    // ankle shaft: outer leather, inner suede lining, collar rim, dark interior
    boot.add(buildShaftWall(0, leatherMat, 0.046, 'shaft-outer'));
    boot.add(buildShaftWall(0.0042, liningMat, 0.052, 'shaft-lining'));
    boot.add(buildCollarRim());
    boot.add(buildCollarStitch());
    boot.add(ellipsePlate(0.050, 0.004, insoleMat, 'insole'));
    // dark cavity filler between insole and foot
    boot.add(ellipsePlate(0.0435, 0.004, insoleMat, 'insole-base'));

    // heel back seam: raised strip up the back of the shaft and heel
    {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const y = lerp(0.045, rimHeight(Math.PI) - 0.004, i / 12);
        if (y < 0.085) {
          const p = sectionPoint(lerp(Z_HEEL + 0.004, -0.118, (y - 0.045) / 0.04), Math.PI / 2, 0.0005);
          pts.push(new THREE.Vector3(0, y, Math.min(p.z, -0.12)));
        } else {
          pts.push(shaftPoint(y, Math.PI, -0.0006));
        }
      }
      const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0013, 6, false), darkLeatherMat);
      seam.name = 'heel-back-seam';
      boot.add(seam);
    }

    // front zipper on the tongue panel
    const zipBottom = 0.074, zipTop = 0.166;
    const zipOpenFrom = 0.128; // above this the zipper is parted open
    function frontSurface(y, dx = 0) {
      // front of shaft for y above vamp; for lower part use vamp top
      if (y >= 0.09) {
        const s = shaftShape(y);
        const zz = s.cz + Math.sqrt(Math.max(0, 1 - (dx * dx) / (s.rx * s.rx))) * s.rz;
        return new THREE.Vector3(dx, y, zz);
      }
      // vamp area: find z where vampTop ~ y is unreliable; place on top ridge
      const z = lerp(0.02, -0.012, clamp((y - zipBottom) / (0.09 - zipBottom), 0, 1));
      return new THREE.Vector3(dx, vampTop(z) + 0.001, z + 0.0);
    }
    {
      // zipper tape (dark) underneath
      const tapePts = [];
      for (let i = 0; i <= 10; i++) tapePts.push(frontSurface(lerp(zipBottom - 0.004, rimHeight(0) - 0.012, i / 10)));
      for (const sx of [-1, 1]) {
        const pts = tapePts.map(p => p.clone().add(new THREE.Vector3(sx * 0.0052, 0, 0.0006)));
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0028, 6, false), zipTapeMat);
        tube.scale.set(1.6, 1, 0.35);
        // scaling a tube in world axes distorts; instead just use it as backing
        boot.add(tube);
      }
      // teeth
      const teeth = [];
      const n = 34;
      for (let i = 0; i < n; i++) {
        const y = lerp(zipBottom, rimHeight(0) - 0.012, i / (n - 1));
        const open = clamp((y - zipOpenFrom) / (rimHeight(0) - 0.012 - zipOpenFrom), 0, 1);
        const gap = 0.0012 + open * 0.011;
        for (const sx of [-1, 1]) {
          const p = frontSurface(y, sx * gap);
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.0016, 0.0016), brassMat);
          tooth.position.copy(p).add(new THREE.Vector3(sx * 0.0009, (sx > 0 ? 0.0013 : 0), 0.0012));
          teeth.push(tooth);
        }
      }
      teeth.forEach(t => boot.add(t));
      // slider at the bottom of the closed part
      const sp = frontSurface(zipBottom + 0.002);
      const slider = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.010, 0.0035), brassDarkMat);
      slider.position.copy(sp).add(new THREE.Vector3(0, 0, 0.0025));
      boot.add(slider);
      // pull tab: rectangular antique-brass plate with Dr. Martens text, hanging down over the vamp
      const tab = new THREE.Group();
      const tabBody = new THREE.Mesh(new THREE.BoxGeometry(0.0125, 0.026, 0.0016), brassDarkMat);
      tab.add(tabBody);
      const tabFace = new THREE.Mesh(new THREE.PlaneGeometry(0.0125, 0.026), tabMat);
      tabFace.position.z = 0.00085;
      tab.add(tabFace);
      const tabBack = new THREE.Mesh(new THREE.PlaneGeometry(0.0125, 0.026), tabMat);
      tabBack.position.z = -0.00085;
      tabBack.rotation.y = Math.PI;
      tab.add(tabBack);
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.0032, 0.0008, 6, 14), brassMat);
      link.position.set(0, 0.0155, 0);
      tab.add(link);
      tab.position.copy(sp).add(new THREE.Vector3(0.001, -0.019, 0.006));
      tab.rotation.x = -1.15;
      tab.rotation.z = 0.12;
      tab.name = 'zipper-pull-tab';
      boot.add(tab);
    }

    // eyelets: 7 per side
    const eyeletLocal = [[], []];
    const NE = 7;
    for (let i = 0; i < NE; i++) {
      const t = i / (NE - 1);
      for (let side = 0; side < 2; side++) {
        const sx = side === 0 ? -1 : 1;
        let p, n;
        if (i < 2) {
          // lower eyelets sit on the vamp sides
          const z = lerp(0.012, -0.004, i);
          const a = side === 0 ? Math.PI * 0.30 : Math.PI * 0.70;
          p = upperSurface(z, a, 0.0008);
          n = new THREE.Vector3(sx * 0.8, 0.6, 0).normalize();
        } else {
          const y = lerp(0.096, 0.176, (i - 2) / (NE - 3));
          const theta = sx * lerp(0.50, 0.62, (i - 2) / (NE - 3));
          p = shaftPoint(y, theta, -0.0006);
          n = shaftNormal(y, theta);
        }
        const eye = new THREE.Mesh(new THREE.TorusGeometry(0.0031, 0.0010, 8, 18), brassMat);
        eye.position.copy(p);
        eye.lookAt(p.clone().add(n));
        boot.add(eye);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0023, 14), new THREE.MeshStandardMaterial({ color: 0x0d0907, roughness: 1 }));
        hole.position.copy(p).addScaledVector(n, -0.0002);
        hole.lookAt(p.clone().add(n));
        boot.add(hole);
        eyeletLocal[side].push({ p: p.clone(), n });
      }
    }

    // laces: threaded crossing between eyelets, loose ends trailing onto the floor
    {
      const L = eyeletLocal[0], R = eyeletLocal[1];
      const pts = [];
      const out = (e, k) => e.p.clone().addScaledVector(e.n, k);
      // loose end A trailing to the floor on the left/front
      const trailA = [
        new THREE.Vector3(-0.070, 0.0052, 0.150 + seedShift * 0.01),
        new THREE.Vector3(-0.052, 0.0052, 0.112),
        new THREE.Vector3(-0.060, 0.0052, 0.070),
        new THREE.Vector3(-0.046, 0.012, 0.040),
        new THREE.Vector3(-0.034, 0.040, 0.022),
      ];
      trailA.forEach(p => pts.push(p));
      pts.push(out(L[0], 0.004));
      for (let i = 0; i < NE - 1; i++) {
        const a = i % 2 === 0 ? L[i] : R[i];
        const b = i % 2 === 0 ? R[i + 1] : L[i + 1];
        const start = i % 2 === 0 ? R[i] : L[i];
        // from current side eyelet across to the opposite next
        const from = i === 0 ? L[0] : start;
        pts.push(out(from, -0.0025));
        pts.push(out(from, 0.0035));
        const mid = out(from, 0.006).lerp(out(b, 0.006), 0.5).add(new THREE.Vector3(0, 0.004 + (i > 3 ? 0.006 : 0), 0.004));
        pts.push(mid);
        pts.push(out(b, 0.0035));
        pts.push(out(b, -0.0025));
        pts.push(out(b, 0.003));
      }
      // loose end B from top right eyelet, draping over the side and onto the floor
      const topR = R[NE - 1];
      pts.push(out(topR, 0.006));
      pts.push(out(topR, 0.012).add(new THREE.Vector3(0.012, 0.010, 0.004)));
      pts.push(shaftPoint(0.15, 1.25, -0.012));
      pts.push(new THREE.Vector3(0.066, 0.070, -0.010));
      pts.push(new THREE.Vector3(0.078, 0.020, 0.030));
      pts.push(new THREE.Vector3(0.070, 0.0052, 0.075));
      pts.push(new THREE.Vector3(0.086, 0.0052, 0.120));
      pts.push(new THREE.Vector3(0.078, 0.0052, 0.165 - seedShift * 0.012));

      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      const lace = new THREE.Mesh(new THREE.TubeGeometry(curve, 320, 0.0021, 7, false), laceMat);
      lace.name = 'lace';
      {
        const lp = lace.geometry.attributes.position;
        for (let k = 0; k < lp.count; k++) if (lp.getY(k) < 0.0053) lp.setY(k, 0.0053);
        lp.needsUpdate = true;
        lace.geometry.computeVertexNormals();
      }
      boot.add(lace);
      // aglets
      for (const [end, prev] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
        const dir = end.clone().sub(prev).normalize();
        const ag = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0020, 0.011, 8), agletMat);
        ag.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        ag.position.copy(end).addScaledVector(dir, -0.003);
        boot.add(ag);
      }
    }

    // AirWair heel pull loop
    {
      const yTop = rimHeight(Math.PI);
      const back = shaftPoint(yTop, Math.PI, 0.001);
      const loopPts = [
        new THREE.Vector3(0, yTop - 0.030, back.z + 0.002),
        new THREE.Vector3(0, yTop - 0.004, back.z - 0.004),
        new THREE.Vector3(0, yTop + 0.020, back.z - 0.012),
        new THREE.Vector3(0, yTop + 0.036, back.z - 0.010),
        new THREE.Vector3(0, yTop + 0.040, back.z - 0.002),
        new THREE.Vector3(0, yTop + 0.034, back.z + 0.004),
        new THREE.Vector3(0, yTop + 0.018, back.z + 0.002),
        new THREE.Vector3(0, yTop - 0.004, back.z + 0.001),
        new THREE.Vector3(0, yTop - 0.028, back.z + 0.003),
      ];
      const curve = new THREE.CatmullRomCurve3(loopPts, false, 'centripetal', 0.5);
      const N = 60;
      const halfW = 0.0095;
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const p = curve.getPointAt(t);
        for (const sx of [-1, 1]) {
          pos.push(p.x + sx * halfW, p.y, p.z);
          uv.push(sx < 0 ? 0 : 1, t);
        }
      }
      for (let i = 0; i < N; i++) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, c, b, b, c, d);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const loop = new THREE.Mesh(geo, loopMat);
      loop.name = 'airwair-heel-loop';
      boot.add(loop);
      // ribbon thickness: second copy slightly offset
      const loop2 = loop.clone();
      loop2.position.z -= 0.0012;
      boot.add(loop2);
    }

    boot.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return boot;
  }

  function resamplePerimeter(per, n) {
    const L = per.length;
    const total = per[L - 1].dist + Math.hypot(per[0].x - per[L - 1].x, per[0].z - per[L - 1].z);
    const out = [];
    let seg = 0;
    for (let i = 0; i < n; i++) {
      const target = (i + 0.5) * total / n;
      while (seg < L - 1 && per[seg + 1].dist < target) seg++;
      const a = per[seg], b = per[(seg + 1) % L];
      const segLen = (seg < L - 1 ? b.dist - a.dist : total - a.dist) || 1;
      const t = clamp((target - a.dist) / segLen, 0, 1);
      const nx = lerp(a.nx, b.nx, t), nz = lerp(a.nz, b.nz, t);
      const nl = Math.hypot(nx, nz) || 1;
      out.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), nx: nx / nl, nz: nz / nl });
    }
    return out;
  }

  const left = makeBoot(0);
  left.name = 'doc-martens-boot-left';
  left.position.set(-0.085, 0, 0.02);
  left.rotation.y = THREE.MathUtils.degToRad(opts.leftAngleDeg ?? 14);

  const right = makeBoot(1);
  right.name = 'doc-martens-boot-right';
  right.position.set(0.09, 0, -0.035);
  right.rotation.y = THREE.MathUtils.degToRad(opts.rightAngleDeg ?? -24);

  group.add(left, right);

  // rest exactly on y = 0
  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(group);
  if (isFinite(bb.min.y)) group.position.y -= bb.min.y;

  function animate(_t, _isPlaying) {
    // static pair of boots
  }

  group.userData = { leftBoot: left, rightBoot: right };
  return { group, animate, meta: DEVICE_META };
}

export default createDocMartensBoots;
