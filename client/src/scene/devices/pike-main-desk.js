// Pike & Main Isabel 63" Writing Desk - procedural Three.js model (revision: flush box frame + trapezoidal sled legs).
// Pure browser ES module, zero imports. Three.js is passed in by the caller.
// Scale: 1 unit = 35 in (0.889 m), so W = 63" = 1.80, D = 26" = 0.743, H = 30" = 0.857.
// Axes: centered in X/Z, +Z front (drawers face +Z), +Y up, sled bottom runners rest at y = 0.

export const DEVICE_META = { id: 'pike-main-desk', title: 'Pike & Main Isabel 63" Writing Desk', brand: 'Pike & Main', category: 'desk', setupGroup: 'DJ Setup', year: 2024, subFormat: 'Walnut 2-Drawer Writing Desk', notes: '63" W x 26" D x 30" H walnut veneer and mahogany solids desk with two recessed drawers and matte-black bar pulls', dimensionsMm: { w: 1600, d: 660, h: 762 }, accentColor: '#5c3d28' };

const IN = 1.8 / 63; // scene units per inch
const inch = (v) => v * IN;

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

// ---------------------------------------------------------------- walnut textures
// Dark, cool smoked espresso walnut. Grain runs along canvas X when horizontal=true, along Y otherwise.
function walnutCanvas(seed, horizontal, opts = {}) {
  const W = 1024, H = 1024;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(seed);
  const base = opts.base || [70, 53, 40];
  ctx.fillStyle = 'rgb(' + base.join(',') + ')';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  if (!horizontal) {
    ctx.translate(W, 0);
    ctx.rotate(Math.PI / 2);
  }

  // broad tonal figure bands
  for (let i = 0; i < 14; i++) {
    const y = r() * H;
    const h = 25 + r() * 110;
    const g = ctx.createLinearGradient(0, y - h, 0, y + h);
    const light = r() > 0.45;
    const col = light ? 'rgba(112,90,68,' : 'rgba(34,25,18,';
    g.addColorStop(0, col + '0)');
    g.addColorStop(0.5, col + (0.16 + r() * 0.22).toFixed(2) + ')');
    g.addColorStop(1, col + '0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // subtle cathedral figure
  for (let i = 0; i < 6; i++) {
    const cx = r() * W;
    const cy = r() * H;
    const n = 5 + Math.floor(r() * 6);
    for (let k = 0; k < n; k++) {
      const rr = 8 + k * (7 + r() * 5);
      ctx.strokeStyle = 'rgba(36,26,19,' + (0.12 + r() * 0.14).toFixed(3) + ')';
      ctx.lineWidth = 1 + r() * 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr * (3.2 + r() * 2.5), rr, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // long grain lines
  for (let i = 0; i < 440; i++) {
    const y0 = r() * H;
    const dark = r() > 0.2;
    const a = 0.08 + r() * 0.32;
    ctx.strokeStyle = dark
      ? 'rgba(30,22,16,' + a.toFixed(3) + ')'
      : 'rgba(124,102,80,' + (a * 0.7).toFixed(3) + ')';
    ctx.lineWidth = 0.4 + r() * 1.9;
    const amp = 1.5 + r() * 6;
    const freq = 0.003 + r() * 0.008;
    const ph = r() * Math.PI * 2;
    const drift = (r() - 0.5) * 10;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 8) {
      const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 2.9 + ph * 1.7) * amp * 0.3 + (drift * x) / W;
      if (y === undefined) continue;
      if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // fine pores
  for (let i = 0; i < 2600; i++) {
    const x = r() * W, y = r() * H;
    const len = 2 + r() * 9;
    ctx.strokeStyle = 'rgba(26,18,13,' + (0.1 + r() * 0.25).toFixed(3) + ')';
    ctx.lineWidth = 0.5 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (r() - 0.5) * 0.8);
    ctx.stroke();
  }

  // plank seams for the tabletop
  if (opts.planks) {
    for (const v of opts.planks) {
      const y = v * H;
      ctx.strokeStyle = 'rgba(20,14,10,0.6)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,98,76,0.2)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, y + 2.4); ctx.lineTo(W, y + 2.4); ctx.stroke();
    }
  }
  ctx.restore();
  return c;
}

function toTexture(THREE, canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- geometry helpers
// Box with per-face UV scaling so texel density stays roughly uniform.
function boxUV(THREE, w, h, d, scale) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const su = faces[f][0] / scale, sv = faces[f][1] / scale;
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv);
    }
  }
  uv.needsUpdate = true;
  return g;
}

// Planar UV projection for extruded shapes: use the shape-plane coordinates (x, y before extrusion rotation).
function planarUV(g, scale, swap) {
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i);
    if (swap === 'xz') uv.setXY(i, a / scale + 0.5, c / scale + 0.5);
    else uv.setXY(i, b / scale + 0.5, c / scale + 0.5);
  }
  uv.needsUpdate = true;
}

// Drawer front: slightly bevelled slab facing +Z.
function drawerFrontGeometry(THREE, w, h, t, bevel) {
  const s = new THREE.Shape();
  const x = w / 2 - bevel, y = h / 2 - bevel, rr = bevel * 0.8;
  s.moveTo(-x + rr, -y);
  s.lineTo(x - rr, -y);
  s.quadraticCurveTo(x, -y, x, -y + rr);
  s.lineTo(x, y - rr);
  s.quadraticCurveTo(x, y, x - rr, y);
  s.lineTo(-x + rr, y);
  s.quadraticCurveTo(-x, y, -x, y - rr);
  s.lineTo(-x, -y + rr);
  s.quadraticCurveTo(-x, -y, -x + rr, -y);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: t - bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 3,
  });
  g.translate(0, 0, -(t - bevel) / 2);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const scale = inch(34);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / scale + 0.5, pos.getY(i) / scale * 0.6 + 0.5);
  }
  uv.needsUpdate = true;
  return g;
}

// Thin flat dark bar pull on two short end posts.
function makeBarPull(THREE, mat, len) {
  const g = new THREE.Group();
  const barT = inch(0.3);
  const barD = inch(0.2);
  const stand = inch(0.62);
  const bar = new THREE.Mesh(boxUV(THREE, len, barT, barD, inch(10)), mat);
  bar.position.z = stand - barD / 2;
  g.add(bar);
  const postW = inch(0.28), postH = inch(0.24);
  const postLen = stand - barD + inch(0.02);
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(boxUV(THREE, postW, postH, postLen, inch(10)), mat);
    p.position.set(sx * (len / 2 - inch(0.45)), 0, postLen / 2 - inch(0.01));
    g.add(p);
  }
  return g;
}

// Trapezoidal sled frame (U-shape): front upright, back upright and bottom runner along the floor,
// with clean mitered joints at the two bottom corners. Built in the (Z, Y) plane and extruded along X.
// Returns geometry whose local axes are already world-aligned: X = thickness, Y = up, Z = depth.
// Trapezoidal sled frame (U-shape): front upright, back upright and bottom runner along the floor,
// with clean mitered joints at the two bottom corners. Profile in (Z, Y), extruded along X.
function sledGeometry(THREE, p) {
  const h = p.h, runH = p.runH, t = p.upT;
  // outer edges
  const foB = p.fbBot, foT = p.ftTop;   // front outer z at bottom / top
  const boB = p.bbBot, boT = p.btTop;   // back outer z at bottom / top
  const lerp = (a, b, y) => a + (b - a) * (y / h);
  // horizontal inward offsets so the upright is ~t thick measured horizontally
  const fiB = lerp(foB, foT, runH) - t, fiT = foT - t;
  const biB = lerp(boB, boT, runH) + t, biT = boT + t;
  const s = new THREE.Shape();
  s.moveTo(foB, 0);
  s.lineTo(boB, 0);
  s.lineTo(boT, h);
  s.lineTo(biT, h);
  s.lineTo(biB, runH);
  s.lineTo(fiB, runH);
  s.lineTo(fiT, h);
  s.lineTo(foT, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: p.sledT, bevelEnabled: false, curveSegments: 1 });
  // (x=Z, y=Y, z=extrude) -> (z, y, -x): swap X and Z
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setX(i, z);
    pos.setZ(i, x);
  }
  // swap reverses orientation; flip triangle winding
  if (g.index) {
    const idx = g.index;
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, b);
    }
    idx.needsUpdate = true;
  } else {
    for (const name of Object.keys(g.attributes)) {
      const at = g.attributes[name];
      for (let i = 0; i < at.count; i += 3) {
        for (let c = 0; c < at.itemSize; c++) {
          const tmp = at.array[i * at.itemSize + c];
          at.array[i * at.itemSize + c] = at.array[(i + 2) * at.itemSize + c];
          at.array[(i + 2) * at.itemSize + c] = tmp;
        }
      }
      at.needsUpdate = true;
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingBox();
  const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, 0, 0);
  planarUV(g, inch(30), 'yz');
  return g;
}

export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'pike-main-desk';

  // ---- dimensions (inches) ----
  const W = 63, D = 26, H = 30;
  const topT = 0.8;            // top panel thickness
  const cheekT = 0.9;          // left/right end cheeks (~0.025 units)
  const caseBottom = 22.6;     // underside of drawer box
  const caseH = H - caseBottom;

  // ---- textures ----
  const texH = toTexture(THREE, walnutCanvas(11, true, { base: [70, 53, 40] }));
  const texTop = toTexture(THREE, walnutCanvas(23, true, { base: [74, 56, 42], planks: [0.33, 0.67] }));
  const texV = toTexture(THREE, walnutCanvas(37, false, { base: [66, 50, 38] }));
  const texCheek = toTexture(THREE, walnutCanvas(41, false, { base: [64, 49, 37] }));
  const texDrawerL = toTexture(THREE, walnutCanvas(51, true, { base: [69, 52, 39] }));
  const texDrawerR = toTexture(THREE, walnutCanvas(67, true, { base: [71, 54, 41] }));

  const satin = (map, rough = 0.51) => new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0.0 });
  const matCase = satin(texH, 0.51);
  const matTop = satin(texTop, 0.5);
  const matSled = satin(texV, 0.52);
  const matCheek = satin(texCheek, 0.52);
  const matDL = satin(texDrawerL, 0.5);
  const matDR = satin(texDrawerR, 0.5);
  const matUnder = new THREE.MeshStandardMaterial({ color: 0x3a2c21, roughness: 0.75, metalness: 0.0 });
  const matPull = new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.5, metalness: 0.35 });
  const matGap = new THREE.MeshStandardMaterial({ color: 0x0d0907, roughness: 0.9, metalness: 0.0 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x3a3a3d, roughness: 0.45, metalness: 0.7 });

  const UVS = inch(36);
  const add = (mesh, name) => { mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh; };

  const frontZ = D / 2;
  const backZ = -D / 2;

  // ---- top panel: sits flush between the two end cheeks, no overhang ----
  const topW = W - cheekT * 2;
  const top = new THREE.Mesh(boxUV(THREE, inch(topW), inch(topT), inch(D), inch(40)), matTop);
  top.position.set(0, inch(H - topT / 2), 0);
  add(top, 'tabletop');

  // ---- end cheeks: full depth, from case bottom up to the top surface (flush) ----
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(boxUV(THREE, inch(cheekT), inch(caseH), inch(D), UVS), [matCheek, matCheek, matCase, matCase, matCheek, matCheek]);
    cheek.position.set(sx * inch(W / 2 - cheekT / 2), inch(caseBottom + caseH / 2), 0);
    add(cheek, sx < 0 ? 'left-end-cheek' : 'right-end-cheek');
  }

  // ---- back panel (finished walnut), flush with the back edge ----
  const backT = 0.75;
  const back = new THREE.Mesh(boxUV(THREE, inch(topW), inch(caseH - topT), inch(backT), UVS), matCase);
  back.position.set(0, inch(caseBottom + (caseH - topT) / 2), inch(backZ + backT / 2));
  add(back, 'back-apron');

  // ---- bottom panel of the drawer box ----
  const botT = 0.6;
  const bottom = new THREE.Mesh(boxUV(THREE, inch(topW), inch(botT), inch(D - backT), UVS), matUnder);
  bottom.position.set(0, inch(caseBottom + botT / 2), inch(backT / 2));
  add(bottom, 'case-bottom');

  // ---- front frame: thin top rail under the top, bottom rail, centre divider ----
  const frameT = 0.75;
  const topRail = 0.32;
  const botRail = 0.95;
  const divW = 0.9;
  const zf = frontZ - frameT / 2;

  const tr = new THREE.Mesh(boxUV(THREE, inch(topW), inch(topRail), inch(frameT), UVS), matCase);
  tr.position.set(0, inch(H - topT - topRail / 2), inch(zf));
  add(tr, 'front-top-rail');

  const br = new THREE.Mesh(boxUV(THREE, inch(topW), inch(botRail), inch(frameT), UVS), matCase);
  br.position.set(0, inch(caseBottom + botRail / 2), inch(zf));
  add(br, 'front-bottom-rail');

  const openTop = H - topT - topRail;
  const openBot = caseBottom + botRail;
  const openH = openTop - openBot;

  const div = new THREE.Mesh(boxUV(THREE, inch(divW), inch(openH), inch(frameT), UVS), matCase);
  div.position.set(0, inch((openTop + openBot) / 2), inch(zf));
  add(div, 'front-centre-divider');

  const drawerW = (topW - divW) / 2;
  const gap = 0.1;
  for (const sx of [-1, 1]) {
    const cx = sx * (divW / 2 + drawerW / 2);
    const backing = new THREE.Mesh(boxUV(THREE, inch(drawerW + 0.02), inch(openH + 0.02), inch(0.2), UVS), matGap);
    backing.position.set(inch(cx), inch((openTop + openBot) / 2), inch(frontZ - frameT + 0.1));
    add(backing, sx < 0 ? 'left-drawer-shadow' : 'right-drawer-shadow');

    const dw = drawerW - gap * 2;
    const dh = openH - gap * 2;
    const dt = 0.7;
    const recess = 0.16;
    const df = new THREE.Mesh(drawerFrontGeometry(THREE, inch(dw), inch(dh), inch(dt), inch(0.04)), sx < 0 ? matDL : matDR);
    df.position.set(inch(cx), inch((openTop + openBot) / 2), inch(frontZ - recess - dt / 2));
    add(df, sx < 0 ? 'left-drawer-front' : 'right-drawer-front');

    const pull = makeBarPull(THREE, matPull, inch(8.2));
    pull.position.set(inch(cx), inch((openTop + openBot) / 2), inch(frontZ - recess));
    pull.name = sx < 0 ? 'left-drawer-pull' : 'right-drawer-pull';
    pull.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(pull);
  }

  // ---- sled frames: one closed trapezoidal wooden sled at each end ----
  const sledH = caseBottom;            // from floor to underside of drawer box
  const sledT = 1.75;                  // thickness across X (~0.05 units)
  const upT = 2.3;                     // front/back width of the uprights (along Z)
  const runH = 2.4;                    // bottom runner height
  // front-to-back profile: top wider, bottom narrower; back upright leans in toward the front as it descends
  const ftTop = 11.4, fbBot = 11.0;     // front outer edge (nearly vertical, very slight inward at bottom)
  const btTop = -11.6, bbBot = -8.6;    // back outer edge (top further back)
  // inner edges follow offset; fbTop/bbTop only used for reference
  const sledGeo = sledGeometry(THREE, {
    h: inch(sledH),
    fbBot: inch(fbBot), bbBot: inch(bbBot),
    ftTop: inch(ftTop), btTop: inch(btTop),
    upT: inch(upT), runH: inch(runH), sledT: inch(sledT), thick: 0,
  });

  // splay in X: top of sled inset under the case, bottom shifted outward
  const splayDeg = 9;
  const k = Math.tan(THREE.MathUtils.degToRad(splayDeg)); // dx per dy
  const topCentreX = W / 2 - 6.2;       // sled centre at the top, inset from outer end
  const shift = sledH * k;              // outward shift at the floor

  for (const sx of [-1, 1]) {
    // Bake the outward splay into vertices. Object matrices only keep translation,
    // rotation and scale, so a shear matrix would stand the sleds back up.
    const geo = sledGeo.clone();
    const attr = geo.attributes.position;
    const kk = sx * k;
    const hUnits = inch(sledH);
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i);
      attr.setX(i, attr.getX(i) + kk * (hUnits - y));
    }
    attr.needsUpdate = true;
    geo.computeVertexNormals();
    const sled = new THREE.Mesh(geo, matSled);
    sled.name = sx < 0 ? 'left-sled-frame' : 'right-sled-frame';
    sled.castShadow = true; sled.receiveShadow = true;
    sled.position.x = sx * inch(topCentreX);
    group.add(sled);

    // slim dark-metal mounting plate under the drawer box where the sled bolts on
    const plate = new THREE.Mesh(boxUV(THREE, inch(sledT + 1.2), inch(0.14), inch(ftTop - btTop - 1.0), inch(10)), matMetal);
    plate.position.set(sx * inch(topCentreX), inch(caseBottom - 0.07), inch((ftTop + btTop) / 2));
    add(plate, sx < 0 ? 'left-mount-plate' : 'right-mount-plate');
  }

  // slim dark-metal rail running along the underside (front-to-back centre) between the sleds
  const rail = new THREE.Mesh(boxUV(THREE, inch(topCentreX * 2 - sledT), inch(0.5), inch(1.1), inch(10)), matMetal);
  rail.position.set(0, inch(caseBottom - 0.25), inch(-1.5));
  add(rail, 'under-desk-metal-rail');

  // seat: make sure nothing goes below y = 0 and bottom runner sits on floor
  group.updateMatrixWorld(true);

  const desktopSurfaceY = inch(H);
  const underDeskFloorY = 0;

  function animate(timeSec, isActive) {
    // static furniture
  }

  return { group, animate, desktopSurfaceY, underDeskFloorY, caseBottomY: inch(caseBottom) };
}

export default createDeviceModel;
