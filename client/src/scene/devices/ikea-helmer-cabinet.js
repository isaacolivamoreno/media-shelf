// IKEA HELMER 6-drawer metal cabinet - light-grey powder-coated steel shell,
// six satin pewter/taupe drawer fronts with stamped label holders and chrome
// wire U-pulls, small monochrome sticker strip on the right side panel.
// Pure ES module, zero imports (THREE is passed in).
// Units: 1 unit ~= 0.89 m. 0.32 W (X) x 0.48 D (Z) x 0.78 H (Y), base on y = 0,
// centered in X/Z, drawer fronts facing +Z.

export const DEVICE_META = {
  id: 'ikea-helmer-cabinet',
  name: 'IKEA Helmer 6-Drawer Cabinet',
  category: 'furniture',
  brand: 'IKEA',
  model: 'HELMER',
};

export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'ikea-helmer-cabinet';

  // ---------------- dimensions ----------------
  const W = 0.32, D = 0.48, H = 0.78;
  const halfW = W / 2, halfD = D / 2;
  const castH = 0.012;          // caster height -> body bottom
  const sideT = 0.009;          // side panel thickness
  const stileW = 0.0175;        // front vertical stiles
  const topRailH = 0.041;       // front top rail (part of the top tray)
  const botRailH = 0.017;       // front bottom rail
  const railT = 0.008;
  const drawerCount = 6;
  const gap = 0.0032;

  // ---------------- helpers ----------------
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

  // studio equirect environment so chrome and satin metal pick up soft reflections
  const envTex = canvasTexture(512, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0.0, '#ffffff');
    grd.addColorStop(0.25, '#eef0f3');
    grd.addColorStop(0.46, '#aeb4bc');
    grd.addColorStop(0.50, '#4a4d53');
    grd.addColorStop(0.66, '#5d564f');
    grd.addColorStop(1.0, '#2c2926');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.fillRect(50, 14, 110, 70);
    g.fillRect(320, 24, 70, 76);
    g.fillStyle = 'rgba(20,22,26,0.7)';
    g.fillRect(190, 60, 26, 60);
    g.fillRect(420, 50, 30, 66);
  });
  if (envTex) envTex.mapping = THREE.EquirectangularReflectionMapping;

  // subtle satin grain for the drawer fronts
  const drawerGrain = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    let seed = 12345;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 2600; i++) {
      const y = rnd() * h, x = rnd() * w, len = 10 + rnd() * 60;
      const v = rnd() > 0.5 ? 255 : 0;
      g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.03 + rnd() * 0.05) + ')';
      g.lineWidth = 0.6 + rnd();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 1.2); g.stroke();
    }
  });

  // rounded rectangle box, centered, bevelled edges (folded sheet-metal look)
  function roundedBox(w, h, d, r, bevel) {
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
    bevel = Math.min(bevel, d / 2 - 1e-4);
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel,
      bevelSize: bevel, bevelSegments: 2, curveSegments: 4,
    });
    g.translate(0, 0, -(d - 2 * bevel) / 2);
    return g;
  }

  function mesh(geo, mat, name, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  }
  function box(w, h, d, mat, name, x, y, z) {
    return mesh(new THREE.BoxGeometry(w, h, d), mat, name, x, y, z);
  }

  // ---------------- materials ----------------
  const shell = new THREE.MeshStandardMaterial({ color: 0xd4d6d8, roughness: 0.48, metalness: 0.2, envMap: envTex, envMapIntensity: 0.55 });
  const shellTop = new THREE.MeshStandardMaterial({ color: 0xd8dadb, roughness: 0.44, metalness: 0.2, envMap: envTex, envMapIntensity: 0.6 });
  const drawerMat = new THREE.MeshStandardMaterial({ color: 0x7a716a, roughness: 0.36, metalness: 0.55, map: drawerGrain, envMap: envTex, envMapIntensity: 0.85 });
  const drawerEdge = new THREE.MeshStandardMaterial({ color: 0x5b544e, roughness: 0.4, metalness: 0.5, envMap: envTex, envMapIntensity: 0.7 });
  const cavity = new THREE.MeshStandardMaterial({ color: 0x14120f, roughness: 0.9, metalness: 0.0 });
  const labelInner = new THREE.MeshStandardMaterial({ color: 0x5a534d, roughness: 0.42, metalness: 0.5, envMap: envTex, envMapIntensity: 0.6 });
  const labelRim = new THREE.MeshStandardMaterial({ color: 0x3a3531, roughness: 0.38, metalness: 0.6, envMap: envTex, envMapIntensity: 0.7 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e5e8, metalness: 0.9, roughness: 0.18, envMap: envTex, envMapIntensity: 1.35 });
  const rivet = new THREE.MeshStandardMaterial({ color: 0xc9cdd1, metalness: 0.85, roughness: 0.25, envMap: envTex, envMapIntensity: 1.1 });
  const casterMat = new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.6, metalness: 0.1 });
  const casterStem = new THREE.MeshStandardMaterial({ color: 0x8d9094, roughness: 0.4, metalness: 0.6 });

  // ---------------- casters (tucked under, bottoms at y = 0) ----------------
  const castR = castH / 2;
  const castPositions = [[-halfW + 0.035, -halfD + 0.04], [halfW - 0.035, -halfD + 0.04], [-halfW + 0.035, halfD - 0.04], [halfW - 0.035, halfD - 0.04]];
  castPositions.forEach(([cx, cz], i) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(castR, castR, 0.011, 18), casterMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(cx, castR, cz);
    wheel.name = 'caster-wheel-' + i;
    wheel.castShadow = true;
    group.add(wheel);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.014), casterStem);
    fork.position.set(cx, castH - 0.002, cz);
    fork.name = 'caster-fork-' + i;
    group.add(fork);
  });

  // ---------------- outer shell ----------------
  const bodyBottom = castH - 0.002;
  const sideTop = H - 0.012;          // side panels tuck under the top tray
  const sideH = sideTop - bodyBottom;
  // side panels
  box(sideT, sideH, D - 0.002, shell, 'side-panel-left', -halfW + sideT / 2, bodyBottom + sideH / 2, -0.001);
  box(sideT, sideH, D - 0.002, shell, 'side-panel-right', halfW - sideT / 2, bodyBottom + sideH / 2, -0.001);
  // back panel
  box(W - 2 * sideT, sideH, 0.006, shell, 'back-panel', 0, bodyBottom + sideH / 2, -halfD + 0.003);
  // bottom panel
  box(W - 2 * sideT, 0.006, D - 0.01, shell, 'bottom-panel', 0, bodyBottom + 0.003, 0);
  // dark interior cavity behind the drawers (shows through the shadow gaps)
  box(W - 2 * sideT - 0.002, sideH - 0.01, 0.01, cavity, 'interior-cavity', 0, bodyBottom + sideH / 2, halfD - 0.03);

  // top tray: lid with a folded-down lip on all sides, slightly proud of the body,
  // front lip overhanging a touch over the front frame
  const trayH = topRailH + 0.004;
  const trayBottom = H - trayH;
  const lipT = 0.0045;
  const trayOutX = halfW + 0.0015;
  const trayBack = -halfD - 0.001;
  const trayFront = halfD + 0.004;
  // top plate
  box(trayOutX * 2, 0.006, trayFront - trayBack, shellTop, 'top-plate', 0, H - 0.003, (trayFront + trayBack) / 2);
  const lipTop = H - 0.005, lipH = lipTop - trayBottom;
  // front lip (overhangs)
  box(trayOutX * 2, lipH, lipT, shell, 'top-lip-front', 0, trayBottom + lipH / 2, trayFront - lipT / 2);
  box(trayOutX * 2, lipH, lipT, shell, 'top-lip-back', 0, trayBottom + lipH / 2, trayBack + lipT / 2);
  box(lipT, lipH, trayFront - trayBack, shell, 'top-lip-left', -trayOutX + lipT / 2, trayBottom + lipH / 2, (trayFront + trayBack) / 2);
  box(lipT, lipH, trayFront - trayBack, shell, 'top-lip-right', trayOutX - lipT / 2, trayBottom + lipH / 2, (trayFront + trayBack) / 2);

  // front frame: stiles + bottom rail
  const frameFront = halfD;
  const frameBack = halfD - railT;
  const railTopY = H - topRailH;            // underside of the top rail
  const botRailTop = bodyBottom + botRailH;
  const stileH = railTopY - bodyBottom;
  box(stileW, stileH, railT, shell, 'front-stile-left', -halfW + stileW / 2, bodyBottom + stileH / 2, frameFront - railT / 2);
  box(stileW, stileH, railT, shell, 'front-stile-right', halfW - stileW / 2, bodyBottom + stileH / 2, frameFront - railT / 2);
  box(W - 2 * stileW + 0.001, botRailH, railT, shell, 'front-bottom-rail', 0, bodyBottom + botRailH / 2, frameFront - railT / 2);

  // ---------------- drawers ----------------
  const openBottom = botRailTop + gap * 0.6;
  const openTop = railTopY - gap * 0.6;
  const drawerH = (openTop - openBottom - gap * (drawerCount - 1)) / drawerCount;
  const drawerW = W - 2 * stileW - 2 * 0.0028;
  const frontT = 0.009;
  const drawerFrontZ = frameFront - 0.0022;       // drawer face slightly recessed behind frame
  const drawerFaceZ = drawerFrontZ;               // front surface z
  const drawerBackZ = drawerFrontZ - frontT;

  // chrome wire U-pull template: lies in XY, projects toward +Z
  // Chrome wire U-pull lying completely flat: the whole U sits in a horizontal
  // plane, legs projecting straight forward (+Z), parallel to the floor.
  function makeHandleGeometry() {
    const hw = 0.041;        // half width between legs
    const proj = 0.034;      // forward projection of the grip bar
    const cr = 0.010;        // corner radius (in the horizontal plane)
    const pts = [];
    // left mount, starts just inside the drawer face
    pts.push(new THREE.Vector3(-hw, 0, -0.004));
    pts.push(new THREE.Vector3(-hw, 0, 0.0));
    pts.push(new THREE.Vector3(-hw, 0, proj - cr));
    // front-left corner
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * Math.PI / 2;
      pts.push(new THREE.Vector3(-hw + cr - cr * Math.cos(a), 0, proj - cr + cr * Math.sin(a)));
    }
    // front-right corner
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI / 2;
      pts.push(new THREE.Vector3(hw - cr + cr * Math.sin(a), 0, proj - cr + cr * Math.cos(a)));
    }
    pts.push(new THREE.Vector3(hw, 0, 0.0));
    pts.push(new THREE.Vector3(hw, 0, -0.004));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    return new THREE.TubeGeometry(curve, 56, 0.0034, 10, false);
  }
  const handleGeo = makeHandleGeometry();
  const mountGeo = new THREE.CylinderGeometry(0.0046, 0.005, 0.003, 14);

  const labelW = 0.052, labelH = 0.0245;

  for (let i = 0; i < drawerCount; i++) {
    const yTop = openTop - i * (drawerH + gap);
    const cy = yTop - drawerH / 2;
    const front = mesh(roundedBox(drawerW, drawerH, frontT, 0.0035, 0.0012), drawerMat, 'drawer-front-' + (i + 1), 0, cy, drawerBackZ + frontT / 2);
    // drawer box body behind the front (visible only in gaps)
    box(drawerW - 0.004, drawerH + gap * 0.9, 0.36, cavity, 'drawer-box-' + (i + 1), 0, cy, drawerBackZ - 0.18);

    // stamped label holder: thin dark rim + slightly recessed inner plate
    const labCY = yTop - drawerH * 0.27;
    const rimT = 0.0022;
    const rimZ = drawerFaceZ + 0.0004;
    box(labelW + 2 * rimT, rimT, 0.0012, labelRim, 'label-rim-top-' + (i + 1), 0, labCY + labelH / 2 + rimT / 2, rimZ);
    box(labelW + 2 * rimT, rimT, 0.0012, labelRim, 'label-rim-bottom-' + (i + 1), 0, labCY - labelH / 2 - rimT / 2, rimZ);
    box(rimT, labelH, 0.0012, labelRim, 'label-rim-left-' + (i + 1), -labelW / 2 - rimT / 2, labCY, rimZ);
    box(rimT, labelH, 0.0012, labelRim, 'label-rim-right-' + (i + 1), labelW / 2 + rimT / 2, labCY, rimZ);
    box(labelW, labelH, 0.0008, labelInner, 'label-plate-' + (i + 1), 0, labCY, drawerFaceZ - 0.0002);

    // handle + mounting rivets, just below the label slot
    const mountY = labCY - labelH / 2 - 0.0095;
    const handle = new THREE.Mesh(handleGeo, chrome);
    handle.name = 'drawer-handle-' + (i + 1);
    handle.position.set(0, mountY, drawerFaceZ);
    handle.castShadow = true;
    group.add(handle);
    [-0.041, 0.041].forEach((mx, k) => {
      const rv = new THREE.Mesh(mountGeo, rivet);
      rv.rotation.x = Math.PI / 2;
      rv.position.set(mx, mountY, drawerFaceZ + 0.0012);
      rv.name = 'handle-rivet-' + (i + 1) + '-' + k;
      group.add(rv);
    });
  }

  // ---------------- right-side sticker strip ----------------
  const stickerTex = canvasTexture(512, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const sticker = (x, y, sw, sh, rot, bg, draw) => {
      g.save();
      g.translate(x + sw / 2, y + sh / 2);
      g.rotate(rot);
      g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 3;
      g.fillStyle = bg;
      g.fillRect(-sw / 2, -sh / 2, sw, sh);
      g.shadowColor = 'transparent';
      draw(g, sw, sh);
      g.restore();
    };
    const lines = (g, sw, sh, color, n, top, lh, thick) => {
      g.fillStyle = color;
      for (let k = 0; k < n; k++) {
        const lw = sw * (0.45 + ((k * 37) % 40) / 100);
        g.fillRect(-lw / 2, -sh / 2 + top + k * lh, lw, thick);
      }
    };
    // canvas left edge = front of cabinet (+Z) because the plane is rotated to face +X
    // 1: black sticker, white hand-lettered look
    sticker(26, 30, 200, 250, -0.02, '#17171a', (g, sw, sh) => {
      g.strokeStyle = '#e8e6e0'; g.lineWidth = 5;
      g.strokeRect(-sw / 2 + 12, -sh / 2 + 12, sw - 24, sh - 24);
      g.fillStyle = '#ecebe6';
      g.font = 'bold 34px sans-serif'; g.textAlign = 'center';
      g.fillText('LIVE', 0, -sh / 2 + 70);
      lines(g, sw, sh, '#cfcdc6', 4, 110, 30, 9);
    });
    // 2: dark charcoal sticker with a circular motif
    sticker(40, 300, 190, 190, 0.03, '#232226', (g, sw, sh) => {
      g.strokeStyle = '#d8d6cf'; g.lineWidth = 6;
      g.beginPath(); g.arc(0, -12, 52, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(0, -12, 14, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#d8d6cf'; g.fillRect(-60, sh / 2 - 40, 120, 10);
    });
    // 3: light grey sticker with white border
    sticker(22, 510, 215, 150, -0.015, '#f1f0ec', (g, sw, sh) => {
      g.fillStyle = '#8d8f93'; g.fillRect(-sw / 2 + 8, -sh / 2 + 8, sw - 16, sh - 16);
      g.fillStyle = '#f4f3ef'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center';
      g.fillText('piano', 0, 6);
      g.fillRect(-70, 24, 140, 6);
    });
    // 4: monochrome photo-style sticker
    sticker(36, 680, 200, 160, 0.025, '#1b1b1e', (g, sw, sh) => {
      g.fillStyle = '#e9e7e1'; g.fillRect(-sw / 2 + 10, -sh / 2 + 10, sw - 20, sh - 44);
      g.fillStyle = '#3a3a3e';
      g.beginPath(); g.arc(-30, -6, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a5a5f';
      g.beginPath(); g.moveTo(-sw / 2 + 10, sh / 2 - 34); g.lineTo(-10, -20); g.lineTo(40, sh / 2 - 34); g.fill();
      g.fillStyle = '#c9c7c0'; g.fillRect(-50, sh / 2 - 26, 100, 8);
    });
  });
  if (stickerTex) {
    const sw = 0.15, sh = 0.30;
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh),
      new THREE.MeshStandardMaterial({ map: stickerTex, transparent: true, roughness: 0.55, metalness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    decal.rotation.y = Math.PI / 2;
    // plane local +X maps to world -Z after +90deg Y rotation -> canvas left = +Z (front)
    decal.position.set(halfW + 0.0006, H - 0.03 - sh / 2 - 0.012, halfD - 0.012 - sw / 2);
    decal.name = 'right-side-stickers';
    group.add(decal);
  }

  group.userData.deviceMeta = DEVICE_META;

  const topSurfaceY = H;
  function animate(timeSec, isActive) {
    // static furniture; nothing to animate
  }

  return { group, animate, topSurfaceY };
}
