// Desk Keys Cluster - Isaac's Infiniti G35 keys + Aguascalientes Catrina keychain + spare key.
// Pure browser ES module, zero imports. THREE is passed into createDeviceModel(THREE).
// Units: millimetres internally, normalised at the end to footprint ~0.42 (X) x ~0.34 (Z), resting on y = 0.
// Key blades use stylized generic wave-like teeth (not real bitting).

export const DEVICE_META = {
  id: 'desk-keys',
  name: 'Desk Keys Cluster',
  category: 'prop',
  brand: 'Infiniti',
  model: 'G35 Keys & Aguascalientes Keychain',
};

export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'desk-keys';
  const root = new THREE.Group();
  root.name = 'desk-keys-assembly';
  group.add(root);

  const D2R = Math.PI / 180;

  // ---------------- canvas helpers ----------------
  function canvasTexture(w, h, draw, srgb = true) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // Studio equirect environment so chrome / brass read reflective without a host env map.
  const envTex = canvasTexture(512, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0.0, '#ffffff');
    grd.addColorStop(0.22, '#f2f4f7');
    grd.addColorStop(0.40, '#b9c1cb');
    grd.addColorStop(0.485, '#5c636d');
    grd.addColorStop(0.515, '#2e3238');
    grd.addColorStop(0.62, '#5a544c');
    grd.addColorStop(0.80, '#3d3832');
    grd.addColorStop(1.0, '#262320');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.fillRect(40, 18, 90, 70);
    g.fillRect(300, 30, 60, 80);
    g.fillStyle = 'rgba(255,244,225,0.85)';
    g.fillRect(190, 60, 30, 55);
    g.fillStyle = 'rgba(25,27,32,0.75)';
    g.fillRect(140, 70, 22, 60);
    g.fillRect(395, 55, 28, 70);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, 150, w, 6);
  });
  if (envTex) envTex.mapping = THREE.EquirectangularReflectionMapping;

  function noise(g, w, h, n, alpha, light) {
    for (let i = 0; i < n; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,200,' + (alpha * Math.random()) + ')' : 'rgba(40,25,8,' + (alpha * Math.random()) + ')';
      g.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    if (light) {
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = 'rgba(255,230,170,' + (0.05 + Math.random() * 0.08) + ')';
        g.lineWidth = 0.6 + Math.random();
        g.beginPath();
        const y = Math.random() * h;
        g.moveTo(0, y); g.lineTo(w, y + (Math.random() - 0.5) * 20);
        g.stroke();
      }
    }
  }

  // Aged antique brass surface (used as colour map + bump source)
  const brassCanvasTex = canvasTexture(512, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#b8924e');
    grd.addColorStop(0.35, '#a27f3f');
    grd.addColorStop(0.6, '#8f6d33');
    grd.addColorStop(1, '#a98746');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // darker patina blotches
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 40;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(60,40,15,' + (0.08 + Math.random() * 0.18) + ')');
      rg.addColorStop(1, 'rgba(60,40,15,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    noise(g, w, h, 9000, 0.25, true);
  });

  // Banner plaque: brass plate with AGUASCALIENTES + scroll ornaments
  const bannerTex = canvasTexture(1024, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#d8b46a');
    grd.addColorStop(0.5, '#c29d55');
    grd.addColorStop(1, '#a5833f');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    noise(g, w, h, 6000, 0.2, true);
    // inner engraved border line
    g.strokeStyle = 'rgba(70,48,16,0.75)'; g.lineWidth = 5;
    g.beginPath();
    const m = 22, r = 60;
    g.moveTo(m + r, m); g.lineTo(w - m - r, m); g.arc(w - m - r, h / 2, h / 2 - m, -Math.PI / 2, Math.PI / 2);
    g.lineTo(m + r, h - m); g.arc(m + r, h / 2, h / 2 - m, Math.PI / 2, Math.PI * 1.5);
    g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(255,232,170,0.5)'; g.lineWidth = 2;
    g.stroke();
    // scroll ornaments at ends
    g.strokeStyle = 'rgba(65,44,14,0.8)'; g.lineWidth = 4;
    for (const cx of [118, w - 118]) {
      g.beginPath(); g.arc(cx, h / 2, 22, 0.4, Math.PI * 1.8); g.stroke();
      g.beginPath(); g.arc(cx + (cx < w / 2 ? -30 : 30), h / 2 + 10, 12, 0, Math.PI * 2); g.stroke();
    }
    // text with engraved look (dark + light offset)
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 104px "Times New Roman", Georgia, serif';
    const tx = w / 2 + 6, ty = h / 2 + 4;
    g.fillStyle = 'rgba(255,236,180,0.75)'; g.fillText('AGUASCALIENTES', tx + 3, ty + 4);
    g.fillStyle = '#3e2c0d'; g.fillText('AGUASCALIENTES', tx, ty);
    g.fillStyle = 'rgba(120,90,40,0.55)'; g.fillText('AGUASCALIENTES', tx - 1.5, ty - 1.5);
  });

  // Vertical AGUASCALIENTES bar texture: text runs along the bar
  const bannerTexV = canvasTexture(256, 1024, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, '#b5964f');
    grd.addColorStop(0.5, '#c9ab63');
    grd.addColorStop(1, '#a4853f');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    noise(g, w, h, 5000, 0.18, true);
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(-Math.PI / 2);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 118px "Times New Roman", Georgia, serif';
    g.fillStyle = 'rgba(255,236,180,0.7)'; g.fillText('AGUASCALIENTES', 3, 5);
    g.fillStyle = '#3a2909'; g.fillText('AGUASCALIENTES', 0, 0);
    g.restore();
  });

  const brushedTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#e8eaed'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const y = Math.random() * h;
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,125,132,0.25)';
      g.lineWidth = 0.5 + Math.random();
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - 0.5) * 2); g.stroke();
    }
  });

  // ---------------- materials ----------------
  const matteBlack = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.62, metalness: 0.05, envMap: envTex, envMapIntensity: 0.35 });
  const satinBlack = new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.42, metalness: 0.08, envMap: envTex, envMapIntensity: 0.55 });
  const glossyCharcoal = new THREE.MeshPhysicalMaterial({ color: 0x222428, roughness: 0.3, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25, envMap: envTex, envMapIntensity: 0.8 });
  const brushedSteel = new THREE.MeshStandardMaterial({ color: 0xd5d9dd, metalness: 0.95, roughness: 0.3, map: brushedTex, envMap: envTex, envMapIntensity: 1.15 });
  const rubberGrey = new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.78, metalness: 0.0, envMap: envTex, envMapIntensity: 0.25 });
  const recessDark = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.7, metalness: 0.05 });
  const redPanic = new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.45, metalness: 0.0, envMap: envTex, envMapIntensity: 0.4 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, metalness: 1.0, roughness: 0.17, envMap: envTex, envMapIntensity: 1.4 });
  const charmChrome = new THREE.MeshStandardMaterial({ color: 0xdde2e8, metalness: 0.95, roughness: 0.15, envMap: envTex, envMapIntensity: 1.5 });
  const chromeSoft = new THREE.MeshStandardMaterial({ color: 0xd6dade, metalness: 0.95, roughness: 0.3, envMap: envTex, envMapIntensity: 1.1 });
  const nickel = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.95, roughness: 0.34, envMap: envTex, envMapIntensity: 1.0 });
  const keySilver = new THREE.MeshStandardMaterial({ color: 0xd2d5d8, metalness: 0.9, roughness: 0.36, envMap: envTex, envMapIntensity: 1.0 });
  const brassKey = new THREE.MeshStandardMaterial({ color: 0xb5964f, metalness: 0.78, roughness: 0.34, envMap: envTex, envMapIntensity: 0.95 });
  const brassGold = new THREE.MeshStandardMaterial({ color: 0xd2b070, metalness: 0.88, roughness: 0.38, envMap: envTex, envMapIntensity: 0.95 });
  const antiqueBrass = new THREE.MeshStandardMaterial({ color: 0xb5964f, metalness: 0.78, roughness: 0.34, bumpMap: brassCanvasTex, bumpScale: 0.06, envMap: envTex, envMapIntensity: 0.95 });
  const antiqueBrassPale = new THREE.MeshStandardMaterial({ color: 0xd2b878, metalness: 0.8, roughness: 0.3, envMap: envTex, envMapIntensity: 1.0 });
  const antiqueBrassDark = new THREE.MeshStandardMaterial({ color: 0x6e5a2c, metalness: 0.75, roughness: 0.5, envMap: envTex, envMapIntensity: 0.7 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.42, map: bannerTex, bumpMap: bannerTex, bumpScale: 0.25, envMap: envTex, envMapIntensity: 0.8 });
  const bannerMatV = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.78, roughness: 0.36, map: bannerTexV, bumpMap: bannerTexV, bumpScale: 0.3, envMap: envTex, envMapIntensity: 0.85 });

  // ---------------- geometry helpers ----------------
  // Shapes are drawn in local (x, y) with +y = toward the TOP of the item.
  // Flat extrusions lie in XZ: shape +y -> -z, extrusion -> +y (up).
  function flat(shape, depth, bevel = 0, bevelSeg = 2) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.01, depth - 2 * bevel),
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: bevelSeg,
      curveSegments: 18,
    });
    geo.rotateX(-Math.PI / 2);
    if (bevel > 0) geo.translate(0, bevel, 0);
    return geo;
  }

  function mesh(geo, mat, parent, name) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    if (name) m.name = name;
    (parent || root).add(m);
    return m;
  }

  function rrShape(w, h, r, cx = 0, cy = 0) {
    const s = new THREE.Shape();
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    r = Math.min(r, w / 2, h / 2);
    s.moveTo(x0 + r, y0);
    s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
    s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
    s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    s.closePath();
    return s;
  }

  function circleHole(cx, cy, r) {
    const p = new THREE.Path();
    p.absarc(cx, cy, r, 0, Math.PI * 2, true);
    return p;
  }

  function polyShape(pts, holes) {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    if (holes) for (const h of holes) s.holes.push(h);
    return s;
  }

  // Smooth closed outline through points (Catmull-Rom)
  function smoothShape(pts, holes) {
    const v = pts.map(p => new THREE.Vector2(p[0], p[1]));
    const curve = new THREE.SplineCurve(v.concat([v[0]]));
    const s = new THREE.Shape(curve.getPoints(pts.length * 10));
    if (holes) for (const h of holes) s.holes.push(h);
    return s;
  }

  // Place an item: position (x,z) in mm, rotation about Y in degrees (CCW from above), base height y0.
  function item(x, z, rotDeg, y0 = 0, name) {
    const g = new THREE.Group();
    g.position.set(x, y0, z);
    g.rotation.y = rotDeg * D2R;
    if (name) g.name = name;
    root.add(g);
    return g;
  }

  // Key blade outline with stylized generic wave teeth on the lower (-y) edge.
  // Blade runs from yTop (shoulder) down to yTip. Returns array of [x,y] CCW starting at shoulder-left.
  function bladeOutline(halfW, yTop, yTip, waves, side = -1, amp = 1.3) {
    const pts = [];
    const left = -halfW, right = halfW;
    // spine edge (right side) going down
    pts.push([left, yTop]);
    pts.push([right, yTop]);
    const tipLen = 3.0;
    pts.push([right, yTip + tipLen]);
    // rounded tip
    pts.push([right - 0.6, yTip + 0.8]);
    pts.push([right - 2.0, yTip]);
    pts.push([left + 1.2, yTip]);
    pts.push([left, yTip + 1.2]);
    // toothed edge going up on the left
    const yStart = yTip + 3.0;
    const yEnd = yTop - 3.5;
    const n = 48;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = yStart + (yEnd - yStart) * t;
      const w = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * waves - Math.PI / 2);
      const depth = amp * Math.pow(w, 1.4);
      pts.push([left + depth, y]);
    }
    return pts;
  }

  // Longitudinal groove on a blade (thin darker strip)
  function bladeGroove(parent, x, yTop, yBot, y, mat, width = 0.7) {
    const g = new THREE.BoxGeometry(width, 0.25, Math.abs(yTop - yBot));
    const m = mesh(g, mat, parent);
    m.position.set(x, y, -(yTop + yBot) / 2);
    return m;
  }

  // Split ring lying flat: a helical coil of ~2 turns.
  function splitRing(parent, R, tube, mat, name) {
    const turns = 1.9;
    const pts = [];
    const N = 140;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const a = t * turns * Math.PI * 2;
      const y = tube * 0.85 + t * tube * 1.25;
      pts.push(new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 160, tube, 10, false);
    return mesh(geo, mat, parent, name);
  }

  // Small connector loop (jump ring) standing vertically, linking charm to ring.
  function jumpRing(parent, x, y, z, R, tube, mat, rotY = 0) {
    const geo = new THREE.TorusGeometry(R, tube, 8, 28);
    const m = mesh(geo, mat, parent);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    return m;
  }

  // =====================================================================
  // 1. INFINITI 4-BUTTON KEY FOB
  // =====================================================================
  const fob = item(56, -31, -4, 0, 'infiniti-fob');
  {
    const outline = [
      [-12.5, 33], [-6, 35.2], [6, 35.2], [12.5, 33],
      [15.2, 27], [15.8, 18], [15.0, 8], [13.6, -2],
      [12.9, -10], [13.4, -18], [14.4, -26], [13.2, -32.5],
      [7, -35.4], [-7, -35.4], [-13.2, -32.5], [-14.4, -26],
      [-13.4, -18], [-12.9, -10], [-13.6, -2], [-15.0, 8],
      [-15.8, 18], [-15.2, 27],
    ];
    const body = smoothShape(outline);
    const H = 13.5;
    mesh(flat(body, H, 1.6, 4), satinBlack, fob, 'fob-body');
    // seam line between the two shell halves
    const seamShape = smoothShape(outline.map(p => [p[0] * 1.005, p[1] * 1.003]));
    const seam = mesh(flat(seamShape, 0.5), recessDark, fob);
    seam.position.y = H * 0.42;

    const top = H;
    // button recesses (dark wells) + rubber buttons
    const wells = [
      { s: rrShape(24.5, 15.5, 4.2, 0, 22.5) },
      { s: null },
      { s: rrShape(17.5, 9.5, 3.6, 0, -8.5) },
      { s: rrShape(20.5, 10.5, 2.6, 0, -22.5) },
    ];
    // D-shaped unlock well
    const dWell = new THREE.Shape();
    dWell.moveTo(-12.6, 12.2); dWell.lineTo(12.6, 12.2);
    dWell.quadraticCurveTo(13.2, 12.2, 13.0, 10.5);
    dWell.bezierCurveTo(12.4, 1.5, 7.5, -3.6, 0, -3.8);
    dWell.bezierCurveTo(-7.5, -3.6, -12.4, 1.5, -13.0, 10.5);
    dWell.quadraticCurveTo(-13.2, 12.2, -12.6, 12.2);
    wells[1].s = dWell;

    for (const wl of wells) {
      const m = mesh(flat(wl.s, 0.9), recessDark, fob);
      m.position.y = top - 0.55;
    }
    // lock button (top rectangle)
    const b1 = mesh(flat(rrShape(22.5, 13.6, 3.6, 0, 22.5), 1.4, 0.45, 3), rubberGrey, fob, 'fob-lock');
    b1.position.y = top - 0.6;
    // unlock D button
    const dBtn = new THREE.Shape();
    dBtn.moveTo(-11.4, 11.2); dBtn.lineTo(11.4, 11.2);
    dBtn.quadraticCurveTo(11.9, 11.2, 11.8, 9.8);
    dBtn.bezierCurveTo(11.3, 2.2, 6.8, -2.6, 0, -2.8);
    dBtn.bezierCurveTo(-6.8, -2.6, -11.3, 2.2, -11.8, 9.8);
    dBtn.quadraticCurveTo(-11.9, 11.2, -11.4, 11.2);
    const b2 = mesh(flat(dBtn, 1.4, 0.45, 3), rubberGrey, fob, 'fob-unlock');
    b2.position.y = top - 0.6;
    // trunk pill
    const b3 = mesh(flat(rrShape(15.6, 7.8, 3.0, 0, -8.5), 1.4, 0.45, 3), rubberGrey, fob, 'fob-trunk');
    b3.position.y = top - 0.6;
    // red panic
    const b4 = mesh(flat(rrShape(18.6, 8.8, 1.9, 0, -22.5), 1.5, 0.45, 3), redPanic, fob, 'fob-panic');
    b4.position.y = top - 0.6;
    // ring eyelet at the bottom: small loop on the back
  }

  // =====================================================================
  // Infiniti emblem builder (open oval + mountain peak), chrome
  // =====================================================================
  // Infiniti emblem: ONE precise extruded Shape.
  // Filled horizontal oval whose outer contour takes a triangular bite from the bottom
  // (the open road wedge), minus two crescent holes (left and right).
  // The solid that remains = thin oval rim + two crisp converging road strokes meeting at a sharp apex.
  // Local +y (shape) = top.
  function infinitiEmblem(parent, scale, thick, mat, y, name) {
    const g = new THREE.Group();
    g.name = name || 'infiniti-emblem';
    parent.add(g);
    // Unit design: outer oval half-width 1, half-height 0.575. Local shape +y = top.
    const Ao = 1.0, Bo = 0.575;
    const Ai = 0.865, Bi = 0.445;
    const apexY = 0.30;
    const wOut = 0.335;
    const wIn = 0.205;
    const ext = 0.085;
    const outerLine = (side, yy) => side * wOut * (apexY + ext - yy) / (apexY + ext + Bo);
    const innerLine = (side, yy) => side * wIn * (apexY - yy) / (apexY + Bo);
    const ellY = (A, B, x, lower) => (lower ? -1 : 1) * B * Math.sqrt(Math.max(0, 1 - (x * x) / (A * A)));
    const ang = (A, B, x, yy) => Math.atan2(yy / B, x / A);
    const parts = [];
    const rim = new THREE.Shape();
    const xRo = wOut, yRo = ellY(Ao, Bo, xRo, true);
    const solve = (side, line) => {
      let best = -Bi, bd = 1e9;
      for (let i = 0; i <= 2000; i++) {
        const yy = -Bi + (2 * Bi) * (i / 2000);
        if (yy > 0) break;
        const x = line(side, yy);
        const d = Math.abs((x * x) / (Ai * Ai) + (yy * yy) / (Bi * Bi) - 1);
        if (d < bd) { bd = d; best = yy; }
      }
      return best;
    };
    const yRi = solve(1, outerLine);
    const xRi2 = outerLine(1, yRi);
    const thO_R = ang(Ao, Bo, xRo, yRo);
    const thO_L = Math.PI - thO_R;
    const thI_R = ang(Ai, Bi, xRi2, yRi);
    const thI_L = Math.PI - thI_R;
    const N = 120;
    rim.moveTo(xRo, yRo);
    for (let i = 1; i <= N; i++) {
      const th = thO_R + (thO_L - thO_R) * (i / N);
      rim.lineTo(Math.cos(th) * Ao, Math.sin(th) * Bo);
    }
    rim.lineTo(-xRi2, yRi);
    for (let i = 1; i <= N; i++) {
      const th = thI_L + (thI_R - thI_L) * (i / N);
      rim.lineTo(Math.cos(th) * Ai, Math.sin(th) * Bi);
    }
    rim.closePath();
    parts.push(rim);
    for (const side of [-1, 1]) {
      const st = new THREE.Shape();
      const xOb = side * wOut, yOb = ellY(Ao, Bo, wOut, true);
      const xIb = side * wIn, yIb = ellY(Ao, Bo, wIn, true);
      st.moveTo(xOb, yOb);
      st.lineTo(0, apexY + ext);
      st.lineTo(0, apexY);
      st.lineTo(xIb, yIb);
      const M = 8;
      for (let i = 1; i < M; i++) {
        const x = xIb + (xOb - xIb) * (i / M);
        st.lineTo(x, ellY(Ao, Bo, x, true));
      }
      st.closePath();
      parts.push(st);
    }
    const bev = 0.012;
    parts.forEach((shp, k) => {
      const geo = new THREE.ExtrudeGeometry(shp, { depth: 0.12, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 12 });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, bev, 0);
      mesh(geo, mat, g, (name || 'infiniti-emblem') + (k === 0 ? '-plate' : '-stroke' + k));
    });
    g.scale.setScalar(scale);
    g.position.y = y;
    return g;
  }

  // =====================================================================
  // 2. CHROME SPLIT RING + INFINITI IGNITION KEY + INFINITI CHARM
  // =====================================================================
  const infRing = item(50, 8, 0, 0, 'infiniti-split-ring');
  splitRing(infRing, 14.5, 1.25, chrome, 'chrome-split-ring');

  // Ignition key: head threaded on the ring, blade pointing down-left
  const ignKey = item(46, 46, -24, 0, 'infiniti-ignition-key');
  {
    // rounded-trapezoid head: wider at the slot (top) end, gently tapering to the blade shoulder
    const headPts = [
      [-14.0, 24.5], [-8, 26.2], [8, 26.2], [14.0, 24.5],
      [16.6, 19.5], [17.2, 10], [16.9, 0], [16.2, -10],
      [15.0, -18.5], [12.6, -23.0],
      [-12.6, -23.0], [-15.0, -18.5], [-16.2, -10], [-16.9, 0],
      [-17.2, 10], [-16.6, 19.5],
    ];
    const hole = new THREE.Path();
    // wide rectangular keyring slot with rounded ends, near the top end
    hole.setFromPoints(rrShape(14.5, 5.2, 2.6, 0, 18.0).getPoints(28));
    const head = smoothShape(headPts, [hole]);
    const Hh = 5.6;
    mesh(flat(head, Hh, 1.3, 4), glossyCharcoal, ignKey, 'ignition-head');
    // subtle recessed border panel around emblem (thin groove)
    const panelOuter = rrShape(27.0, 26.0, 6.0, 0, -4.5);
    const groove = mesh(flat(panelOuter, 0.35), recessDark, ignKey);
    groove.position.y = Hh - 0.3;
    const panel = mesh(flat(rrShape(25.6, 24.6, 5.6, 0, -4.5), 0.45), glossyCharcoal, ignKey);
    panel.position.y = Hh - 0.25;
    // raised chrome Infiniti emblem, upright on the head (peak rising toward the slot end)
    const emb = infinitiEmblem(ignKey, 9.0, 0.15, charmChrome, Hh + 0.2, 'ignition-emblem', true);
    emb.position.z = 4.5;
    // brushed-steel blade
    const bl = bladeOutline(4.3, -22.5, -66, 5.5, -1, 1.25);
    mesh(flat(polyShape(bl), 2.4, 0.25, 1), brushedSteel, ignKey, 'ignition-blade');
    bladeGroove(ignKey, 1.2, -27, -60, 2.42, chromeSoft, 0.9);
    // shoulder collar where blade meets head
    const collar = mesh(flat(rrShape(10.5, 4.5, 1.0, 0, -22.8), 3.4, 0.4, 2), glossyCharcoal, ignKey);
    collar.position.y = 0.4;
  }

  // Solid 3D chrome Infiniti charm, eyelet threaded on the left side of the chrome split ring
  const charm = item(0, 0, 0, 0, 'infiniti-charm');
  {
    const ce = infinitiEmblem(charm, 15.0, 0.17, charmChrome, 0, 'infiniti-charm-emblem', true);
    ce.rotation.y = Math.PI / 2;
    // eyelet at the top of the charm (local -z)
    const tab = mesh(new THREE.TorusGeometry(2.7, 0.95, 10, 24), charmChrome, charm, 'charm-eyelet');
    tab.rotation.x = Math.PI / 2;
    tab.position.set(0, 1.6, -17.2);
    const neck = mesh(new THREE.BoxGeometry(3.0, 1.8, 3.2), charmChrome, charm);
    neck.position.set(0, 1.6, -14.6);
  }
  // place charm so its eyelet centre lies on the ring's left side
  {
    const ex = 50 - 14.5, ez = 8;
    charm.position.set(ex - 17.2, 0, ez);
    charm.rotation.y = -Math.PI / 2; // local -z (eyelet) points to +x, toward the ring
  }

  // =====================================================================
  // 3. BRASS AGUASCALIENTES / LA CATRINA KEYCHAIN - one continuous linked chain
  //    brass house key (blade up) -> split ring -> jump ring -> AGUASCALIENTES bar
  //    -> jump ring -> standing La Catrina figurine. Built vertically along local z
  //    (key blade toward -z), then placed upper-left.
  // =====================================================================
  const chain = item(-50, 0, -6, 0, 'aguascalientes-chain');
  {
    const brassFlatRing = (parent, x, z, R, tube, y, name) => {
      const m = mesh(new THREE.TorusGeometry(R, tube, 10, 36), antiqueBrass, parent, name);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      return m;
    };
    // vertical jump ring (stands in the YZ plane) that threads through two flat rings
    const brassLinkRing = (parent, x, z, R, tube, name) => {
      const m = mesh(new THREE.TorusGeometry(R, tube, 10, 36), antiqueBrass, parent, name);
      m.rotation.y = Math.PI / 2;
      m.position.set(x, R + tube - 0.2, z);
      return m;
    };

    // ---- split ring (centre at local origin) ----
    const SR = 14.5, ST = 1.3;
    splitRing(chain, SR, ST, antiqueBrass, 'brass-split-ring-coil');

    // ---- brass house key: bow overlaps top of ring, hole threaded by ring ----
    const houseKey = new THREE.Group();
    houseKey.name = 'brass-house-key';
    chain.add(houseKey);
    {
      // bow: rectangle with clipped lower corners; blade leaves the top edge.
      const bowPts = [
        [-12.6, 3.2], [-9.6, 0.0], [9.6, 0.0], [12.6, 3.2],
        [12.6, 20.0], [8.0, 20.0], [6.6, 21.2], [6.2, 23.0],
        [-6.2, 23.0], [-6.6, 21.2], [-8.0, 20.0], [-12.6, 20.0],
      ];
      const bow = polyShape(bowPts);
      // ring slot: horizontal rounded slot near the bottom edge
      const slotHole = new THREE.Path();
      slotHole.setFromPoints(rrShape(15.5, 4.6, 2.3, 0, 4.2).getPoints(28));
      bow.holes.push(slotHole);
      // cut-out pattern: two vertical rounded slots + angular "K" cutout on the right
      const vslot = (cx, cy) => {
        const p = new THREE.Path();
        p.setFromPoints(rrShape(3.6, 8.6, 1.2, cx, cy).getPoints(20));
        return p;
      };
      bow.holes.push(vslot(-7.6, 13.0));
      bow.holes.push(vslot(-2.4, 13.0));
      const kcut = new THREE.Path();
      kcut.moveTo(2.2, 17.3); kcut.lineTo(5.0, 17.3); kcut.lineTo(5.0, 8.7); kcut.lineTo(2.2, 8.7);
      kcut.lineTo(2.2, 11.6); kcut.lineTo(6.0, 8.7); kcut.lineTo(9.6, 8.7); kcut.lineTo(5.6, 12.9);
      kcut.lineTo(9.8, 17.3); kcut.lineTo(6.2, 17.3); kcut.lineTo(2.2, 14.4);
      kcut.closePath();
      bow.holes.push(kcut);
      const Hb = 2.5;
      mesh(flat(bow, Hb, 0.3, 2), brassKey, houseKey, 'house-key-bow');
      // blade pointing up (+y -> -z), stylized generic wave teeth on one edge
      const bl = bladeOutline(4.0, 22.0, 60.0, 4.5, -1, 1.45);
      mesh(flat(polyShape(bl), 2.1, 0.25, 1), brassKey, houseKey, 'house-key-blade');
      bladeGroove(houseKey, 0.2, 26, 57, 2.12, antiqueBrassDark, 0.7);
      // position: slot centre sits on the ring's top point (z = -SR)
      houseKey.position.set(0, 0.6, -SR + 4.2);
    }

    // ---- jump ring A: bottom of split ring -> top eyelet of banner ----
    // split ring bottom at z = +SR. banner top eyelet ...
    const barTop = SR + 5.6;      // z of banner top eyelet centre
    brassLinkRing(chain, 0, SR + 2.8, 3.3, 0.75, 'brass-jump-ring-a');

    // ---- AGUASCALIENTES bar: vertical, rounded ends, eyelets at both ends ----
    const banner = new THREE.Group();
    banner.name = 'aguascalientes-banner';
    chain.add(banner);
    const BL = 34, BW = 8.2;
    {
      const shape = new THREE.Shape();
      shape.moveTo(-BW / 2, -BL / 2 + BW / 2);
      shape.lineTo(-BW / 2, BL / 2 - BW / 2);
      shape.absarc(0, BL / 2 - BW / 2, BW / 2, Math.PI, 0, true);
      shape.lineTo(BW / 2, -BL / 2 + BW / 2);
      shape.absarc(0, -BL / 2 + BW / 2, BW / 2, 0, -Math.PI, true);
      shape.closePath();
      shape.holes.push(circleHole(0, BL / 2 - 2.6, 1.45));
      shape.holes.push(circleHole(0, -BL / 2 + 2.6, 1.45));
      const Hb = 1.9;
      mesh(flat(shape, Hb, 0.3, 2), antiqueBrass, banner, 'banner-plate');
      if (bannerTexV) {
        const pg = new THREE.PlaneGeometry(BW - 0.8, BL - 4.6);
        pg.rotateX(-Math.PI / 2);
        const pm = mesh(pg, bannerMatV, banner, 'banner-lettering');
        pm.position.y = Hb + 0.02;
        // no flip
      }
      // raised rim border
      const rimPts = [];
      const ry = BL / 2 - BW / 2, rr = BW / 2 - 0.9;
      for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; rimPts.push(new THREE.Vector3(Math.cos(a) * rr, 0, -(ry + Math.sin(a) * rr))); }
      for (let i = 0; i <= 16; i++) { const a = Math.PI + Math.PI * i / 16; rimPts.push(new THREE.Vector3(Math.cos(a) * rr, 0, -(-ry + Math.sin(a) * rr))); }
      const rim = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 80, 0.38, 6, true), antiqueBrass, banner);
      rim.position.y = Hb + 0.1;
      // banner centre: top eyelet at z = barTop
      banner.position.set(0, 0.3, barTop + (BL / 2 - 2.6));
    }
    const barBot = barTop + (BL - 5.2); // z of bottom eyelet centre

    // ---- jump ring B: bottom eyelet of banner -> top eyelet on Catrina hat ----
    brassLinkRing(chain, 0, barBot + 2.8, 3.3, 0.75, 'brass-jump-ring-b');
    const catEye = barBot + 5.6;

    // ---- standing La Catrina figurine ----
    const catrina = new THREE.Group();
    catrina.name = 'catrina-charm';
    chain.add(catrina);
    {
      // local +y = toward the head/hat (top). Eyelet loop above the hat crown.
      const eyeY = 40.5; // local y of eyelet centre; maps to z = -(eyeY) in parent... set below
      const loop = mesh(new THREE.TorusGeometry(2.5, 0.75, 8, 24), antiqueBrass, catrina, 'catrina-eyelet');
      loop.rotation.x = Math.PI / 2;
      loop.position.set(0, 1.3, -eyeY);
      // small tab connecting loop to hat crown
      const tab = mesh(flat(rrShape(3.2, 4.5, 1.0, 0, 37.6), 1.4), antiqueBrass, catrina);
      tab.position.y = 0.4;

      const Hc = 2.2;
      // slender silhouette: hat at top, skull, ribcage, arms, long skirt, shoes
      const sil = [
        // hat top / crown
        [-4.5, 35.5], [0, 36.6], [4.5, 35.5],
        [9.5, 34.6], [14.5, 32.6], [17.2, 29.6], [16.6, 26.6], [13.0, 24.8],
        // right side of head / neck
        [8.0, 24.0], [5.0, 22.6], [3.4, 20.6],
        // right shoulder and right arm (down at side)
        [7.2, 19.4], [9.4, 16.0], [10.2, 10.0], [10.0, 3.0], [9.4, -3.0], [8.4, -6.5],
        [6.6, -6.8], [6.4, -2.0], [6.2, 4.0], [5.8, 10.0],
        // right waist -> skirt
        [5.6, 2.0], [6.4, -6.0], [7.8, -14.0], [9.4, -22.0], [10.6, -29.0], [11.0, -32.5],
        // hem
        [7.0, -34.0], [3.5, -33.4], [0, -34.2], [-3.5, -33.4], [-7.0, -34.0],
        [-11.0, -32.5], [-10.6, -29.0], [-9.4, -22.0], [-7.8, -14.0], [-6.4, -6.0],
        // left waist, left arm bent with hand on hip
        [-5.6, 2.0], [-6.0, 8.0],
        [-8.6, 6.0], [-11.2, 3.0], [-12.0, -1.0], [-10.4, -4.6], [-8.0, -5.6], [-7.2, -3.4],
        [-8.4, -0.8], [-8.2, 3.0], [-9.6, 8.0], [-10.4, 13.0], [-9.4, 17.2],
        // left shoulder
        [-7.2, 19.4], [-3.4, 20.6], [-5.0, 22.6], [-8.0, 24.0],
        // left hat brim
        [-13.0, 24.8], [-16.6, 26.6], [-17.2, 29.6], [-14.5, 32.6], [-9.5, 34.6],
      ];
      const silShape = smoothShape(sil);
      mesh(flat(silShape, Hc, 0.45, 2), antiqueBrass, catrina, 'catrina-body');
      const topY = Hc;

      const blob = (x, y, sx, sy, sz, mat, ry = 0) => {
        const m = mesh(new THREE.SphereGeometry(1, 18, 12), mat || antiqueBrass, catrina);
        m.scale.set(sx, sy, sz);
        m.position.set(x, topY - 0.3 + sy * 0.35, -y);
        m.rotation.y = ry;
        return m;
      };
      const rod = (x0, y0, x1, y1, r, mat) => {
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy);
        const m = mesh(new THREE.CapsuleGeometry(r, Math.max(0.1, len - 2 * r), 4, 10), mat || antiqueBrass, catrina);
        // capsule axis is +Y; rotate about X by 90deg to lie along z, then about Y to aim
        m.rotation.x = Math.PI / 2;
        m.rotation.y = Math.atan2(dx, -dy) * 0; // set below via quaternion instead
        m.rotation.set(0, 0, 0);
        const dir = new THREE.Vector3(dx, 0, -dy).normalize();
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        m.position.set((x0 + x1) / 2, topY + r * 0.55, -(y0 + y1) / 2);
        return m;
      };

      // wide ruffled hat brim: scalloped disc
      const brimShape = new THREE.Shape();
      const NB = 72;
      for (let i = 0; i <= NB; i++) {
        const a = (i / NB) * Math.PI * 2;
        const r = 1 + 0.045 * Math.cos(a * 14);
        const px = Math.cos(a) * 17.4 * r, py = Math.sin(a) * 6.4 * r;
        if (i === 0) brimShape.moveTo(px, py); else brimShape.lineTo(px, py);
      }
      const brim = mesh(flat(brimShape, 1.2, 0.25, 2), antiqueBrass, catrina, 'catrina-hat-brim');
      brim.position.set(0, topY - 0.2, -31.2);
      brim.scale.set(1, 1, 0.72);
      // hat crown
      const crown = mesh(new THREE.CylinderGeometry(4.6, 5.6, 2.4, 28), antiqueBrass, catrina);
      crown.scale.set(1, 1, 0.8);
      crown.position.set(0, topY + 1.6, -33.6);
      const crownTop = blob(0, 32.6, 4.6, 1.0, 3.7);
      crownTop.position.y = topY + 2.7;
      // flower on the hat (viewer's right)
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        blob(4.6 + Math.cos(a) * 1.3, 33.8 + Math.sin(a) * 1.3, 1.1, 0.55, 1.1);
      }
      blob(4.6, 33.8, 0.8, 0.7, 0.8, antiqueBrassDark);

      // skull
      blob(0, 27.6, 4.0, 2.0, 4.0);
      blob(0, 24.4, 2.6, 1.5, 2.2); // jaw
      for (const ex of [-1.7, 1.7]) {
        const eye = mesh(new THREE.SphereGeometry(1, 14, 10), antiqueBrassDark, catrina);
        eye.scale.set(1.25, 0.6, 1.2);
        eye.position.set(ex, topY + 1.9, -27.9);
        eye.scale.set(1.35, 0.6, 1.35);
      }
      const nose = mesh(new THREE.ConeGeometry(0.6, 1.2, 3), antiqueBrassDark, catrina);
      nose.rotation.x = Math.PI;
      nose.position.set(0, topY + 1.9, -26.0);
      const teeth = mesh(new THREE.BoxGeometry(3.2, 0.45, 1.0), antiqueBrassPale, catrina);
      teeth.position.set(0, topY + 1.8, -24.2);
      // neck
      rod(0, 22.6, 0, 20.0, 1.5);

      // ribcage / bodice
      blob(0, 14.8, 4.6, 1.5, 5.6);
      for (let i = 0; i < 4; i++) {
        const rib = mesh(new THREE.TorusGeometry(3.6 - i * 0.35, 0.38, 6, 20, Math.PI), antiqueBrassPale, catrina);
        rib.rotation.x = -Math.PI / 2;
        rib.scale.set(1, 0.55, 1);
        rib.position.set(0, topY + 1.25, -(17.6 - i * 1.9));
      }
      const sternum = mesh(new THREE.BoxGeometry(0.6, 0.4, 7.4), antiqueBrassPale, catrina);
      sternum.position.set(0, topY + 1.3, -14.6);

      // shoulders
      rod(-6.4, 19.2, 6.4, 19.2, 1.25);

      // left arm (viewer's left): bent, hand on hip
      rod(-6.8, 18.6, -9.4, 12.0, 1.05);
      rod(-9.4, 12.0, -10.6, 4.0, 0.95);
      rod(-10.6, 4.0, -8.6, -3.6, 0.9);
      blob(-7.6, -4.4, 1.6, 0.8, 1.5); // hand on hip
      // right arm (viewer's right): straight down at side, slightly out
      rod(6.8, 18.6, 8.8, 10.0, 1.05);
      rod(8.8, 10.0, 8.8, 1.0, 0.95);
      rod(8.8, 1.0, 8.2, -6.0, 0.85);
      blob(8.1, -7.2, 1.2, 0.7, 1.7); // hand

      // narrow waist / pelvis
      blob(0, 3.0, 4.4, 1.3, 4.2);

      // long pleated skirt
      blob(0, -16.0, 8.2, 1.2, 17.0);
      for (let i = -3; i <= 3; i++) {
        const y0 = -6.0, y1 = -32.5 + Math.abs(i) * 0.3;
        rod(i * 1.25, y0, i * 2.9, y1, 0.42, i % 2 === 0 ? antiqueBrass : antiqueBrassDark);
      }
      // flower on the skirt (lower left)
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        blob(-6.0 + Math.cos(a) * 1.5, -26.5 + Math.sin(a) * 1.5, 1.2, 0.5, 1.2);
      }
      blob(-6.0, -26.5, 0.8, 0.65, 0.8, antiqueBrassDark);
      // hem ruffle
      const hem = mesh(new THREE.BoxGeometry(21.0, 0.7, 1.4), antiqueBrass, catrina);
      hem.position.set(0, topY + 0.5, 33.2);

      // legs + tiny shoes peeking below the hem
      rod(-3.0, -33.0, -3.4, -37.0, 0.9);
      rod(3.0, -33.0, 3.6, -37.0, 0.9);
      const shoeL = blob(-3.8, -38.4, 1.5, 0.8, 2.4);
      shoeL.rotation.y = 0.25;
      const shoeR = blob(4.2, -38.4, 1.5, 0.8, 2.4);
      shoeR.rotation.y = -0.3;

      // place: eyelet centre at z = catEye
      catrina.position.set(0, 0.2, catEye + eyeY);
    }
  }

  // =====================================================================
  // 4. BLACK-HEADED YAMAHA SPARE KEY (lower left)
  // =====================================================================
  const spare = item(-110, 62, 180 + 32, 0, 'spare-key');
  {
    // pentagonal head: flat top edge where the blade enters, chamfered shoulders,
    // sides tapering to a rounded bottom point; ring hole near the bottom.
    const raw = [
      [-7.5, 21.5], [7.5, 21.5],
      [16.5, 12.0],
      [17.8, 1.0],
      [12.0, -13.5],
      [0, -20.0],
      [-12.0, -13.5],
      [-17.8, 1.0],
      [-16.5, 12.0],
    ];
    // round the corners slightly
    const head = new THREE.Shape();
    const n = raw.length, cr = 2.6;
    const P = raw.map(p => new THREE.Vector2(p[0], p[1]));
    for (let i = 0; i < n; i++) {
      const prev = P[(i - 1 + n) % n], cur = P[i], next = P[(i + 1) % n];
      const d1 = prev.clone().sub(cur), d2 = next.clone().sub(cur);
      const l1 = d1.length(), l2 = d2.length();
      const r1 = Math.min(cr, l1 * 0.45), r2 = Math.min(cr, l2 * 0.45);
      const A = cur.clone().add(d1.multiplyScalar(r1 / l1));
      const B = cur.clone().add(d2.multiplyScalar(r2 / l2));
      if (i === 0) head.moveTo(A.x, A.y); else head.lineTo(A.x, A.y);
      head.quadraticCurveTo(cur.x, cur.y, B.x, B.y);
    }
    head.closePath();
    head.holes.push(circleHole(0, 12.8, 3.3));
    const Hs = 4.6;
    mesh(flat(head, Hs, 0.9, 3), matteBlack, spare, 'spare-head');
    // Yamaha circular tuning-fork emblem, debossed ring with raised silver forks (toward blade end)
    const yForkMat = new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.85, roughness: 0.38, envMap: envTex, envMapIntensity: 1.1 });
    const yRecess = new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.75, metalness: 0.05 });
    const yLogo = new THREE.Group();
    yLogo.name = 'yamaha-emblem';
    spare.add(yLogo);
    const logoZ = -2.0, logoR = 6.6;
    const dish = mesh(new THREE.CylinderGeometry(logoR, logoR, 0.3, 48), yRecess, yLogo, 'yamaha-emblem-recess');
    dish.position.set(0, Hs - 0.1, logoZ);
    const rimY = mesh(new THREE.TorusGeometry(logoR, 0.42, 8, 56), yForkMat, yLogo, 'yamaha-emblem-ring');
    rimY.rotation.x = Math.PI / 2;
    rimY.position.set(0, Hs + 0.08, logoZ);
    // one tuning fork pointing +y (shape), stem toward centre
    const forkShape = () => {
      const s = new THREE.Shape();
      const pts = [
        [-0.42, 0.9], [-0.42, 3.1], [-1.05, 3.1], [-1.05, 5.3], [-0.62, 5.3], [-0.62, 3.6],
        [0.62, 3.6], [0.62, 5.3], [1.05, 5.3], [1.05, 3.1], [0.42, 3.1], [0.42, 0.9],
      ];
      s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      s.closePath();
      return s;
    };
    for (let k = 0; k < 3; k++) {
      const fg = flat(forkShape(), 0.45, 0.06, 1);
      const fm = mesh(fg, yForkMat, yLogo, 'yamaha-tuning-fork-' + k);
      fm.rotation.y = -k * 120 * D2R;
      fm.position.set(0, Hs - 0.02, logoZ);
    }
    // recessed silver YAMAHA wordmark between emblem and ring hole
    const wmTex = canvasTexture(512, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2); ctx.rotate(Math.PI); ctx.translate(-w / 2, -h / 2);
      ctx.fillStyle = '#c8ccd1';
      ctx.font = 'bold 92px "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '10px';
      ctx.fillText('YAMAHA', w / 2, h / 2 + 4);
    });
    if (wmTex) {
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 3.9), new THREE.MeshStandardMaterial({ map: wmTex, transparent: true, alphaTest: 0.35, color: 0xd8dce0, metalness: 0.7, roughness: 0.4, envMap: envTex, envMapIntensity: 1.0 }));
      wm.name = 'yamaha-wordmark';
      wm.rotation.x = -Math.PI / 2;
      wm.position.set(0, Hs + 0.03, 5.6);
      spare.add(wm);
      const wmRec = mesh(flat(rrShape(17.5, 5.2, 1.2, 0, 5.6), 0.25, 0, 1), yRecess, spare, 'yamaha-wordmark-recess');
      wmRec.position.y = Hs - 0.22;
    }
    // brass blade
    const bl = bladeOutline(3.8, 20, 66, 5, -1, 1.35);
    // bladeOutline builds downward; mirror for upward blade
    const up = bl.map(p => [p[0], -p[1]]);
    mesh(flat(polyShape(up), 2.2, 0.25, 1), brushedSteel, spare, 'yamaha-blade');
    bladeGroove(spare, 1.0, -24, -60, 2.22, chromeSoft, 0.7);
    // shoulder
    mesh(flat(rrShape(12, 4, 1, 0, 20.5), 3.4, 0.4, 2), matteBlack, spare).position.y = 0.3;
  }
  const spareRing = item(-100, 82, 0, 0, 'spare-split-ring');
  splitRing(spareRing, 11.5, 1.0, nickel, 'spare-split-ring-coil');


  // Spread the layout horizontally so the footprint approaches ~0.42 (X) x ~0.34 (Z).
  const SPREAD_X = 1.0;
  const SPREAD_Z = 1.0;
  for (const ch of root.children) { ch.position.x *= SPREAD_X; ch.position.z *= SPREAD_Z; }

  // =====================================================================
  // Normalise: footprint, center X/Z, rest on y = 0
  // =====================================================================
  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root);
  let size = box.getSize(new THREE.Vector3());
  const s = Math.min(0.42 / size.x, 0.34 / size.z);
  root.scale.setScalar(s);
  root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);

  function animate(timeSec, isActive) {
    // Keys rest still on the desk; no motion needed.
  }

  return { group, animate };
}

export default createDeviceModel;
