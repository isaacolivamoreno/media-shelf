// Klipsch ProMedia Heritage 2.1 - procedural Three.js model.
// Pure browser ES module, zero imports. Three.js is passed in by the caller.
// Units: 1 unit = 620 mm / 1.9 = ~326 mm, so the full 2.1 arrangement is ~1.9 units wide.
// Axes: +Z front, +Y up, centered on the footprint at (0, 0, 0).

export const DEVICE_META = { id: 'klipsch-promedia-heritage-21', title: 'Klipsch ProMedia Heritage 2.1', brand: 'Klipsch', category: 'audio_gear', setupGroup: 'DJ Setup', year: 2022, subFormat: '2.1 Powered Heritage Speaker System', notes: 'Mid-century Klipsch Heritage 2.1 system in Black Ash finish, with Tractrix horn satellites and 8-inch subwoofer.', dimensionsMm: { w: 620, d: 381, h: 305 }, accentColor: '#c87d32' };

const U = 1.9 / 620; // scene units per millimetre
const mm = (v) => v * U;

// ---------------------------------------------------------------- utils
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------------------------------------------------------------- textures
// Warm walnut veneer, vertical grain (grain runs along canvas Y).
function walnutTexture(THREE, seed = 7, base = [36, 38, 42], ash = true) {
  const W = 512, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  ctx.fillStyle = 'rgb(' + base.join(',') + ')';
  ctx.fillRect(0, 0, W, H);

  // broad tonal bands (cathedral figure) drawn as soft vertical gradients
  for (let i = 0; i < 9; i++) {
    const x = r() * W;
    const w = 30 + r() * 90;
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    const light = r() > 0.5;
    const col = ash ? (light ? 'rgba(104,108,116,' : 'rgba(12,13,15,') : (light ? 'rgba(196,140,86,' : 'rgba(84,48,24,');
    g.addColorStop(0, col + '0)');
    g.addColorStop(0.5, col + (0.18 + r() * 0.2).toFixed(2) + ')');
    g.addColorStop(1, col + '0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // fine grain lines with gentle waviness
  for (let i = 0; i < 260; i++) {
    const x0 = r() * W;
    const dark = r() > 0.25;
    const a = 0.08 + r() * 0.28;
    ctx.strokeStyle = ash ? (dark ? 'rgba(8,9,10,' + Math.min(0.6, a * 1.6).toFixed(3) + ')' : 'rgba(118,122,130,' + (a * 0.9).toFixed(3) + ')') : (dark ? 'rgba(62,33,15,' + a.toFixed(3) + ')' : 'rgba(214,160,104,' + (a * 0.7).toFixed(3) + ')');
    ctx.lineWidth = 0.4 + r() * 1.8;
    const amp = 2 + r() * 9;
    const freq = 0.004 + r() * 0.01;
    const ph = r() * Math.PI * 2;
    const drift = (r() - 0.5) * 14;
    ctx.beginPath();
    for (let y = -10; y <= H + 10; y += 8) {
      const x = x0 + Math.sin(y * freq + ph) * amp + Math.sin(y * freq * 2.7 + ph * 1.3) * amp * 0.35 + (drift * y) / H;
      if (y === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // a few pore flecks
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = (ash ? 'rgba(6,6,8,' : 'rgba(50,26,12,') + (0.05 + r() * 0.12).toFixed(3) + ')';
    ctx.fillRect(r() * W, r() * H, 0.8 + r() * 1.2, 2 + r() * 6);
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Klipsch Heritage woven salt-and-pepper grille cloth.
// Horizontal silver-grey / warm cream cord pairs, crossed by warm tan vertical binder
// threads, over a dark charcoal/black ground that shows through the gaps.
// One texture tile = GRILLE_TILE_MM square. Returns { map, bump, rough }.
const GRILLE_TILE_MM = 64;
const GRILLE_PITCH_MM = 3.55; // one horizontal cord row
function grilleTextures(THREE, seed = 3) {
  const S = 1024;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const bc = makeCanvas(S, S);
  const bctx = bc.getContext('2d');
  const r = rng(seed);
  const rows = Math.round(GRILLE_TILE_MM / GRILLE_PITCH_MM);
  const P = S / rows;          // row pitch (vertical)
  const cols = rows;
  const Q = S / cols;          // column pitch (horizontal)

  ctx.fillStyle = '#151618';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, S, S);

  const wrap = (fn) => {
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      ctx.save(); bctx.save();
      ctx.translate(dx, dy); bctx.translate(dx, dy);
      fn();
      ctx.restore(); bctx.restore();
    }
  };

  // faint dark vertical ribs in the ground between binder threads
  wrap(() => {
    for (let j = -1; j <= cols; j++) {
      ctx.fillStyle = 'rgba(60,61,66,0.35)';
      ctx.fillRect(j * Q + Q * 0.62, -2, Q * 0.12, S + 4);
    }
  });

  const greys = ['#c9c8c2', '#d3d1ca', '#bfbeb8', '#d8d6cf', '#c4c2ba'];
  // horizontal cord pairs (silver-grey with a warm tint)
  wrap(() => {
    for (let i = -1; i <= rows; i++) {
      const yC = i * P + P * 0.5;
      const tone = greys[Math.floor(r() * greys.length)];
      for (const sOff of [-0.17, 0.17]) {
        const y0 = yC + sOff * P;
        // shadow beneath cord
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = P * 0.30;
        ctx.beginPath(); ctx.moveTo(-Q, y0 + P * 0.06); ctx.lineTo(S + Q, y0 + P * 0.06); ctx.stroke();
        ctx.strokeStyle = tone;
        ctx.lineWidth = P * 0.25;
        ctx.beginPath(); ctx.moveTo(-Q, y0); ctx.lineTo(S + Q, y0); ctx.stroke();
        // highlight along the top of the strand
        ctx.strokeStyle = 'rgba(255,252,240,0.35)';
        ctx.lineWidth = P * 0.07;
        ctx.beginPath(); ctx.moveTo(-Q, y0 - P * 0.06); ctx.lineTo(S + Q, y0 - P * 0.06); ctx.stroke();
        bctx.strokeStyle = '#cfcfcf';
        bctx.lineWidth = P * 0.27;
        bctx.beginPath(); bctx.moveTo(-Q, y0); bctx.lineTo(S + Q, y0); bctx.stroke();
      }
    }
  });

  // warm tan vertical binder threads, on top, slightly kinked
  const tans = ['#c9a26a', '#d2ad76', '#bd955e', '#d8b580'];
  wrap(() => {
    for (let j = -1; j <= cols; j++) {
      const x = j * Q + Q * 0.5;
      const tone = tans[Math.floor(r() * tans.length)];
      for (const pass of [0, 1]) {
        ctx.beginPath();
        for (let y = -P; y <= S + P; y += P / 6) {
          const ph = ((y / P) % 1 + 1) % 1;
          const xx = x + Math.sin(ph * Math.PI * 2) * Q * 0.05;
          if (y === -P) ctx.moveTo(xx, y); else ctx.lineTo(xx, y);
        }
        if (pass === 0) {
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.lineWidth = Q * 0.2;
        } else {
          ctx.strokeStyle = tone;
          ctx.lineWidth = Q * 0.14;
        }
        ctx.save();
        if (pass === 0) ctx.translate(Q * 0.035, 0);
        ctx.stroke();
        ctx.restore();
      }
      bctx.strokeStyle = '#f0f0f0';
      bctx.lineWidth = Q * 0.15;
      bctx.beginPath(); bctx.moveTo(x, -P); bctx.lineTo(x, S + P); bctx.stroke();
    }
  });

  // fibre noise
  for (let i = 0; i < 22000; i++) {
    const x = r() * S, y = r() * S;
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,250,235,0.06)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(x, y, 1.2, 1.2);
  }

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    return t;
  };
  return { map: mk(c, true), bump: mk(bc, false) };
}

// Scale a box geometry's UVs so the grille weave keeps a constant physical pitch.
function scaleBoxUVs(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z ; 4 verts each
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * (dims[f][0] / tile), uv.getY(i) * (dims[f][1] / tile));
    }
  }
  uv.needsUpdate = true;
  return geo;
}

// Round black Klipsch medallion with silver rim, script logo and "1946 • USA" along the lower arc.
function badgeTexture(THREE) {
  const S = 512;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  ctx.clearRect(0, 0, S, S);
  // silver rim (brushed, lit from upper left)
  let g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#f4f4f1');
  g.addColorStop(0.35, '#c9cac7');
  g.addColorStop(0.6, '#e6e6e2');
  g.addColorStop(1, '#8b8c8a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, S / 2 - 2, 0, Math.PI * 2); ctx.fill();
  // black face
  g = ctx.createRadialGradient(cx - 50, cy - 60, 10, cx, cy, S * 0.44);
  g.addColorStop(0, '#262627');
  g.addColorStop(1, '#0a0a0b');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.425, 0, Math.PI * 2); ctx.fill();
  // thin inner silver ring
  ctx.strokeStyle = 'rgba(205,205,200,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, S * 0.405, 0, Math.PI * 2); ctx.stroke();

  // script wordmark with the tall K and swash
  ctx.fillStyle = '#e4e3de';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(cx + 4, cy - 14);
  ctx.rotate(-0.06);
  ctx.font = '150px "Yellowtail", "Alex Brush", "Brush Script MT", cursive';
  ctx.fillText('Klipsch', 0, 0);
  ctx.restore();
  // swash underline
  ctx.strokeStyle = 'rgba(228,227,222,0.92)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 118, cy + 58);
  ctx.bezierCurveTo(cx - 40, cy + 92, cx + 70, cy + 80, cx + 150, cy + 34);
  ctx.stroke();

  // "1946 • USA" set along the lower arc
  const txt = '1946  \u2022  USA';
  ctx.font = '600 40px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillStyle = '#d9d9d4';
  const chars = txt.split('');
  const widths = chars.map((ch) => ctx.measureText(ch).width + 3);
  const total = widths.reduce((a2, b2) => a2 + b2, 0);
  const R = S * 0.335;
  let ang = Math.PI / 2 + total / R / 2; // start at left, canvas angles clockwise
  chars.forEach((ch, i) => {
    const half = widths[i] / 2;
    ang -= half / R;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    ctx.rotate(ang - Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    ang -= half / R;
  });
  const t = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Slim matte-black Klipsch remote: top-face artwork (wordmark, d-pad ring, buttons).
function remoteTexture(THREE) {
  const W = 1024, H = 280;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(5);
  ctx.fillStyle = '#1d1e20';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(r() * W, r() * H, 1.5, 1.5);
  }
  // wordmark at the left end, reading along the remote
  ctx.save();
  ctx.translate(120, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#8d8e90';
  ctx.font = '64px "Yellowtail", "Brush Script MT", cursive';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Klipsch', 0, 0);
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Round badge: chrome rim + black printed face, facing +Z.
function makeBadge(THREE, mats, radius) {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.97, mm(1.8), 56), mats.badgeRim);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.9, 56), mats.badgeFace);
  face.position.z = mm(0.95);
  g.add(face);
  // domed glass-like highlight is skipped; slight rim lip
  const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.93, mm(0.45), 8, 56), mats.badgeRim);
  lip.position.z = mm(0.9);
  g.add(lip);
  return g;
}

// Rear amplifier plate artwork for the subwoofer (labels, spec print).
function rearPlateTexture(THREE) {
  const W = 1024, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(11);
  ctx.fillStyle = '#171718';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(r() * W, r() * H, 1.5, 1.5);
  }
  ctx.fillStyle = '#cfcfca';
  ctx.textAlign = 'center';
  ctx.font = 'italic 700 64px "Brush Script MT", "Segoe Script", cursive';
  ctx.fillText('Klipsch', W * 0.5, 92);
  ctx.font = '600 26px Helvetica, Arial, sans-serif';
  ctx.fillStyle = '#bdbdb8';
  ctx.fillText('PROMEDIA HERITAGE 2.1', W * 0.5, 132);

  const label = (txt, x, y, size = 24) => {
    ctx.font = '600 ' + size + 'px Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#c8c8c2';
    ctx.textAlign = 'center';
    ctx.fillText(txt, x, y);
  };
  // knob labels (knobs themselves are geometry at these spots)
  label('VOLUME', W * 0.80, 170);
  label('SUB LEVEL', W * 0.80, 395);
  // input labels
  label('AUX IN', W * 0.20, 520, 22);
  label('USB', W * 0.20, 690, 22);
  label('L', W * 0.43, 520, 22);
  label('R', W * 0.57, 520, 22);
  label('SPEAKER OUT', W * 0.50, 690, 22);
  label('POWER', W * 0.22, 905, 22);
  label('AC IN', W * 0.50, 950, 22);
  // tiny spec block
  ctx.textAlign = 'left';
  ctx.font = '400 17px Helvetica, Arial, sans-serif';
  ctx.fillStyle = '#8f8f8a';
  const lines = ['KLIPSCH GROUP, INC.', 'POWERED SUBWOOFER', 'CAUTION', 'RISK OF ELECTRIC SHOCK', 'DO NOT OPEN'];
  lines.forEach((l, i) => ctx.fillText(l, W * 0.66, 800 + i * 26));
  const t = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- geometry helpers
function roundedRectShape(THREE, w, h, r) {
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
  return s;
}

// Box with softly rounded vertical edges; front face at +d/2.
function cabinetGeometry(THREE, w, h, d, r) {
  const shape = roundedRectShape(THREE, w, d, r);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelThickness: mm(1.2), bevelSize: mm(1.0), bevelSegments: 2, curveSegments: 6 });
  // shape was drawn in XY with depth along Z -> rotate so extrusion (height) is Y and shape depth is Z
  g.rotateX(-Math.PI / 2);
  // extrusion starts at 0, so the cabinet base sits at y = 0
  g.computeVertexNormals();
  return g;
}

// Superellipse ring points (rounded-square horn cross-section), CCW.
function superRing(hw, hh, n, p = 3.2) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const x = hw * Math.sign(ca) * Math.pow(Math.abs(ca), 2 / p);
    const y = hh * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / p);
    pts.push([x, y]);
  }
  return pts;
}

// Tractrix-style horn: loft from throat (back, -Z) to mouth (front, z=0), with a rolled lip.
function hornGeometry(THREE, mouthW, mouthH, throatW, throatH, depth) {
  const N = 72;       // around
  const S = 28;       // along depth
  const positions = [];
  const uvs = [];
  const idx = [];
  const rings = [];
  for (let j = 0; j <= S; j++) {
    const t = j / S; // 0 throat -> 1 mouth
    // tractrix-like flare: gentle near throat, rapid near the mouth
    const f = Math.pow(t, 2.1) * 0.85 + t * 0.15;
    const hw = throatW / 2 + (mouthW / 2 - throatW / 2) * f;
    const hh = throatH / 2 + (mouthH / 2 - throatH / 2) * f;
    const z = -depth + depth * t;
    rings.push({ pts: superRing(hw, hh, N), z, v: t });
  }
  // rolled lip: continue outward and slightly backward
  const lipSteps = 5;
  for (let k = 1; k <= lipSteps; k++) {
    const a = (k / lipSteps) * Math.PI * 0.55;
    const grow = mm(3.2) * Math.sin(a);
    const back = mm(3.2) * (1 - Math.cos(a));
    rings.push({ pts: superRing(mouthW / 2 + grow, mouthH / 2 + grow, N), z: -back, v: 1 + k / lipSteps * 0.2 });
  }
  rings.forEach((ring) => {
    ring.pts.forEach((p, i) => {
      positions.push(p[0], p[1], ring.z);
      uvs.push(i / N, ring.v);
    });
  });
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * N + i;
      const b = j * N + ((i + 1) % N);
      const c = (j + 1) * N + i;
      const d = (j + 1) * N + ((i + 1) % N);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Woofer: lathe profile of cone + surround, returned as separate parts.
function wooferConeGeometry(THREE, rOuter, rCap, depth) {
  const pts = [];
  // from dust cap edge outward/forward to where the surround begins
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = rCap + (rOuter - rCap) * t;
    const z = -depth * (1 - t) + Math.pow(t, 2) * depth * 0.08;
    pts.push(new THREE.Vector2(r, z));
  }
  const g = new THREE.LatheGeometry(pts, 64);
  g.rotateX(Math.PI / 2); // lathe axis Y -> Z, cone opens toward +Z
  return g;
}

function surroundGeometry(THREE, rInner, rOuter) {
  const pts = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = rInner + (rOuter - rInner) * t;
    const z = Math.sin(t * Math.PI) * (rOuter - rInner) * 0.42;
    pts.push(new THREE.Vector2(r, z));
  }
  const g = new THREE.LatheGeometry(pts, 64);
  g.rotateX(Math.PI / 2);
  return g;
}

function screwMesh(THREE, mat, radius) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, radius * 0.55, 16), mat);
  head.rotation.x = Math.PI / 2;
  g.add(head);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.5, radius * 0.22, radius * 0.2), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.8 }));
  slot.position.z = radius * 0.3;
  slot.rotation.z = 0.6;
  g.add(slot);
  return g;
}

// ---------------------------------------------------------------- satellite
function buildSatellite(THREE, mats, cones) {
  const sat = new THREE.Group();
  const W = mm(140), H = mm(203), D = mm(109);
  const plinthH = mm(15);
  const tilt = THREE.MathUtils.degToRad(7);

  // plinth foot: dark charcoal slab, slightly inset, front edge angled with the cabinet
  const plinth = new THREE.Mesh(cabinetGeometry(THREE, mm(122), plinthH, mm(98), mm(2)), mats.plinth);
  plinth.position.set(0, 0, mm(-34)); // keep the foot tucked under the tilted cabinet, not jutting forward
  sat.add(plinth);

  // tilted cabinet assembly, pivoting around the bottom-rear so it leans back (front faces slightly upward)
  const cab = new THREE.Group();
  cab.position.set(0, plinthH - mm(1), mm(-49));
  cab.rotation.x = -tilt;
  sat.add(cab);

  const body = new THREE.Mesh(cabinetGeometry(THREE, W, H - plinthH + mm(1), D, mm(2.2)), mats.walnutSide);
  cab.add(body);

  const frontZ = D / 2;
  const cabH = H - plinthH + mm(1);

  // black baffle, recessed just inside a walnut frame lip
  const frame = mm(5.5);
  // baffle with cut-outs so the recessed Tractrix horn and woofer are visible
  const bw = W - frame * 2, bh = cabH - frame * 2;
  const bShape = roundedRectShape(THREE, bw, bh, mm(0.6));
  const hornW0 = mm(104), hornH0 = mm(70);
  const hornY0 = cabH - frame - mm(8) - hornH0 / 2;
  const wfY0 = frame + mm(12) + mm(44);
  const hh = new THREE.Path();
  const hhw = hornW0 / 2 + mm(1.5), hhh = hornH0 / 2 + mm(1.5), hr = mm(14);
  const hcy = hornY0 - cabH / 2;
  hh.moveTo(-hhw + hr, hcy - hhh);
  hh.lineTo(hhw - hr, hcy - hhh); hh.quadraticCurveTo(hhw, hcy - hhh, hhw, hcy - hhh + hr);
  hh.lineTo(hhw, hcy + hhh - hr); hh.quadraticCurveTo(hhw, hcy + hhh, hhw - hr, hcy + hhh);
  hh.lineTo(-hhw + hr, hcy + hhh); hh.quadraticCurveTo(-hhw, hcy + hhh, -hhw, hcy + hhh - hr);
  hh.lineTo(-hhw, hcy - hhh + hr); hh.quadraticCurveTo(-hhw, hcy - hhh, -hhw + hr, hcy - hhh);
  bShape.holes.push(hh);
  const wh = new THREE.Path();
  wh.absarc(0, wfY0 - cabH / 2, mm(47), 0, Math.PI * 2, true);
  bShape.holes.push(wh);
  const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: mm(5), bevelEnabled: false, curveSegments: 24 });
  const baffle = new THREE.Mesh(bGeo, mats.baffle);
  // baffle back sits just in front of the solid walnut cabinet front, so the horn cavity stays open
  baffle.position.set(0, cabH / 2, frontZ + mm(1.0));
  cab.add(baffle);
  const bz = frontZ + mm(6.0); // baffle front surface

  // Tractrix horn (upper)
  const hornW = mm(104), hornH = mm(70);
  const hornY = cabH - frame - mm(8) - hornH / 2;
  const horn = new THREE.Mesh(hornGeometry(THREE, hornW, hornH, mm(30), mm(24), mm(4.2)), mats.horn);
  horn.position.set(0, hornY, bz + mm(0.4));
  cab.add(horn);
  // throat back plate + phase plug
  const throat = new THREE.Mesh(new THREE.BoxGeometry(mm(26), mm(22), mm(2)), mats.darkPlastic);
  throat.position.set(0, hornY, bz - mm(3.9));
  cab.add(throat);
  const plug = new THREE.Mesh(new THREE.SphereGeometry(mm(7.5), 24, 16), mats.hornPlug);
  plug.scale.set(1, 1, 0.55);
  plug.position.set(0, hornY, bz - mm(3.2));
  cab.add(plug);
  const plugRing = new THREE.Mesh(new THREE.TorusGeometry(mm(10.5), mm(1.1), 8, 32), mats.darkPlastic);
  plugRing.position.set(0, hornY, bz - mm(3.8));
  cab.add(plugRing);
  const hornBack = new THREE.Mesh(new THREE.BoxGeometry(hornW + mm(3), hornH + mm(3), mm(1.2)), mats.darkPlastic);
  hornBack.position.set(0, hornY, frontZ + mm(1.0));
  cab.add(hornBack);

  // woofer (lower)
  const wfY = frame + mm(12) + mm(44);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(mm(49), mm(49), mm(3), 64), mats.baffle);
  basket.rotation.x = Math.PI / 2;
  basket.position.set(0, wfY, bz + mm(0.6));
  cab.add(basket);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(mm(47.5), mm(1.6), 10, 72), mats.wooferTrim);
  trim.position.set(0, wfY, bz + mm(2.0));
  cab.add(trim);

  const moving = new THREE.Group();
  moving.position.set(0, wfY, bz + mm(2.2));
  cab.add(moving);
  const surround = new THREE.Mesh(surroundGeometry(THREE, mm(36), mm(45.5)), mats.surround);
  moving.add(surround);
  const cone = new THREE.Mesh(wooferConeGeometry(THREE, mm(36), mm(13.5), mm(11)), mats.cone);
  cone.position.z = mm(0.2);
  moving.add(cone);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(mm(14), 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mats.dustcap);
  cap.rotation.x = Math.PI / 2;
  cap.scale.set(1, 1, 0.55);
  cap.position.z = -mm(10.6);
  moving.add(cap);
  cones.push(moving);

  // woofer screws (4) on the basket ring
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const s = screwMesh(THREE, mats.screw, mm(2.6));
    s.position.set(Math.cos(a) * mm(47.5), wfY + Math.sin(a) * mm(47.5), bz + mm(1.6));
    cab.add(s);
  }
  // baffle corner fasteners / grille posts
  const postOff = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  postOff.forEach(([sx, sy]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.2), mm(3.2), mm(1.6), 20), mats.darkPlastic);
    p.rotation.x = Math.PI / 2;
    p.position.set(sx * (W / 2 - frame - mm(8)), cabH / 2 + sy * (cabH / 2 - frame - mm(8)), bz + mm(0.8));
    cab.add(p);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(mm(1.4), mm(1.4), mm(1.8), 14), mats.screw);
    hole.rotation.x = Math.PI / 2;
    hole.position.copy(p.position);
    hole.position.z += mm(0.1);
    cab.add(hole);
  });
  // grille mounting holes flanking the horn/woofer junction
  [-1, 1].forEach((sx) => {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.0), mm(3.0), mm(1.2), 20), mats.darkPlastic);
    h.rotation.x = Math.PI / 2;
    h.position.set(sx * (W / 2 - frame - mm(7)), hornY - hornH / 2 - mm(4), bz + mm(0.6));
    cab.add(h);
  });

  // ---- woven salt-and-pepper Heritage grille ON (covers horn + woofer), framed by the Black Ash lip
  const grilleW = W - frame * 2 + mm(1.0), grilleH = cabH - frame * 2 + mm(1.0);
  const grilleD = mm(3.2);
  const gGeo = scaleBoxUVs(new THREE.BoxGeometry(grilleW, grilleH, grilleD), grilleW, grilleH, grilleD, mm(GRILLE_TILE_MM));
  const grille = new THREE.Mesh(gGeo, mats.grilleCloth);
  grille.name = 'satelliteGrille';
  // sit just in front of the baffle / driver fronts
  grille.position.set(0, cabH / 2, bz + mm(2.6) + grilleD / 2);
  cab.add(grille);
  const grilleFront = grille.position.z + grilleD / 2;

  // round silver-rimmed Klipsch badge, bottom-right corner of the grille
  const badgeR = mm(13.5);
  const badge = makeBadge(THREE, mats, badgeR);
  badge.position.set(grilleW / 2 - mm(6) - badgeR, cabH / 2 - grilleH / 2 + mm(6) + badgeR, grilleFront + mm(0.9));
  cab.add(badge);

  return sat;
}

// ---------------------------------------------------------------- subwoofer
function buildSubwoofer(THREE, mats, cones, leds) {
  const sub = new THREE.Group();
  const W = mm(254), H = mm(305), D = mm(381);
  const plinthH = mm(14);

  const plinth = new THREE.Mesh(cabinetGeometry(THREE, mm(226), plinthH, mm(340), mm(2)), mats.plinth);
  sub.add(plinth);

  const cabH = H - plinthH;
  const body = new THREE.Mesh(cabinetGeometry(THREE, W, cabH, D, mm(2.5)), mats.walnutSide);
  body.position.y = plinthH;
  sub.add(body);

  const frontZ = D / 2;
  const frame = mm(7);
  // grille frame lip and cloth
  const sgW = W - frame * 2, sgH = cabH - frame * 2, sgD = mm(4);
  const sgGeo = scaleBoxUVs(new THREE.BoxGeometry(sgW, sgH, sgD), sgW, sgH, sgD, mm(GRILLE_TILE_MM));
  const grille = new THREE.Mesh(sgGeo, mats.grilleCloth);
  grille.name = 'subwooferGrille';
  grille.position.set(0, plinthH + cabH / 2, frontZ + mm(2.4) - sgD / 2);
  sub.add(grille);
  mats.subGrille = grille;

  // 8" driver behind the cloth (kept for completeness; hidden by grille)
  const drv = new THREE.Group();
  drv.position.set(0, plinthH + cabH * 0.47, frontZ - mm(6));
  sub.add(drv);
  cones.push(drv);

  // status LED behind the grille, lower centre; glows through the cloth when active
  const led = new THREE.Mesh(new THREE.SphereGeometry(mm(3.2), 16, 12), mats.led.clone());
  led.position.set(0, plinthH + mm(34), frontZ + mm(1.2));
  sub.add(led);
  leds.push(led);

  // round silver-rimmed Klipsch badge, bottom-right corner of the grille
  const badgeR = mm(17);
  const badge = makeBadge(THREE, mats, badgeR);
  badge.position.set(sgW / 2 - mm(8) - badgeR, plinthH + cabH / 2 - sgH / 2 + mm(8) + badgeR, frontZ + mm(2.4) + mm(0.9));
  sub.add(badge);

  // slim matte-black Klipsch remote resting on top, near the front edge
  sub.add(buildRemote(THREE, mats, W, H, D));

  // ---- rear: bass-reflex port and amplifier plate
  const backZ = -D / 2;
  const portOuter = mm(36);
  const portRing = new THREE.Mesh(new THREE.TorusGeometry(portOuter - mm(4), mm(4.5), 12, 48), mats.portPlastic);
  portRing.position.set(0, plinthH + cabH - mm(70), backZ - mm(0.5));
  sub.add(portRing);
  const portTube = new THREE.Mesh(new THREE.CylinderGeometry(portOuter - mm(8), portOuter - mm(8), mm(40), 40, 1, true), mats.portInside);
  portTube.rotation.x = Math.PI / 2;
  portTube.position.set(0, plinthH + cabH - mm(70), backZ + mm(18));
  sub.add(portTube);
  const portBack = new THREE.Mesh(new THREE.CircleGeometry(portOuter - mm(8), 40), mats.portInside);
  portBack.rotation.y = Math.PI;
  portBack.position.set(0, plinthH + cabH - mm(70), backZ + mm(38));
  sub.add(portBack);

  // amp plate
  const plateW = mm(200), plateH = mm(150);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, mm(3)), mats.rearPlate);
  const plateY = plinthH + mm(18) + plateH / 2;
  plate.position.set(0, plateY, backZ - mm(1.2));
  sub.add(plate);
  // plate screws
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
    const s = screwMesh(THREE, mats.screw, mm(3));
    s.rotation.y = Math.PI;
    s.position.set(sx * (plateW / 2 - mm(8)), plateY + sy * (plateH / 2 - mm(8)), backZ - mm(2.8));
    sub.add(s);
  });

  const pz = backZ - mm(2.7);
  // canvas mapping: plate spans x -plateW/2..plateW/2 and y plateY-plateH/2..plateY+plateH/2, texture y down
  const px = (u) => -plateW / 2 + u * plateW; // rear view mirrored: use as-is for decoration
  const py = (v) => plateY + plateH / 2 - v * plateH;

  // two control knobs (volume on top, sub level below), right side of plate
  [0.27, 0.47].forEach((v) => {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(mm(13), mm(14), mm(12), 36), mats.knob);
    k.rotation.x = Math.PI / 2;
    k.position.set(px(0.80), py(v), pz - mm(6));
    sub.add(k);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(mm(11.5), mm(11.5), mm(1), 36), mats.knobTop);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(px(0.80), py(v), pz - mm(12.3));
    sub.add(cap);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(mm(1.4), mm(8), mm(0.6)), mats.knobMark);
    ind.position.set(px(0.80), py(v) + mm(6), pz - mm(12.9));
    sub.add(ind);
  });

  // RCA aux pair
  [[0.16, 0xc8281e], [0.24, 0xe8e4dc]].forEach(([u, col]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(mm(5.5), mm(5.5), mm(7), 24), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px(u), py(0.56), pz - mm(3.5));
    sub.add(ring);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(mm(1.8), mm(1.8), mm(8), 12), mats.metal);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(px(u), py(0.56), pz - mm(4));
    sub.add(pin);
  });
  // USB-A port
  const usb = new THREE.Mesh(new THREE.BoxGeometry(mm(14), mm(7), mm(3)), mats.metal);
  usb.position.set(px(0.20), py(0.72), pz - mm(1.5));
  sub.add(usb);
  const usbIn = new THREE.Mesh(new THREE.BoxGeometry(mm(11), mm(4), mm(3.2)), mats.darkPlastic);
  usbIn.position.set(px(0.20), py(0.72), pz - mm(1.6));
  sub.add(usbIn);

  // spring-clip speaker terminals for L/R satellites
  [0.43, 0.57].forEach((u) => {
    [0, 1].forEach((k) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(mm(11), mm(9), mm(8)), k === 0 ? mats.terminalRed : mats.darkPlastic);
      t.position.set(px(u) + (k === 0 ? -mm(6) : mm(6)), py(0.58), pz - mm(4));
      sub.add(t);
    });
  });

  // power rocker switch
  const sw = new THREE.Mesh(new THREE.BoxGeometry(mm(16), mm(22), mm(4)), mats.darkPlastic);
  sw.position.set(px(0.22), py(0.84), pz - mm(2));
  sub.add(sw);
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(mm(11), mm(16), mm(4)), mats.rocker);
  rocker.position.set(px(0.22), py(0.84), pz - mm(4.5));
  rocker.rotation.x = 0.18;
  sub.add(rocker);

  // IEC mains inlet
  const iec = new THREE.Mesh(new THREE.BoxGeometry(mm(32), mm(24), mm(5)), mats.darkPlastic);
  iec.position.set(px(0.50), py(0.88), pz - mm(2.5));
  sub.add(iec);
  const iecIn = new THREE.Mesh(new THREE.BoxGeometry(mm(26), mm(18), mm(5.2)), mats.screw);
  iecIn.position.set(px(0.50), py(0.88), pz - mm(2.6));
  sub.add(iecIn);
  [-1, 0, 1].forEach((k) => {
    const pr = new THREE.Mesh(new THREE.BoxGeometry(mm(1.6), mm(6), mm(2)), mats.metal);
    pr.position.set(px(0.50) + k * mm(7), py(0.88) + (k === 0 ? -mm(4) : mm(2)), pz - mm(4));
    sub.add(pr);
  });

  return sub;
}

// ---------------------------------------------------------------- remote
function buildRemote(THREE, mats, subW, subH, subD) {
  const rem = new THREE.Group();
  rem.name = 'klipschRemote';
  const L = mm(150), Wd = mm(40), T = mm(7.5);
  const shape = roundedRectShape(THREE, L, Wd, mm(6));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: T - mm(2), bevelEnabled: true, bevelThickness: mm(1), bevelSize: mm(1.2), bevelSegments: 3, curveSegments: 10 });
  geo.rotateX(-Math.PI / 2); // lie flat, thickness along Y
  const body = new THREE.Mesh(geo, mats.remoteBody);
  rem.add(body);
  // printed top face
  const top = new THREE.Mesh(new THREE.PlaneGeometry(L - mm(4), Wd - mm(4)), mats.remoteTop);
  top.rotation.x = -Math.PI / 2;
  top.position.y = T + mm(0.05);
  rem.add(top);

  const btnMat = mats.remoteButton;
  const y = T + mm(0.6);
  // directional ring (slightly raised annulus) with centre button
  const cx = mm(14);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(mm(11.5), mm(2.6), 12, 48), btnMat);
  ring.rotation.x = Math.PI / 2;
  ring.scale.z = 0.45;
  ring.position.set(cx, y, 0);
  rem.add(ring);
  const centre = new THREE.Mesh(new THREE.CylinderGeometry(mm(6.2), mm(6.2), mm(1.2), 32), btnMat);
  centre.position.set(cx, y, 0);
  rem.add(centre);
  // small arrow marks on the ring
  [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dz]) => {
    const a = new THREE.Mesh(new THREE.ConeGeometry(mm(1.3), mm(2.2), 3), mats.remoteMark);
    a.rotation.x = -Math.PI / 2;
    a.rotation.z = Math.atan2(-dx, -dz) + Math.PI;
    a.position.set(cx + dx * mm(11.5), y + mm(1.25), dz * mm(11.5));
    rem.add(a);
  });
  // surrounding oval buttons
  const oval = (x, z, rot = 0, len = 9) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.4), mm(3.4), mm(1.3), 24), btnMat);
    m.scale.set(len / 6.8, 1, 1);
    m.rotation.y = rot;
    m.position.set(mm(x), y, mm(z));
    rem.add(m);
  };
  oval(-12, -12.5, 0.0);
  oval(40, -12.5, 0.0);
  oval(-12, 12.5, 0.0);
  oval(40, 12.5, 0.0);
  oval(-30, 0, Math.PI / 2, 8);
  oval(56, -6, Math.PI / 2, 8);
  oval(56, 7, Math.PI / 2, 8);
  // tiny status dot
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(mm(1.1), mm(1.1), mm(0.6), 12), mats.remoteMark);
  dot.position.set(mm(-40), T + mm(0.3), mm(-13));
  rem.add(dot);

  // placement: on top of the sub, near the front edge, lying across the width, slightly askew
  rem.position.set(mm(18), subH + mm(0.2), subD / 2 - mm(62));
  rem.rotation.y = THREE.MathUtils.degToRad(-7);
  return rem;
}

// ---------------------------------------------------------------- main factory
export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'klipsch-promedia-heritage-21';

  const walnutTex = walnutTexture(THREE, 7, [36, 38, 42]);
  const walnutTex2 = walnutTexture(THREE, 21, [34, 36, 40]);
  const grilleTex = grilleTextures(THREE, 3);
  const badgeTex = badgeTexture(THREE);
  const rearTex = rearPlateTexture(THREE);

  const mats = {
    walnutSide: new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.46, metalness: 0.03 }),
    walnutAlt: new THREE.MeshStandardMaterial({ map: walnutTex2, roughness: 0.42, metalness: 0.02 }),
    plinth: new THREE.MeshStandardMaterial({ color: 0x1b1a1a, roughness: 0.62, metalness: 0.05 }),
    baffle: new THREE.MeshStandardMaterial({ color: 0x1a1a1b, roughness: 0.78, metalness: 0.0 }),
    darkPlastic: new THREE.MeshStandardMaterial({ color: 0x101011, roughness: 0.6 }),
    horn: new THREE.MeshStandardMaterial({ color: 0x4a4b52, roughness: 0.34, metalness: 0.12, side: THREE.DoubleSide }),
    hornPlug: new THREE.MeshStandardMaterial({ color: 0x55555c, roughness: 0.3, metalness: 0.2 }),
    wooferTrim: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.5 }),
    surround: new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.62 }),
    cone: new THREE.MeshStandardMaterial({ color: 0x3a3a3f, roughness: 0.55, side: THREE.DoubleSide }),
    dustcap: new THREE.MeshStandardMaterial({ color: 0x34343a, roughness: 0.38 }),
    screw: new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.35, metalness: 0.7 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb8b8b4, roughness: 0.3, metalness: 0.9 }),
    grilleCloth: new THREE.MeshStandardMaterial({ map: grilleTex.map, bumpMap: grilleTex.bump, bumpScale: 0.6, roughness: 0.92, metalness: 0.0 }),
    badgeRim: new THREE.MeshStandardMaterial({ color: 0xd6d7d4, roughness: 0.24, metalness: 0.95 }),
    badgeFace: new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.38, metalness: 0.15 }),
    remoteBody: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.62, metalness: 0.02 }),
    remoteTop: new THREE.MeshStandardMaterial({ map: remoteTexture(THREE), roughness: 0.66, metalness: 0.02 }),
    remoteButton: new THREE.MeshStandardMaterial({ color: 0x3a3b3e, roughness: 0.5, metalness: 0.02 }),
    remoteMark: new THREE.MeshStandardMaterial({ color: 0xa8a9ab, roughness: 0.5 }),
    led: new THREE.MeshStandardMaterial({ color: 0x3a1a08, emissive: 0xff8a2a, emissiveIntensity: 0.0, roughness: 0.3 }),
    portPlastic: new THREE.MeshStandardMaterial({ color: 0x141415, roughness: 0.5 }),
    portInside: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9, side: THREE.DoubleSide }),
    rearPlate: [
      new THREE.MeshStandardMaterial({ color: 0x171718, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x171718, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x171718, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x171718, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x171718, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.6 }),
    ],
    knob: new THREE.MeshStandardMaterial({ color: 0x202022, roughness: 0.45 }),
    knobTop: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.4 }),
    knobMark: new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.5 }),
    terminalRed: new THREE.MeshStandardMaterial({ color: 0x9e1f1a, roughness: 0.5 }),
    rocker: new THREE.MeshStandardMaterial({ color: 0x2c2c2e, roughness: 0.5 }),
  };
  // rear plate: index 5 is -Z face in BoxGeometry order? BoxGeometry groups: +x,-x,+y,-y,+z,-z => index 5 is -Z. Good.

  const cones = [];
  const leds = [];

  const left = buildSatellite(THREE, mats, cones);
  const right = buildSatellite(THREE, mats, cones);
  const sub = buildSubwoofer(THREE, mats, cones, leds);

  // layout: sub in the centre, set back so its rear aligns behind; satellites flank it, fronts toward viewer
  const satW = mm(140);
  const subW = mm(254);
  const gap = mm(43);
  const satX = subW / 2 + gap + satW / 2;
  // depth: centre the whole footprint (sub depth 381) on z=0
  const subD = mm(381);
  sub.position.set(0, 0, 0);
  // satellites: align their fronts slightly ahead of the sub front? Product shots show fronts roughly aligned.
  const satD = mm(109);
  left.position.set(-satX, 0, subD / 2 - satD / 2 + mm(78));
  right.position.set(satX, 0, subD / 2 - satD / 2 + mm(78));
  // toe the satellites in slightly toward the listener for a studio arrangement
  left.rotation.y = THREE.MathUtils.degToRad(6);
  right.rotation.y = THREE.MathUtils.degToRad(-6);

  group.add(sub, left, right);
  left.name = 'leftSatellite';
  right.name = 'rightSatellite';
  sub.name = 'subwoofer';
  group.userData.leftSatellite = left;
  group.userData.rightSatellite = right;
  group.userData.subwoofer = sub;
  // recentre the footprint on z = 0
  {
    const bb = new THREE.Box3().setFromObject(group);
    const dz = (bb.min.z + bb.max.z) / 2;
    sub.position.z -= dz; left.position.z -= dz; right.position.z -= dz;
  }

  // recentre vertically so the footprint sits on y=0 (already) and horizontally centred (symmetric)
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  const restZ = cones.map((c) => c.position.z);
  const subGrille = mats.subGrille;
  const subGrilleRestZ = subGrille ? subGrille.position.z : 0;
  const subRestScale = sub.scale.x;

  function animate(timeSec, isActive) {
    const t = timeSec || 0;
    if (isActive) {
      // bass pulse: ~1.9 Hz fundamental with a slower swell, a few millimetres of excursion
      const swell = 0.6 + 0.4 * Math.sin(t * 0.9);
      const exc = Math.sin(t * Math.PI * 2 * 1.9) * 0.7 + Math.sin(t * Math.PI * 2 * 3.8 + 0.6) * 0.3;
      cones.forEach((c, i) => {
        c.position.z = restZ[i] + exc * swell * mm(1.6);
      });
      const glow = 1.4 + 0.8 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.9));
      leds.forEach((l) => {
        l.material.emissiveIntensity = glow;
        l.material.color.setHex(0xffa04a);
      });
      // subtle bass micro-pulse on the subwoofer grille / cabinet
      const pulse = Math.sin(t * Math.PI * 2 * 1.9) * swell;
      if (subGrille) subGrille.position.z = subGrilleRestZ + pulse * mm(0.9);
      const sc = subRestScale * (1 + pulse * 0.0025);
      sub.scale.set(sc, subRestScale * (1 + pulse * 0.0012), sc);
    } else {
      cones.forEach((c, i) => {
        c.position.z = restZ[i];
      });
      leds.forEach((l) => {
        l.material.emissiveIntensity = 0.0;
        l.material.color.setHex(0x3a1a08);
      });
      if (subGrille) subGrille.position.z = subGrilleRestZ;
      sub.scale.set(subRestScale, subRestScale, subRestScale);
    }
  }

  return { group, animate };
}
