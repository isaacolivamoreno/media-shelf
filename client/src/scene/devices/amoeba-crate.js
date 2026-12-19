// Amoeba Music 12" LP Baltic Birch Plywood Vinyl Record Crate
// Pure browser ES module, zero imports. Pass the THREE namespace to createDeviceModel(THREE).
// Real-world meters scale: ~0.356m W (X) x 0.376m D (Z) x 0.285m H (Y),
// resting cleanly on its two bottom runner rails at minY = 0. +Z is front (Amoeba logo face), +Y is up.

export const DEVICE_META = {
  id: 'amoeba-crate',
  title: 'Amoeba Music Vinyl Crate',
  name: 'Amoeba Music Birch Vinyl Crate',
  brand: 'Amoeba Music',
  model: '12" LP Birch Plywood Crate',
  category: 'storage',
  setupGroup: 'Vinyl Storage',
  subFormat: '12" LP Wooden Record Crate',
  notes: 'Baltic birch plywood Amoeba Music 12" LP crate with interlocking finger-joint corners, 3 horizontal side slats, laser-engraved Amoeba Music logo, and 30 leaning LP records led by Nortec Collective: Bostich + Fussible - Greatest Hits.',
  dimensionsMm: { w: 356, d: 376, h: 262 },
  accentColor: '#d4df33',
};

export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'amoeba-crate';

  // ---------------- real-world dimensions (meters) ----------------
  const W = 0.356;          // outer width (X)
  const D = 0.376;          // outer depth (Z, front-to-back)
  const H = 0.262;          // outer height (Y) - authentic Amoeba crate proportion
  const T = 0.012;          // 12mm Baltic birch plywood thickness
  const FOOT_H = 0.014;     // bottom runner rail height
  const FLOOR_T = 0.011;    // bottom floor slat thickness
  const FLOOR_TOP_Y = FOOT_H + FLOOR_T; // 0.025m

  const INNER_W = W - 2 * T; // 0.332m clear inside width
  const INNER_D = D - 2 * T; // 0.352m clear inside depth

  // Side slat vertical layout (3 slats + 2 open viewing gaps)
  const SLAT_H = 0.051;
  const SLAT_Y = [
    FOOT_H + SLAT_H / 2,                 // bottom slat: 0.014 .. 0.065
    (FOOT_H + H) / 2,                    // middle slat: 0.1125 .. 0.1635
    H - SLAT_H / 2,                      // top slat:    0.211 .. 0.262
  ];

  // ---------------- canvas & PRNG helpers ----------------
  const HAS_DOM = typeof document !== 'undefined';
  function makeCanvas(w, h) {
    if (!HAS_DOM) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function texFrom(c, srgb = true, repeatX = 1, repeatY = 1) {
    if (!c) return null;
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeatX !== 1 || repeatY !== 1) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
    }
    return t;
  }
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------- 1. Baltic birch flat wood grain texture ----------------
  function drawBirchBase(g, w, h, seed = 4091, horizontal = true) {
    const rnd = mulberry(seed);
    // Warm pale blonde Baltic birch base
    const grd = g.createLinearGradient(0, 0, horizontal ? 0 : w, horizontal ? h : 0);
    grd.addColorStop(0.0, '#e0d0b0');
    grd.addColorStop(0.35, '#d9c6a2');
    grd.addColorStop(0.68, '#dfcfa9');
    grd.addColorStop(1.0, '#d4bf99');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);

    // Broad soft veneer color bands
    for (let i = 0; i < 24; i++) {
      const pos = rnd() * (horizontal ? h : w);
      const band = 18 + rnd() * 65;
      const dark = rnd() > 0.48;
      g.fillStyle = dark
        ? `rgba(166, 134, 92, ${(0.04 + rnd() * 0.06).toFixed(3)})`
        : `rgba(248, 238, 214, ${(0.05 + rnd() * 0.07).toFixed(3)})`;
      if (horizontal) g.fillRect(0, pos, w, band);
      else g.fillRect(pos, 0, band, h);
    }

    // Flowing subtle birch grain fibers
    for (let i = 0; i < 420; i++) {
      const base = rnd() * (horizontal ? h : w);
      const amp = 2 + rnd() * 9;
      const freq = (0.5 + rnd() * 1.6) * Math.PI * 2 / (horizontal ? w : h);
      const phase = rnd() * Math.PI * 2;
      const alpha = 0.035 + rnd() * 0.085;
      const shade = rnd() > 0.35 ? '148, 114, 72' : '244, 232, 206';
      g.strokeStyle = `rgba(${shade}, ${alpha.toFixed(3)})`;
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath();
      const steps = 28;
      for (let s = 0; s <= steps; s++) {
        const u = (s / steps) * (horizontal ? w : h);
        const v = base + Math.sin(u * freq + phase) * amp;
        if (s === 0) {
          if (horizontal) g.moveTo(u, v); else g.moveTo(v, u);
        } else {
          if (horizontal) g.lineTo(u, v); else g.lineTo(v, u);
        }
      }
      g.stroke();
    }

    // Subtle cathedral grain arcs (typical rotary-cut birch plywood veneer)
    for (let k = 0; k < 5; k++) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      const rx = 140 + rnd() * 240;
      const ry = 22 + rnd() * 55;
      for (let r = 0; r < 8; r++) {
        g.strokeStyle = `rgba(155, 122, 80, ${(0.035 + (r % 2) * 0.025).toFixed(3)})`;
        g.lineWidth = 1.2 + rnd() * 1.2;
        g.beginPath();
        g.ellipse(cx, cy, rx + r * 26, ry + r * 8, horizontal ? 0 : Math.PI / 2, 0, Math.PI * 2);
        g.stroke();
      }
    }

    // Tiny pale birch speckles / pores
    for (let i = 0; i < 650; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const len = 3 + rnd() * 11;
      g.fillStyle = `rgba(130, 98, 62, ${(0.04 + rnd() * 0.06).toFixed(3)})`;
      if (horizontal) g.fillRect(x, y, len, 1.1);
      else g.fillRect(x, y, 1.1, len);
    }
  }

  function buildBirchFaceTexture(seed = 4091, horizontal = true) {
    const c = makeCanvas(512, 512);
    if (!c) return null;
    drawBirchBase(c.getContext('2d'), 512, 512, seed, horizontal);
    return texFrom(c, true);
  }

  // ---------------- 2. Multi-ply Baltic birch striped edge texture ----------------
  // 9-ply lamination: alternating light blonde face veneers, slightly darker cross-grain plies, thin glue lines
  function buildPlyEdgeTexture(horizontalStripes = true) {
    const Wp = 512, Hp = 256;
    const c = makeCanvas(Wp, Hp);
    if (!c) return null;
    const g = c.getContext('2d');
    const rnd = mulberry(horizontalStripes ? 7711 : 7729);

    const plyColors = [
      '#e4d4b4', // outer face ply
      '#b79468', // cross-grain dark ply
      '#e1d0ae', // inner light ply
      '#bc9a6e', // cross-grain
      '#dfd0ae', // core light ply
      '#b59164', // cross-grain
      '#e2d2b1', // inner light ply
      '#ba966a', // cross-grain
      '#e4d4b4', // outer face ply
    ];
    const plyWeights = [0.09, 0.12, 0.115, 0.115, 0.12, 0.115, 0.115, 0.12, 0.09];

    if (horizontalStripes) {
      let y = 0;
      for (let i = 0; i < plyColors.length; i++) {
        const ph = plyWeights[i] * Hp;
        g.fillStyle = plyColors[i];
        g.fillRect(0, y, Wp, ph + 0.5);

        // Fine end-grain texture inside each ply
        const isDark = i % 2 === 1;
        for (let s = 0; s < 140; s++) {
          const sx = rnd() * Wp;
          const sy = y + rnd() * ph;
          g.fillStyle = isDark
            ? `rgba(92, 64, 36, ${(0.08 + rnd() * 0.14).toFixed(3)})`
            : `rgba(160, 128, 86, ${(0.05 + rnd() * 0.08).toFixed(3)})`;
          g.fillRect(sx, sy, 2 + rnd() * 14, 1.2 + rnd() * 1.4);
        }

        // Thin dark-brown phenolic glue line between plies
        if (i > 0) {
          g.fillStyle = 'rgba(104, 72, 40, 0.72)';
          g.fillRect(0, y - 0.8, Wp, 1.8);
        }
        y += ph;
      }
      // Subtle edge bevel darkening at top & bottom rim
      const topG = g.createLinearGradient(0, 0, 0, 14);
      topG.addColorStop(0, 'rgba(95, 68, 38, 0.25)');
      topG.addColorStop(1, 'rgba(95, 68, 38, 0)');
      g.fillStyle = topG;
      g.fillRect(0, 0, Wp, 14);
      const botG = g.createLinearGradient(0, Hp - 14, 0, Hp);
      botG.addColorStop(0, 'rgba(95, 68, 38, 0)');
      botG.addColorStop(1, 'rgba(95, 68, 38, 0.25)');
      g.fillStyle = botG;
      g.fillRect(0, Hp - 14, Wp, 14);
    } else {
      // Vertical ply stripes (e.g., on vertical cut ends)
      let x = 0;
      for (let i = 0; i < plyColors.length; i++) {
        const pw = plyWeights[i] * Wp;
        g.fillStyle = plyColors[i];
        g.fillRect(x, 0, pw + 0.5, Hp);

        const isDark = i % 2 === 1;
        for (let s = 0; s < 120; s++) {
          const sx = x + rnd() * pw;
          const sy = rnd() * Hp;
          g.fillStyle = isDark
            ? `rgba(92, 64, 36, ${(0.08 + rnd() * 0.14).toFixed(3)})`
            : `rgba(160, 128, 86, ${(0.05 + rnd() * 0.08).toFixed(3)})`;
          g.fillRect(sx, sy, 1.4 + rnd() * 1.6, 2 + rnd() * 14);
        }

        if (i > 0) {
          g.fillStyle = 'rgba(104, 72, 40, 0.72)';
          g.fillRect(x - 1.2, 0, 2.6, Hp);
        }
        x += pw;
      }
    }
    return texFrom(c, true);
  }

  // ---------------- 3. Laser-Engraved AMOEBA MUSIC Front Panel Texture ----------------
  function drawAmoebaLogo(g, cx, cy, scale, isBump = false) {
    g.save();
    g.translate(cx, cy);
    g.scale(scale, scale);

    const burnDark = isBump ? '#383838' : '#6c4726';
    const burnMid = isBump ? '#555555' : '#855a32';
    const burnFill = isBump ? 'rgba(95,95,95,0.28)' : 'rgba(138, 94, 52, 0.24)';
    const burnGlow = isBump ? 'rgba(120,120,120,0.18)' : 'rgba(150, 102, 54, 0.16)';

    // Classic organic wavy Amoeba splat/blob outline (7 rounded lobes)
    function traceAmoebaBlob(s) {
      g.beginPath();
      g.moveTo(-250 * s, -48 * s);
      // Top-left lobe
      g.bezierCurveTo(-275 * s, -125 * s, -185 * s, -165 * s, -125 * s, -125 * s);
      // Top-center tall star-like rounded lobe
      g.bezierCurveTo(-92 * s, -225 * s, 28 * s, -238 * s, 62 * s, -148 * s);
      // Top-right lobe
      g.bezierCurveTo(138 * s, -192 * s, 232 * s, -145 * s, 212 * s, -72 * s);
      // Right-mid lobe
      g.bezierCurveTo(286 * s, -42 * s, 294 * s, 58 * s, 214 * s, 88 * s);
      // Bottom-right lobe (tucks around MUSIC)
      g.bezierCurveTo(232 * s, 168 * s, 134 * s, 214 * s, 62 * s, 168 * s);
      // Bottom-center dip & lower-left lobe
      g.bezierCurveTo(12 * s, 212 * s, -108 * s, 198 * s, -128 * s, 128 * s);
      // Far-left lower lobe
      g.bezierCurveTo(-230 * s, 152 * s, -296 * s, 68 * s, -242 * s, 6 * s);
      g.bezierCurveTo(-266 * s, -12 * s, -260 * s, -34 * s, -250 * s, -48 * s);
      g.closePath();
    }

    // Subtle laser-burn toasted halo
    traceAmoebaBlob(1.015);
    g.fillStyle = burnGlow;
    g.fill();

    // Outer double amoeba contour
    traceAmoebaBlob(1.0);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = burnDark;
    g.lineWidth = 7.5;
    g.stroke();

    traceAmoebaBlob(0.955);
    g.strokeStyle = burnMid;
    g.lineWidth = 3.2;
    g.stroke();

    // Decorative little amoeba bubbles / dots around edge
    const dots = [
      [-196, -78, 8], [-164, 96, 7], [174, -88, 7.5],
      [196, 26, 6.5], [-42, -162, 6], [96, 146, 6],
    ];
    for (const [dx, dy, dr] of dots) {
      g.beginPath();
      g.arc(dx, dy, dr, 0, Math.PI * 2);
      g.strokeStyle = burnMid;
      g.lineWidth = 3;
      g.stroke();
    }

    // Chunky hand-lettered groovy "AMOEBA" across the center
    // Each letter slightly rotated & offset for that authentic hand-drawn Amoeba Music logo feel
    const amoebaLetters = [
      { ch: 'A', x: -186, y: 12, rot: -0.09, sx: 1.05, sy: 1.18 },
      { ch: 'M', x: -112, y: -4, rot: 0.04, sx: 1.08, sy: 1.15 },
      { ch: 'O', x: -34,  y: 8,  rot: -0.05, sx: 1.02, sy: 1.16 },
      { ch: 'E', x: 38,   y: -2, rot: 0.05, sx: 1.04, sy: 1.14 },
      { ch: 'B', x: 108,  y: 6,  rot: -0.04, sx: 1.05, sy: 1.16 },
      { ch: 'A', x: 182,  y: -6, rot: 0.08, sx: 1.06, sy: 1.18 },
    ];

    g.textAlign = 'center';
    g.textBaseline = 'middle';

    for (const l of amoebaLetters) {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.rot);
      g.scale(l.sx, l.sy);
      g.font = '900 108px "Arial Black", "Impact", "Trebuchet MS", sans-serif';

      // Soft pyrography shadow / drop thickness
      g.fillStyle = burnFill;
      g.fillText(l.ch, 3, 5);

      // Bold toasted outline
      g.lineJoin = 'round';
      g.lineWidth = 10.5;
      g.strokeStyle = burnDark;
      g.strokeText(l.ch, 0, 0);

      // Inner wood-tone cutout so letters read as laser-etched outline-filled typography
      g.fillStyle = isBump ? 'rgba(130,130,130,0.45)' : 'rgba(196, 166, 126, 0.55)';
      g.fillText(l.ch, 0, 0);

      // Crisp inner highlight / secondary groove
      g.lineWidth = 2.6;
      g.strokeStyle = burnMid;
      g.strokeText(l.ch, 0, 0);
      g.restore();
    }

    // Little dripping/wavy accents under AMOEBA (classic Amoeba logo touch)
    g.strokeStyle = burnDark;
    g.lineWidth = 4.2;
    g.beginPath();
    g.moveTo(-208, 66);
    g.quadraticCurveTo(-185, 92, -162, 68);
    g.quadraticCurveTo(-142, 86, -124, 66);
    g.stroke();

    // "MUSIC" tucked neatly below-right
    const musicLetters = [
      { ch: 'M', x: -38, y: 102, rot: -0.04 },
      { ch: 'U', x: 14,  y: 99,  rot: 0.03 },
      { ch: 'S', x: 58,  y: 103, rot: -0.03 },
      { ch: 'I', x: 92,  y: 100, rot: 0.02 },
      { ch: 'C', x: 128, y: 102, rot: 0.05 },
    ];
    for (const l of musicLetters) {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.rot);
      g.font = '900 58px "Arial Black", "Impact", sans-serif';
      g.fillStyle = burnFill;
      g.fillText(l.ch, 2, 3);
      g.lineJoin = 'round';
      g.lineWidth = 7.2;
      g.strokeStyle = burnDark;
      g.strokeText(l.ch, 0, 0);
      g.fillStyle = isBump ? 'rgba(130,130,130,0.45)' : 'rgba(202, 174, 136, 0.58)';
      g.fillText(l.ch, 0, 0);
      g.restore();
    }

    // Tiny TM mark
    g.font = '700 14px Arial, sans-serif';
    g.fillStyle = burnDark;
    g.fillText('TM', 164, 114);

    g.restore();
  }

  function buildFrontPanelTextures(withLogo = true) {
    const Wf = 1024, Hf = 768;
    const c = makeCanvas(Wf, Hf);
    const bc = makeCanvas(Wf, Hf);
    if (!c || !bc) return { map: null, bumpMap: null };

    const g = c.getContext('2d');
    const bg = bc.getContext('2d');

    drawBirchBase(g, Wf, Hf, withLogo ? 4107 : 4219, true);

    // Subtle edge ambient darkening where panel meets perimeter cleats
    const edgeGradTop = g.createLinearGradient(0, 0, 0, 38);
    edgeGradTop.addColorStop(0, 'rgba(92, 66, 38, 0.22)');
    edgeGradTop.addColorStop(1, 'rgba(92, 66, 38, 0)');
    g.fillStyle = edgeGradTop;
    g.fillRect(0, 0, Wf, 38);

    const edgeGradBot = g.createLinearGradient(0, Hf - 38, 0, Hf);
    edgeGradBot.addColorStop(0, 'rgba(92, 66, 38, 0)');
    edgeGradBot.addColorStop(1, 'rgba(92, 66, 38, 0.22)');
    g.fillStyle = edgeGradBot;
    g.fillRect(0, Hf - 38, Wf, 38);

    // Bump base (neutral high = 215)
    bg.fillStyle = '#d7d7d7';
    bg.fillRect(0, 0, Wf, Hf);

    if (withLogo) {
      drawAmoebaLogo(g, Wf * 0.5, Hf * 0.51, 1.06, false);
      drawAmoebaLogo(bg, Wf * 0.5, Hf * 0.51, 1.06, true);
    }

    return {
      map: texFrom(c, true),
      bumpMap: texFrom(bc, false),
    };
  }

  // ---------------- 4. Materials ----------------
  const birchFaceHorizTex = buildBirchFaceTexture(4091, true);
  const birchFaceVertTex = buildBirchFaceTexture(4133, false);
  const plyEdgeHorizTex = buildPlyEdgeTexture(true);
  const plyEdgeVertTex = buildPlyEdgeTexture(false);
  const frontPanelTex = buildFrontPanelTextures(true);
  const backPanelTex = buildFrontPanelTextures(false);

  const birchFaceMat = new THREE.MeshStandardMaterial({
    map: birchFaceHorizTex,
    roughness: 0.74,
    metalness: 0.0,
  });
  const birchFaceVertMat = new THREE.MeshStandardMaterial({
    map: birchFaceVertTex,
    roughness: 0.74,
    metalness: 0.0,
  });
  const plyHorizMat = new THREE.MeshStandardMaterial({
    map: plyEdgeHorizTex,
    roughness: 0.80,
    metalness: 0.0,
  });
  const plyVertMat = new THREE.MeshStandardMaterial({
    map: plyEdgeVertTex,
    roughness: 0.80,
    metalness: 0.0,
  });
  const frontLogoMat = new THREE.MeshStandardMaterial({
    map: frontPanelTex.map,
    bumpMap: frontPanelTex.bumpMap,
    bumpScale: 0.0014,
    roughness: 0.75,
    metalness: 0.0,
  });
  const backPanelMat = new THREE.MeshStandardMaterial({
    map: backPanelTex.map,
    roughness: 0.76,
    metalness: 0.0,
  });
  // Darkened laser-cut mortise slot shadow material
  const mortiseShadowMat = new THREE.MeshStandardMaterial({
    color: 0x5a3e22,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Helper: create a birch plywood board with properly oriented face vs multi-ply edge materials
  // BoxGeometry material order: [+X, -X, +Y, -Y, +Z, -Z]
  // boardPlane: 'YZ' (side slat, broad faces on ±X), 'XY' (front/back rail, broad faces on ±Z), 'XZ' (floor slat, broad faces on ±Y)
  function makePlyBoard(w, h, d, boardPlane) {
    let mats;
    if (boardPlane === 'YZ') {
      // Broad faces: +X, -X. Top/Bottom (+Y,-Y): horizontal ply along Z (needs vert/horiz check: UV U=X, V=Z on ±Y -> stripes along Z = vertical in UV!)
      // Front/Back (+Z,-Z): cut ends showing vertical ply stripes along Y (UV U=X, V=Y -> stripes along Y = vertical in UV!)
      mats = [birchFaceMat, birchFaceMat, plyVertMat, plyVertMat, plyVertMat, plyVertMat];
    } else if (boardPlane === 'XY') {
      // Broad faces: +Z, -Z. Top/Bottom (+Y,-Y): UV U=X, V=Z -> ply layers run along X -> horizontal stripes in UV!
      // Left/Right (+X,-X): UV U=Z, V=Y -> ply layers run along Y -> vertical stripes in UV!
      mats = [plyVertMat, plyVertMat, plyHorizMat, plyHorizMat, birchFaceMat, birchFaceMat];
    } else {
      // 'XZ': Broad faces: +Y, -Y. Cut edges on ±X and ±Z: horizontal ply stripes in UV!
      mats = [plyHorizMat, plyHorizMat, birchFaceMat, birchFaceMat, plyHorizMat, plyHorizMat];
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ---------------- 5. Assemble the Wooden Crate ----------------
  const crateMeshGroup = new THREE.Group();
  crateMeshGroup.name = 'amoeba_crate_wood';
  group.add(crateMeshGroup);

  // 5a. Bottom Runner Feet Rails (2 rails along Z, resting cleanly at y = 0 .. FOOT_H)
  const runnerW = 0.024;
  const runnerD = D - 0.016;
  for (const side of [-1, 1]) {
    const runner = makePlyBoard(runnerW, FOOT_H, runnerD, 'XZ');
    runner.position.set(side * (W / 2 - T - runnerW / 2 - 0.012), FOOT_H / 2, 0);
    crateMeshGroup.add(runner);
  }
  // Small center bottom support cleat visible under front/back rail
  const centerFoot = makePlyBoard(0.044, FOOT_H * 0.72, D - 0.036, 'XZ');
  centerFoot.position.set(0, FOOT_H * 0.36, 0);
  crateMeshGroup.add(centerFoot);

  // 5b. Bottom Slatted Birch Floor (5 slats spanning X inside the crate, y = FOOT_H .. FLOOR_TOP_Y)
  const floorSlatCount = 5;
  const floorSlatD = 0.056;
  const floorSpanZ = INNER_D - 0.012;
  for (let i = 0; i < floorSlatCount; i++) {
    const t = i / (floorSlatCount - 1);
    const z = -floorSpanZ / 2 + floorSlatD / 2 + t * (floorSpanZ - floorSlatD);
    const fSlat = makePlyBoard(INNER_W, FLOOR_T, floorSlatD, 'XZ');
    fSlat.position.set(0, FOOT_H + FLOOR_T / 2, z);
    crateMeshGroup.add(fSlat);
  }

  // 5c. Front & Back Solid Birch Panels (with laser-engraved AMOEBA MUSIC logo on front +Z)
  const panelH = H - FOOT_H - 0.002; // 0.269m
  const panelY = FOOT_H + panelH / 2;
  const panelT = T;

  // Front panel (+Z): recessed 2mm inside outer corner plane so perimeter lip & finger joints read crisply
  const frontMats = [plyVertMat, plyVertMat, plyHorizMat, plyHorizMat, frontLogoMat, birchFaceMat];
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(INNER_W, panelH, panelT), frontMats);
  frontPanel.position.set(0, panelY, D / 2 - panelT / 2 - 0.002);
  frontPanel.castShadow = true;
  frontPanel.receiveShadow = true;
  crateMeshGroup.add(frontPanel);

  // Back panel (-Z)
  const backMats = [plyVertMat, plyVertMat, plyHorizMat, plyHorizMat, birchFaceMat, backPanelMat];
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(INNER_W, panelH, panelT), backMats);
  backPanel.position.set(0, panelY, -(D / 2 - panelT / 2 - 0.002));
  backPanel.castShadow = true;
  backPanel.receiveShadow = true;
  crateMeshGroup.add(backPanel);

  // Subtle top & bottom horizontal dado lip rails on front and back (matches the framed top/bottom rim in Photo 2)
  const rimH = 0.014;
  const rimT = 0.011;
  for (const zSign of [-1, 1]) {
    // Top rim rail flush with top H
    const topRim = makePlyBoard(INNER_W, rimH, rimT, 'XY');
    topRim.position.set(0, H - rimH / 2, zSign * (D / 2 - rimT / 2));
    crateMeshGroup.add(topRim);

    // Bottom rim rail flush with FOOT_H
    const botRim = makePlyBoard(INNER_W, rimH, rimT, 'XY');
    botRim.position.set(0, FOOT_H + rimH / 2, zSign * (D / 2 - rimT / 2));
    crateMeshGroup.add(botRim);

    // Left & right vertical framing strips on front/back faces
    for (const xSign of [-1, 1]) {
      const vStrip = makePlyBoard(0.012, panelH - 2 * rimH, 0.004, 'XY');
      vStrip.position.set(
        xSign * (INNER_W / 2 - 0.006),
        panelY,
        zSign * (D / 2 - 0.002)
      );
      crateMeshGroup.add(vStrip);
    }
  }

  // 5d. Three Horizontal Side Slats on BOTH Left (-X) and Right (+X) Sides
  // Full outer depth D so their multi-ply cut ends show cleanly at the front & back corners
  for (const xSign of [-1, 1]) {
    for (let s = 0; s < 3; s++) {
      const slat = makePlyBoard(T, SLAT_H, D, 'YZ');
      slat.position.set(xSign * (W / 2 - T / 2), SLAT_Y[s], 0);
      crateMeshGroup.add(slat);
    }
  }

  // 5e. Interlocking Corner Finger-Joint / Mortise-and-Tenon Tabs at All 4 Vertical Corners!
  // In the 2 open gaps between the 3 side slats, the front & back panels' tenon tabs project
  // cleanly outward through the corner slots to flush with the outer side plane (±W/2),
  // complete with vertical inner corner cleats and crisp mortise shadow collars.
  const gapCentersY = [
    (SLAT_Y[0] + SLAT_H / 2 + SLAT_Y[1] - SLAT_H / 2) / 2, // gap 1 center ~0.0955m
    (SLAT_Y[1] + SLAT_H / 2 + SLAT_Y[2] - SLAT_H / 2) / 2, // gap 2 center ~0.2030m
  ];
  const tabH = 0.031;
  const tabD = 0.0125;

  for (const xSign of [-1, 1]) {
    for (const zSign of [-1, 1]) {
      // Inner vertical corner reinforcement cleat behind the interlocking joint
      const cornerPost = makePlyBoard(0.012, panelH - 0.010, 0.012, 'YZ');
      cornerPost.position.set(
        xSign * (W / 2 - T - 0.006),
        panelY,
        zSign * (D / 2 - T - 0.006)
      );
      crateMeshGroup.add(cornerPost);

      // Two protruding rectangular finger-joint tenon tabs per vertical corner (in Gap 1 & Gap 2)
      for (const gy of gapCentersY) {
        // Clean Baltic birch plywood tenon tab extending flush to outer side plane (±W/2)
        const tab = makePlyBoard(T, tabH, tabD, 'XY');
        tab.position.set(
          xSign * (W / 2 - T / 2),
          gy,
          zSign * (D / 2 - tabD / 2 - 0.0008)
        );
        crateMeshGroup.add(tab);

        // Hairline laser-cut seam bevel at top & bottom of tenon
        for (const sgn of [-1, 1]) {
          const groove = new THREE.Mesh(
            new THREE.BoxGeometry(T + 0.0004, 0.0008, tabD + 0.0004),
            mortiseShadowMat
          );
          groove.position.set(
            xSign * (W / 2 - T / 2),
            gy + sgn * (tabH / 2 + 0.0004),
            zSign * (D / 2 - tabD / 2 - 0.0008)
          );
          crateMeshGroup.add(groove);
        }
      }

      // Small corner finger-joint notch accents on the front/back end of the middle & top slats
      for (let s = 0; s < 3; s++) {
        const seam = new THREE.Mesh(
          new THREE.BoxGeometry(0.0014, SLAT_H + 0.0006, 0.0014),
          mortiseShadowMat
        );
        seam.position.set(
          xSign * (W / 2 - T),
          SLAT_Y[s],
          zSign * (D / 2 - 0.0005)
        );
        crateMeshGroup.add(seam);
      }
    }
  }

  // 5f. Tiny Round White Numbered Assembly Stickers on Top Rim Edges (just like Photo 1 & 2!)
  function makeStickerTex(label) {
    const c = makeCanvas(128, 128);
    if (!c) return null;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#f5f4f0';
    g.beginPath();
    g.arc(64, 64, 58, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#d4d0c8';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#333333';
    g.font = '700 62px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 64, 67);
    return texFrom(c, true);
  }
  const stickerGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.0006, 20);
  const stickerPlacements = [
    { x: -0.042, z: D / 2 - rimT / 2, label: '2' },      // Front top rail left-of-center (Photo 2!)
    { x: W / 2 - T / 2, z: -0.025, label: '1' },         // Right side top slat rim (Photo 1 & 2!)
    { x: -(W / 2 - T / 2), z: 0.030, label: '3' },       // Left side top slat rim
  ];
  for (const sp of stickerPlacements) {
    const sMat = new THREE.MeshStandardMaterial({
      map: makeStickerTex(sp.label),
      roughness: 0.55,
      metalness: 0.0,
    });
    const st = new THREE.Mesh(stickerGeo, [
      new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.6 }),
      sMat,
      sMat,
    ]);
    st.position.set(sp.x, H + 0.00035, sp.z);
    crateMeshGroup.add(st);
  }

  // ---------------- 6. Hero Front Vinyl Cover: Nortec Collective - Greatest Hits ----------------
  function buildNortecCoverTexture() {
    const S = 1024;
    const c = makeCanvas(S, S);
    if (!c) return null;
    const g = c.getContext('2d');

    // Crisp white LP jacket border margin
    g.fillStyle = '#f4f4f0';
    g.fillRect(0, 0, S, S);

    // Bright chartreuse-lime yellow artwork square
    const pad = 34;
    const artW = S - pad * 2;
    const artH = S - pad * 2;
    const bgGrad = g.createLinearGradient(pad, pad, S - pad, S - pad);
    bgGrad.addColorStop(0.0, '#d9e536');
    bgGrad.addColorStop(0.55, '#d1dc2c');
    bgGrad.addColorStop(1.0, '#c8d326');
    g.fillStyle = bgGrad;
    g.fillRect(pad, pad, artW, artH);

    // Clip to artwork square for the vintage blue speaker pickup truck
    g.save();
    g.beginPath();
    g.rect(pad, pad, artW, artH);
    g.clip();

    g.save();
    g.translate(0, -118);
    // --- Bullhorn / PA Megaphone on black mast rising from behind cab ---
    const poleX = 485;
    const poleTopY = 398;
    const poleBotY = 635;
    g.strokeStyle = '#181b20';
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(poleX, poleBotY);
    g.lineTo(poleX + 12, poleTopY);
    g.stroke();

    // Crossbar mount
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(poleX - 8, poleTopY + 26);
    g.lineTo(poleX + 32, poleTopY + 26);
    g.stroke();

    // Green double-sided megaphone bells (left & right horns)
    g.save();
    g.translate(poleX + 14, poleTopY + 12);
    g.rotate(-0.12);
    // Left horn bell
    g.fillStyle = '#9ec73b';
    g.strokeStyle = '#2b3d12';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-6, -12);
    g.lineTo(-76, -42);
    g.quadraticCurveTo(-92, 0, -74, 42);
    g.lineTo(-6, 14);
    g.closePath();
    g.fill();
    g.stroke();
    // Dark inner bell opening (left)
    g.fillStyle = '#2e4014';
    g.beginPath();
    g.ellipse(-74, 0, 12, 39, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#89b32e';
    g.beginPath();
    g.ellipse(-70, 0, 6, 16, 0, 0, Math.PI * 2);
    g.fill();

    // Right horn bell
    g.fillStyle = '#a9d342';
    g.beginPath();
    g.moveTo(6, -12);
    g.lineTo(68, -36);
    g.quadraticCurveTo(80, 0, 66, 36);
    g.lineTo(6, 14);
    g.closePath();
    g.fill();
    g.stroke();
    // Center driver cylinder
    g.fillStyle = '#7ea62a';
    g.fillRect(-14, -15, 28, 30);
    g.strokeRect(-14, -15, 28, 30);
    g.restore();

    // --- Blue Vintage Pickup Truck (facing left, lower half of cover) ---
    // Truck shadow under chassis
    g.fillStyle = 'rgba(20, 28, 12, 0.35)';
    g.beginPath();
    g.ellipse(490, 935, 395, 36, 0, 0, Math.PI * 2);
    g.fill();

    // Cab roof & pillars (royal/cerulean blue)
    const blueGrad = g.createLinearGradient(120, 560, 480, 890);
    blueGrad.addColorStop(0.0, '#2a85d4');
    blueGrad.addColorStop(0.45, '#1969b8');
    blueGrad.addColorStop(1.0, '#0e4785');

    // Hood + front fender + cab body
    g.fillStyle = blueGrad;
    g.beginPath();
    g.moveTo(108, 725);                  // front hood tip
    g.quadraticCurveTo(112, 680, 152, 672); // hood top front
    g.lineTo(278, 654);                  // base of windshield
    g.lineTo(324, 578);                  // front A-pillar top
    g.quadraticCurveTo(395, 564, 482, 572); // cab roof
    g.lineTo(492, 664);                  // rear cab pillar
    g.lineTo(492, 875);                  // cab back bottom
    g.lineTo(104, 875);                  // front bottom
    g.closePath();
    g.fill();

    // Bright sky-blue hood highlight
    g.fillStyle = 'rgba(130, 200, 255, 0.34)';
    g.beginPath();
    g.moveTo(132, 686);
    g.lineTo(286, 662);
    g.lineTo(298, 688);
    g.lineTo(126, 712);
    g.closePath();
    g.fill();

    // Front grille & bumper (dark charcoal + chrome trim)
    g.fillStyle = '#18222e';
    g.fillRect(92, 742, 48, 92);
    g.fillStyle = '#b9c8d6';
    g.fillRect(88, 826, 66, 22);
    // Headlight
    g.fillStyle = '#dde9f2';
    g.beginPath();
    g.ellipse(134, 756, 13, 18, 0, 0, Math.PI * 2);
    g.fill();

    // Windshield & side door window (dark tinted glass with subtle sky reflection)
    g.fillStyle = '#111d29';
    // Front windshield
    g.beginPath();
    g.moveTo(286, 655);
    g.lineTo(328, 590);
    g.lineTo(364, 590);
    g.lineTo(344, 658);
    g.closePath();
    g.fill();
    // Side window
    g.beginPath();
    g.moveTo(362, 658);
    g.lineTo(378, 590);
    g.lineTo(466, 592);
    g.lineTo(470, 660);
    g.closePath();
    g.fill();
    // Subtle cyan reflection streak on glass
    g.fillStyle = 'rgba(120, 195, 240, 0.22)';
    g.beginPath();
    g.moveTo(384, 596);
    g.lineTo(420, 596);
    g.lineTo(398, 654);
    g.lineTo(372, 654);
    g.closePath();
    g.fill();

    // Door seam, body crease & silver door handle
    g.strokeStyle = '#092e58';
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(348, 662);
    g.lineTo(348, 862);
    g.moveTo(474, 662);
    g.lineTo(474, 862);
    g.stroke();
    g.fillStyle = '#c8d6e2';
    g.fillRect(434, 706, 26, 8);
    // Side mirror
    g.fillStyle = '#182430';
    g.fillRect(348, 624, 16, 24);

    // Lower blue bed skirt under the speaker wall
    g.fillStyle = '#14589e';
    g.fillRect(486, 818, 396, 62);
    g.strokeStyle = '#0b386b';
    g.lineWidth = 3;
    g.strokeRect(486, 818, 396, 62);

    // --- Massive Black Speaker Stack in the Truck Bed (4 rows x 5 cols) ---
    const spX0 = 492;
    const spY0 = 580;
    const cols = 5, rows = 4;
    const cellW = 78, cellH = 62;

    // Dark enclosure backing
    g.fillStyle = '#14171c';
    g.fillRect(spX0 - 6, spY0 - 6, cols * cellW + 12, rows * cellH + 12);

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const bx = spX0 + col * cellW;
        const by = spY0 + r * cellH;
        // Individual speaker cabinet
        g.fillStyle = '#1f2329';
        g.fillRect(bx + 2, by + 2, cellW - 4, cellH - 4);
        g.strokeStyle = '#333942';
        g.lineWidth = 2;
        g.strokeRect(bx + 3, by + 3, cellW - 6, cellH - 6);

        // Speaker cone
        const scx = bx + cellW / 2;
        const scy = by + cellH / 2;
        const rad = 23;
        g.fillStyle = '#0e1014';
        g.beginPath();
        g.arc(scx, scy, rad + 3, 0, Math.PI * 2);
        g.fill();

        const coneGrad = g.createRadialGradient(scx - 4, scy - 4, 3, scx, scy, rad);
        coneGrad.addColorStop(0.0, '#444b54');
        coneGrad.addColorStop(0.55, '#252930');
        coneGrad.addColorStop(0.88, '#15181d');
        coneGrad.addColorStop(1.0, '#3e444d');
        g.fillStyle = coneGrad;
        g.beginPath();
        g.arc(scx, scy, rad, 0, Math.PI * 2);
        g.fill();

        // Center dust cap
        g.fillStyle = '#12151a';
        g.beginPath();
        g.arc(scx, scy, 8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(200, 215, 230, 0.25)';
        g.beginPath();
        g.arc(scx - 2.5, scy - 2.5, 2.8, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Wheels (front & rear tires)
    for (const wx of [235, 735]) {
      g.fillStyle = '#13161a';
      g.beginPath();
      g.arc(wx, 882, 68, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2d333b';
      g.beginPath();
      g.arc(wx, 882, 40, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#9aa8b8';
      g.beginPath();
      g.arc(wx, 882, 22, 0, Math.PI * 2);
      g.fill();
    }

    g.restore(); // end truck Y shift
    g.restore(); // end artwork clip

    // --- Black Circular Hype Sticker (upper right) ---
    g.save();
    const hx = 748, hy = 278, hr = 144;
    g.translate(hx, hy);
    g.rotate(0.035);
    g.fillStyle = '#181a1c';
    g.beginPath();
    g.arc(0, 0, hr, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = '#f2f3f0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 24px "Helvetica Neue", Arial, sans-serif';
    g.fillText('Nortec Collective:', 0, -86);
    g.font = '700 25px "Helvetica Neue", Arial, sans-serif';
    g.fillText('Bostich + Fussible', 0, -56);
    g.font = '800 21px "Helvetica Neue", Arial, sans-serif';
    g.fillText('GREATEST HITS', 0, -25);

    g.fillStyle = '#d6dbcf';
    g.font = '500 18px "Helvetica Neue", Arial, sans-serif';
    g.fillText('limited edition', 0, 12);
    g.fillStyle = '#b9e05a';
    g.font = '700 20px "Helvetica Neue", Arial, sans-serif';
    g.fillText('GREEN VINYL', 0, 35);

    g.fillStyle = '#cfd4cc';
    g.font = '400 14.5px "Helvetica Neue", Arial, sans-serif';
    g.fillText('Celebrating 20 Years of', 0, 66);
    g.fillText('Nacional Records & 25 Years of', 0, 84);
    g.fillText("Tijuana's electronic trailblazers", 0, 102);

    // Stylized "20" emblem at bottom of sticker
    g.fillStyle = '#ffffff';
    g.font = '900 22px "Arial Black", sans-serif';
    g.fillText('20', 0, 128);
    g.restore();

    // --- White Rectangular Amoeba Price Tag Sticker (top-right corner) ---
    g.save();
    g.translate(888, 92);
    g.rotate(0.03);
    g.fillStyle = '#f7f6f2';
    g.fillRect(-56, -42, 112, 84);
    g.strokeStyle = '#cfccc4';
    g.lineWidth = 2;
    g.strokeRect(-56, -42, 112, 84);

    // Top stock number
    g.fillStyle = '#333333';
    g.font = '600 15px "Courier New", monospace';
    g.textAlign = 'center';
    g.fillText('0775290', 0, -22);

    // Black AMOEBA bar
    g.fillStyle = '#181818';
    g.fillRect(-48, -11, 96, 22);
    g.fillStyle = '#ffffff';
    g.font = '800 14px Arial, sans-serif';
    g.fillText('AMOEBA', 0, 5);

    // Price "$26.99"
    g.fillStyle = '#1d1d1d';
    g.font = '800 24px "Helvetica Neue", Arial, sans-serif';
    g.fillText('$26.99', 0, 31);
    g.restore();

    // Subtle glossy poly-sleeve diagonal sheen across cover
    const sheen = g.createLinearGradient(0, 0, S, S);
    sheen.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.42, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(0.48, 'rgba(255,255,255,0.10)');
    sheen.addColorStop(0.53, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, S, S);

    return texFrom(c, true);
  }

  // Secondary cover texture for the taller white/graphic back sleeve visible in Photo 1
  function buildBackGraphicSleeveTex() {
    const c = makeCanvas(512, 512);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = '#edece8';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#2d3540';
    for (let i = 0; i < 14; i++) {
      g.fillRect(42 + i * 31, 48, 18, 28);
    }
    g.fillStyle = '#8b939e';
    g.fillRect(42, 92, 428, 8);
    return texFrom(c, true);
  }

  // ---------------- 7. Build Vinyl Record Stack (30 12" LP Sleeves) ----------------
  const recordsGroup = new THREE.Group();
  recordsGroup.name = 'vinyl_record_stack';
  group.add(recordsGroup);

  const records = [];
  const LP_W = 0.315;
  const LP_H = 0.315;
  const rnd = mulberry(20261217);

  const nortecTex = buildNortecCoverTexture();
  const nortecFrontMat = new THREE.MeshStandardMaterial({
    map: nortecTex,
    roughness: 0.24,
    metalness: 0.04,
  });
  const nortecEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xe6e5dc,
    roughness: 0.55,
  });

  const backGraphicTex = buildBackGraphicSleeveTex();
  const backGraphicMat = new THREE.MeshStandardMaterial({
    map: backGraphicTex,
    roughness: 0.45,
  });

  // Poly outer-sleeve translucent glossy rim material
  const polySleeveMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.02,
    transparent: true,
    opacity: 0.22,
    transmission: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Realistic varied LP jacket color palette (spines/edges & covers)
  const palette = [
    0x1e2024, // matte black
    0xb52b27, // deep red
    0x272a30, // charcoal
    0xe6e2d8, // warm off-white
    0x1b3a5c, // navy blue
    0xc49a52, // warm ochre/kraft
    0x23211f, // espresso black
    0x8c2f39, // burgundy
    0xd4cfc4, // cream
    0x2f4f42, // forest green
    0x3a3248, // deep plum
    0xd9a13b, // vintage gold
    0x181a1e, // jet black
    0x5c6770, // slate grey
  ];

  // Record placement: front hero record sits ~0.075m back from inner front wall (matching open front gap in photos),
  // and stack fills rearward toward the back panel (-INNER_D/2 + 0.015), leaning backward ~9..13 degrees.
  const RECORD_COUNT = 30;
  let curZ = INNER_D / 2 - 0.062; // starts ~6.2cm behind inner front wall

  for (let i = 0; i < RECORD_COUNT; i++) {
    const isHero = i === 0;
    const isBackGraphic = i === RECORD_COUNT - 2;
    const thick = isHero ? 0.0052 : (0.0034 + rnd() * 0.0024);
    const leanRad = isHero
      ? -0.175 // ~10 deg backward lean
      : -(0.145 + (i / RECORD_COUNT) * 0.055 + (rnd() - 0.5) * 0.018);

    const recGroup = new THREE.Group();
    recGroup.name = isHero ? 'record_00_nortec_greatest_hits' : `record_${String(i).padStart(2, '0')}`;

    const wJitter = isHero ? 0 : (rnd() - 0.5) * 0.004;
    const hJitter = isHero ? 0 : (isBackGraphic ? 0.008 : (rnd() - 0.5) * 0.005);
    const xOffset = isHero ? 0 : (rnd() - 0.5) * 0.008;

    const rw = LP_W + wJitter;
    const rh = LP_H + hJitter;

    let mats;
    if (isHero) {
      mats = [nortecEdgeMat, nortecEdgeMat, nortecEdgeMat, nortecEdgeMat, nortecFrontMat, nortecEdgeMat];
    } else if (isBackGraphic) {
      mats = [nortecEdgeMat, nortecEdgeMat, nortecEdgeMat, nortecEdgeMat, backGraphicMat, backGraphicMat];
    } else {
      const col = palette[(i * 5 + Math.floor(rnd() * palette.length)) % palette.length];
      const faceMat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.42 + rnd() * 0.25,
        metalness: 0.02,
      });
      // Slight pale cardboard edge wear on top/side spines
      const spineColor = new THREE.Color(col).lerp(new THREE.Color(0xd8d3c8), 0.18);
      const spineMat = new THREE.MeshStandardMaterial({
        color: spineColor,
        roughness: 0.62,
      });
      mats = [spineMat, spineMat, spineMat, spineMat, faceMat, faceMat];
    }

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, thick), mats);
    // Pivot around bottom edge so resting on FLOOR_TOP_Y is exact
    sleeve.position.set(0, rh / 2, 0);
    sleeve.castShadow = true;
    sleeve.receiveShadow = true;
    recGroup.add(sleeve);

    // Clear glossy poly outer sleeve on hero + ~60% of records (visible as crisp taller plastic top flap!)
    const hasPoly = isHero || i >= RECORD_COUNT - 8 || rnd() > 0.45;
    if (hasPoly) {
      const polyExtraH = isHero ? 0.003 : (0.005 + rnd() * 0.008);
      const poly = new THREE.Mesh(
        new THREE.BoxGeometry(rw + 0.004, rh + polyExtraH, thick + 0.0014),
        polySleeveMat
      );
      poly.position.set(0, (rh + polyExtraH) / 2, 0);
      recGroup.add(poly);
    }

    // Position bottom of record cleanly on FLOOR_TOP_Y, respecting crate back wall bound
    const maxTopBackZ = curZ - Math.sin(-leanRad) * rh;
    if (maxTopBackZ < -INNER_D / 2 + 0.006) {
      // Gently stand rear-most records slightly more upright so they never clip through back panel
      const maxSin = Math.max(0.03, (curZ - (-INNER_D / 2 + 0.008)) / rh);
      recGroup.rotation.x = -Math.min(-leanRad, Math.asin(Math.min(0.95, maxSin)));
    } else {
      recGroup.rotation.x = leanRad;
    }

    recGroup.position.set(xOffset, FLOOR_TOP_Y + 0.0005, curZ);
    recGroup.userData = {
      index: i,
      title: isHero ? 'Nortec Collective: Bostich + Fussible - Greatest Hits' : `LP Record #${i + 1}`,
      restPosition: recGroup.position.clone(),
      restRotationX: recGroup.rotation.x,
    };

    recordsGroup.add(recGroup);
    records.push(recGroup);

    // Advance rearward along Z
    curZ -= thick + (isHero ? 0.0045 : (0.0022 + rnd() * 0.0022));
    if (curZ < -INNER_D / 2 + 0.014) break;
  }

  // Dynamic Discogs / shelf vinyl cover binding and smooth crate-digging animation
  const texLoader = typeof window !== 'undefined' ? new THREE.TextureLoader() : null;
  const coverTexCache = new Map();
  const originalFrontMats = records.map((rec) => {
    const mesh = rec.children[0];
    return Array.isArray(mesh?.material) ? mesh.material[4] : null;
  });
  let currentActiveSlot = -1;
  let currentWindowStart = 0;

  // Keep crate cover textures inside the mobile WebGL budget (512px on phones and tablets).
  const coverMaxDim = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) <= 820)
    ? 512
    : 1024;

  function shrinkCover(tex) {
    const img = tex.image;
    if (!img || typeof img.width !== 'number' || typeof document === 'undefined') return;
    const w = img.width;
    const h = img.height;
    if (w <= coverMaxDim && h <= coverMaxDim) return;
    const scale = coverMaxDim / Math.max(w, h);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    tex.image = canvas;
    tex.needsUpdate = true;
  }

  function loadCoverTex(url) {
    if (!texLoader || !url) return null;
    if (coverTexCache.has(url)) return coverTexCache.get(url);
    const tex = texLoader.load(url, (loaded) => shrinkCover(loaded));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    coverTexCache.set(url, tex);
    return tex;
  }

  function setVinyls(vinyls, activeIndex) {
    const list = Array.isArray(vinyls) ? vinyls : [];
    const slotCount = records.length;
    if (list.length === 0) {
      currentActiveSlot = -1;
      for (let i = 0; i < slotCount; i++) {
        const rec = records[i];
        rec.visible = true;
        rec.userData.vinylId = null;
        rec.userData.vinylIndex = -1;
        const mesh = rec.children[0];
        if (Array.isArray(mesh?.material) && originalFrontMats[i]) {
          mesh.material[4] = originalFrontMats[i];
        }
      }
      return;
    }

    const clampedActive = Math.max(0, Math.min(list.length - 1, activeIndex));
    const windowStart = list.length > slotCount
      ? Math.max(0, Math.min(list.length - slotCount, clampedActive - Math.floor(slotCount / 3)))
      : 0;
    currentActiveSlot = clampedActive - windowStart;
    currentWindowStart = windowStart;

    for (let i = 0; i < slotCount; i++) {
      const rec = records[i];
      const globalIdx = windowStart + i;
      const item = list[globalIdx];
      const mesh = rec.children[0];
      if (!item) {
        // Keep a few subtle backing sleeves behind small collections so the crate still feels full
        const keepFiller = i < Math.min(slotCount, Math.max(list.length + 8, 16));
        rec.visible = keepFiller;
        rec.userData.vinylId = null;
        rec.userData.vinylIndex = -1;
        if (Array.isArray(mesh?.material) && originalFrontMats[i]) {
          mesh.material[4] = originalFrontMats[i];
        }
        continue;
      }

      rec.visible = true;
      rec.userData.vinylId = item.id;
      rec.userData.vinylIndex = globalIdx;
      rec.userData.title = item.creator ? `${item.creator} - ${item.title}` : item.title;
      if (Array.isArray(mesh?.material)) {
        const coverUrl = item.coverFront || null;
        const tex = coverUrl ? loadCoverTex(coverUrl) : null;
        if (tex) {
          let coverMat = rec.userData._coverMat;
          if (!coverMat) {
            coverMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              roughness: 0.34,
              metalness: 0.02,
            });
            rec.userData._coverMat = coverMat;
          }
          if (coverMat.map !== tex) {
            coverMat.map = tex;
            coverMat.needsUpdate = true;
          }
          mesh.material[4] = coverMat;
        } else if (originalFrontMats[i]) {
          mesh.material[4] = originalFrontMats[i];
        }
      }
    }
  }

  // cursorSlot is the fractional position of the active record in slot space, so the
  // lift follows a scroll or swipe continuously instead of jumping sleeve to sleeve.
  function animateCrate(dt, browsing, cursorSlot) {
    const k = 1 - Math.exp(-11 * Math.min(dt || 0.016, 0.05));
    const cursor = typeof cursorSlot === 'number' && Number.isFinite(cursorSlot)
      ? cursorSlot - currentWindowStart
      : currentActiveSlot;
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const restPos = rec.userData.restPosition;
      const restRotX = rec.userData.restRotationX;
      if (!restPos) continue;

      let targetY = restPos.y;
      let targetZ = restPos.z;
      let targetRotX = restRotX;

      if (browsing && currentActiveSlot >= 0) {
        const rel = i - cursor;
        const dist = Math.abs(rel);
        // The record under the cursor rises out of the crate and squares up to the camera.
        const lift = Math.max(0, 1 - dist / 0.9);
        const eased = lift * lift * (3 - 2 * lift);
        targetY = restPos.y + eased * 0.19;
        if (eased > 0) targetRotX = restRotX + (-0.01 - restRotX) * eased;
        // Sleeves in front of the active record tip forward toward the viewer, fanning open.
        if (rel < 0) {
          const fan = Math.min(1, -rel / 1.15);
          const fanEase = fan * fan * (3 - 2 * fan);
          targetRotX = targetRotX + (0.34 - targetRotX) * fanEase;
          targetZ = restPos.z + 0.03 * fanEase;
          targetZ = Math.min(INNER_D / 2 - 0.012, targetZ);
        } else if (rel > 0 && dist < 2.2) {
          // Sleeves just behind lean back a touch so the popped record stands clear.
          const back = Math.max(0, 1 - (dist - 0.9) / 1.3) * (dist >= 0.9 ? 1 : 0);
          targetRotX = restRotX - 0.05 * back;
        }
        if (eased > 0) targetZ = Math.min(INNER_D / 2 - 0.016, restPos.z + 0.016 * eased + (rel < 0 ? 0 : 0));
      }

      rec.position.y += (targetY - rec.position.y) * k;
      rec.position.z += (targetZ - rec.position.z) * k;
      rec.rotation.x += (targetRotX - rec.rotation.x) * k;
    }
  }

  // Expose interactive crate metadata for website vinyl crate-digging
  group.userData = {
    crateMeshGroup,
    records,
    frontRecord: records[0] || null,
    setVinyls,
    animateCrate,
    interiorBounds: {
      minX: -INNER_W / 2,
      maxX: INNER_W / 2,
      minY: FLOOR_TOP_Y,
      maxY: H,
      minZ: -INNER_D / 2,
      maxZ: INNER_D / 2,
    },
  };

  function animate(_t, _isPlaying) {
    // Static grounded crate by default; interactive flipping is driven via animateCrate
  }

  return { group, animate, setVinyls, animateCrate, meta: DEVICE_META };
}

export default createDeviceModel;
