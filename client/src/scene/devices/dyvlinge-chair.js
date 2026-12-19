// IKEA DYVLINGE swivel lounge chair + distressed vintage area rug.
// Pure ES module, zero imports. Three.js is passed in by the caller.
//
// UNITS: metres (1 unit = 1 m), unlike listening-room.js where 1 unit = 0.889 m.
// Multiply by DYVLINGE_TO_ROOM (1 / 0.889) when placing inside the listening room.
// Chair origin: floor centre under the swivel column, y = 0. The chair front faces +Z.
// Rug: flat plane in the XZ plane, centred on its origin, facing +Y.

export const DYVLINGE_TO_ROOM = 1 / 0.889;

export const DYVLINGE_META = {
  id: 'ikea-dyvlinge-chair',
  title: 'IKEA DYVLINGE Swivel Lounge Chair',
  brand: 'IKEA',
  category: 'seating',
  notes: 'Armless low-slung swivel lounge chair in dark charcoal slate ribbed corduroy, 4 button tufts on seat and back, 5-leg polished chrome star base',
  dimensionsM: { w: 0.63, d: 0.75, h: 0.68 },
};

// ---------------------------------------------------------------- canvas helpers
function hasDom() {
  return typeof document !== 'undefined';
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTex(THREE, canvas, { srgb = true, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.needsUpdate = true;
  return t;
}

// Convert a greyscale height canvas into a tangent-space normal map (Sobel).
function heightToNormalCanvas(src, strength = 2.0) {
  const W = src.width, H = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, W, H).data;
  const out = makeCanvas(W, H);
  const g = out.getContext('2d');
  const img = g.createImageData(W, H);
  const hAt = (x, y) => sd[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (hAt(x + 1, y - 1) + 2 * hAt(x + 1, y) + hAt(x + 1, y + 1)) - (hAt(x - 1, y - 1) + 2 * hAt(x - 1, y) + hAt(x - 1, y + 1));
      const dy = (hAt(x - 1, y + 1) + 2 * hAt(x, y + 1) + hAt(x + 1, y + 1)) - (hAt(x - 1, y - 1) + 2 * hAt(x, y - 1) + hAt(x + 1, y - 1));
      let nx = -dx * strength, ny = dy * strength, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * W + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return out;
}

// ---------------------------------------------------------------- corduroy
// Wide-wale corduroy: crisp vertical ribs. Colour is dark charcoal with a deep
// slate-green cast, lighter on rib crowns, darker in the grooves.
export function createCorduroyTextures(THREE, { ribs = 28, size = 512 } = {}) {
  if (!hasDom()) return { map: null, normalMap: null, roughnessMap: null };
  const W = size, H = size;
  const col = makeCanvas(W, H);
  const hgt = makeCanvas(W, H);
  const rgh = makeCanvas(W, H);
  const cg = col.getContext('2d');
  const hg = hgt.getContext('2d');
  const rg = rgh.getContext('2d');
  const r = rng(4242);
  const pitch = W / ribs;
  const cImg = cg.createImageData(W, H);
  const hImg = hg.createImageData(W, H);
  const rImg = rg.createImageData(W, H);
  // base colour in sRGB: charcoal slate, slightly green-blue
  const base = [58, 66, 68];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = ((x % pitch) + pitch) % pitch / pitch; // 0..1 across one wale
      // rounded rib profile: crown wide and flat, groove narrow and deep
      const s = Math.sin(Math.PI * u);
      const crown = Math.pow(s, 0.55);
      const i = (y * W + x) * 4;
      // fine vertical fibre streaks + horizontal weft flecks
      const fibre = (Math.sin(x * 2.7 + y * 0.11) * 0.5 + Math.sin(x * 5.3 - y * 0.05) * 0.3) * 3.5;
      const weft = Math.sin(y * 1.9) * 1.6;
      const noise = (r() - 0.5) * 9;
      const shade = 0.38 + 0.78 * crown;
      for (let k = 0; k < 3; k++) {
        const v = base[k] * shade + fibre + weft + noise + (k === 1 ? 2 * crown : 0);
        cImg.data[i + k] = Math.max(0, Math.min(255, v));
      }
      cImg.data[i + 3] = 255;
      const hv = 40 + 205 * crown + (r() - 0.5) * 10;
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hv;
      hImg.data[i + 3] = 255;
      const rv = 225 - 25 * crown + (r() - 0.5) * 8;
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  cg.putImageData(cImg, 0, 0);
  hg.putImageData(hImg, 0, 0);
  rg.putImageData(rImg, 0, 0);
  const wrap = (t) => { if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; } return t; };
  return {
    map: wrap(canvasTex(THREE, col, { srgb: true })),
    normalMap: wrap(canvasTex(THREE, heightToNormalCanvas(hgt, 1.6), { srgb: false })),
    bumpMap: wrap(canvasTex(THREE, hgt, { srgb: false })),
    roughnessMap: wrap(canvasTex(THREE, rgh, { srgb: false })),
  };
}


// Triplanar corduroy projection in object space: no UV seams across the rounded
// cushion edges. Ribs run vertically on side faces and front-to-back on top faces.
function applyTriplanarCorduroy(mat, tile) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCordTile = { value: tile };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCordPos;\nvarying vec3 vCordNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCordPos = position;\nvCordNrm = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCordPos;\nvarying vec3 vCordNrm;\nuniform float uCordTile;\nvarying vec3 cw_unused;')
      .replace('varying vec3 cw_unused;', '')
      .replace('#include <map_fragment>', [
        'vec3 cw = pow(abs(normalize(vCordNrm)), vec3(6.0));',
        'cw /= (cw.x + cw.y + cw.z);',
        'vec4 cX = texture2D(map, vec2(vCordPos.z, vCordPos.y) / uCordTile);',
        'vec4 cY = texture2D(map, vec2(vCordPos.x, vCordPos.z) / uCordTile);',
        'vec4 cZ = texture2D(map, vec2(vCordPos.x, vCordPos.y) / uCordTile);',
        'vec4 sampledDiffuseColor = cX * cw.x + cY * cw.y + cZ * cw.z;',
        'diffuseColor *= sampledDiffuseColor;',
      ].join('\n'))
      .replace('#include <normal_fragment_maps>', [
        'vec3 tnX = texture2D(normalMap, vec2(vCordPos.z, vCordPos.y) / uCordTile).xyz * 2.0 - 1.0;',
        'vec3 tnY = texture2D(normalMap, vec2(vCordPos.x, vCordPos.z) / uCordTile).xyz * 2.0 - 1.0;',
        'vec3 tnZ = texture2D(normalMap, vec2(vCordPos.x, vCordPos.y) / uCordTile).xyz * 2.0 - 1.0;',
        'tnX.xy *= normalScale; tnY.xy *= normalScale; tnZ.xy *= normalScale;',
        'vec3 nX = vec3(0.0, tnX.y, tnX.x);',
        'vec3 nY = vec3(tnY.x, 0.0, tnY.y);',
        'vec3 nZ = vec3(tnZ.x, tnZ.y, 0.0);',
        'vec3 blended = normalize(normal) + nX * cw.x + nY * cw.y + nZ * cw.z;',
        'normal = normalize(blended);',
      ].join('\n'));
  };
  mat.customProgramCacheKey = () => 'dyvlinge-triplanar-corduroy';
  return mat;
}

// ---------------------------------------------------------------- cushion geometry
// Superellipsoid "pillow" block: soft rounded edges and a gently domed top.
function pillowGeometry(THREE, w, h, d, { e = 0.42, segU = 72, segV = 48 } = {}) {
  const geo = new THREE.SphereGeometry(1, segU, segV);
  const pos = geo.attributes.position;
  const sp = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // sphere point -> superellipsoid by re-parameterising through latitude/longitude
    const lat = Math.asin(Math.max(-1, Math.min(1, y)));
    const lon = Math.atan2(z, x);
    const cl = Math.cos(lat);
    const px = sp(cl, e) * sp(Math.cos(lon), e);
    const pz = sp(cl, e) * sp(Math.sin(lon), e);
    const py = sp(Math.sin(lat), e);
    pos.setXYZ(i, px * w / 2, py * h / 2, pz * d / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

// Box-projected UVs in metres so corduroy ribs keep a constant physical width.
// Ribs run vertically on upright faces; on the top/bottom faces ribs run along Z.
function boxProjectUV(THREE, geo, metresPerTile) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; }
    else if (nz >= nx) { u = x; v = y; }
    else { u = z; v = y; }
    uv[i * 2] = u / metresPerTile;
    uv[i * 2 + 1] = v / metresPerTile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Pull the surface in around each tuft point along the given axis.
// axis: 'y' (seat top) or 'z' (back front, +Z side).
function tuftGeometry(geo, points, axis, { radius = 0.075, depth = 0.028 } = {}) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    for (const p of points) {
      const a = axis === 'y' ? y : z;
      if (a < 0) continue; // only the visible face
      const du = x - p[0];
      const dv = axis === 'y' ? z - p[1] : y - p[1];
      const dist = Math.hypot(du, dv);
      if (dist >= radius) continue;
      const t = dist / radius;
      // smooth dimple, deepest at centre, with a soft raised ring near the edge
      const dip = Math.pow(Math.cos(t * Math.PI / 2), 1.6) * depth;
      const ring = t > 0.7 ? Math.sin((t - 0.7) / 0.3 * Math.PI) * depth * 0.12 : 0;
      if (axis === 'y') pos.setY(i, y - dip + ring);
      else pos.setZ(i, z - dip + ring);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Height of the (undimpled) pillow surface is not needed; buttons sit at a fixed inset.

// ---------------------------------------------------------------- chrome environment
function chromeEnvTexture(THREE) {
  if (!hasDom()) return null;
  const W = 256, H = 128;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#f4f6f8');
  grad.addColorStop(0.42, '#c9ced4');
  grad.addColorStop(0.5, '#8d939a');
  grad.addColorStop(0.56, '#4a4d52');
  grad.addColorStop(1, '#2a2622');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // bright window streaks
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.fillRect(30, 18, 34, 40);
  g.fillRect(150, 22, 26, 34);
  g.fillStyle = 'rgba(255,236,210,0.6)';
  g.fillRect(200, 30, 18, 26);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Flat chrome spider leg: slim rounded-rectangle profile, swept along a slightly
// downward-angled path from the hub to a floor tip. No caster wheels.
function spiderLegGeometry(THREE, length, w0, w1, thick) {
  const shape = new THREE.Shape();
  const rr = thick * 0.45;
  const hw = w0 / 2, ht = thick / 2;
  shape.moveTo(-hw + rr, -ht);
  shape.lineTo(hw - rr, -ht);
  shape.quadraticCurveTo(hw, -ht, hw, -ht + rr);
  shape.lineTo(hw, ht - rr);
  shape.quadraticCurveTo(hw, ht, hw - rr, ht);
  shape.lineTo(-hw + rr, ht);
  shape.quadraticCurveTo(-hw, ht, -hw, ht - rr);
  shape.lineTo(-hw, -ht + rr);
  shape.quadraticCurveTo(-hw, -ht, -hw + rr, -ht);
  const path = new THREE.LineCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, length),
  );
  const geo = new THREE.ExtrudeGeometry(shape, { extrudePath: path, steps: 6, bevelEnabled: false });
  // taper toward the tip
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, z / length));
    const k = 1 - (1 - w1 / w0) * t;
    pos.setX(i, pos.getX(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// Low-frequency vertical corduroy stripes: wide, soft wales in dark charcoal slate.
function createLowFrequencyCorduroyTexture(THREE) {
  if (!hasDom()) return null;
  const W = 256, H = 64;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const ribs = 8; // wide wales across one 0.13 m tile, about 16 mm each
  const pitch = W / ribs;
  const base = [58, 66, 68];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (x % pitch) / pitch;
      const crown = Math.pow(Math.sin(Math.PI * u), 0.7);
      const shade = 0.72 + 0.34 * crown;
      const i = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) img.data[i + k] = Math.max(0, Math.min(255, base[k] * shade + (k === 1 ? 1.5 * crown : 0)));
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = canvasTex(THREE, c, { srgb: true });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

// Straight vertical corduroy ribs painted as vertex colours from local X only.
function applyStraightCorduroyColors(THREE, geo, { pitch = 0.022, segments = 6 } = {}) {
  // Subdivide so the wide, soft ribs are sampled smoothly across the cushions.
  // The pillow cushions are already densely tessellated (96 x 64), and subdividing a
  // non-indexed copy would flatten the smooth shading, so colour the vertices directly.
  const g = geo;
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const dark = new THREE.Color('#2c3335');
  const light = new THREE.Color('#4a5456');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / pitch;
    const crown = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * u), 0.8);
    c.copy(dark).lerp(light, crown);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Return the subdivided geometry itself: copying it back onto the indexed pillow
  // geometry would keep the old index and scramble the triangles.
  return g;
}

function subdivideOnce(THREE, geo) {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const pos = src.attributes.position;
  const out = [];
  const mid = (a, b, o) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let i = 0; i < pos.count; i += 3) {
    const a = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const b = [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)];
    const c = [pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)];
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    for (const v of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) out.push(v[0], v[1], v[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- chair
export function createDyvlingeChair(THREE) {
  const group = new THREE.Group();
  group.name = 'dyvlinge-chair';

  // Clean matte dark-charcoal corduroy: low-frequency vertical stripes via box-projected
  // UVs. No triplanar shader and no normal/bump maps, so the ribs stay straight and do
  // not alias into moire swirls.
  // Stripes come from vertex colours keyed only on local X, so they run straight and
  // vertical on every face and never bend into contour swirls around the tufts.
  const fabric = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
  });

  const env = chromeEnvTexture(THREE);
  const chrome = new THREE.MeshPhysicalMaterial({
    color: '#f2f4f6',
    metalness: 1.0,
    roughness: 0.08,
    envMap: env,
    envMapIntensity: 1.25,
    clearcoat: 0.4,
    clearcoatRoughness: 0.08,
  });
  const matteBlack = new THREE.MeshStandardMaterial({ color: '#161719', roughness: 0.62, metalness: 0.25 });
  const buttonMat = new THREE.MeshStandardMaterial({ color: '#3d4647', roughness: 0.9 });

  const addMesh = (parent, geo, mat, name) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---- dimensions (metres)
  const SEAT_W = 0.63, SEAT_D = 0.70, SEAT_T = 0.15;
  const BACK_W = 0.63, BACK_H = 0.46, BACK_T = 0.14;
  const seatBottom = 0.215;
  const seatCentreY = seatBottom + SEAT_T / 2;

  const swivel = new THREE.Group(); // everything above the base that rotates
  swivel.name = 'dyvlinge-swivel';
  group.add(swivel);

  // ---- seat cushion
  const seatGeo = pillowGeometry(THREE, SEAT_W, SEAT_T, SEAT_D, { e: 0.40, segU: 96, segV: 64 });
  const sx = 0.135, szFront = 0.15, szBack = -0.12;
  const seatTufts = [[-sx, szFront], [sx, szFront], [-sx, szBack], [sx, szBack]];
  tuftGeometry(seatGeo, seatTufts, 'y', { radius: 0.095, depth: 0.04 });
  const seatCord = applyStraightCorduroyColors(THREE, seatGeo);
  const seat = addMesh(swivel, seatCord, fabric, 'dyvlinge-seat');
  seat.position.set(0, seatCentreY, 0.025);
  seat.rotation.x = -0.045; // slightly sloped back toward the backrest

  // seat tuft buttons (fabric-covered), placed inside the dimples
  const btnGeo = new THREE.SphereGeometry(0.017, 20, 12);
  for (const [bx, bz] of seatTufts) {
    const b = addMesh(seat, btnGeo, buttonMat, 'dyvlinge-seat-button');
    b.scale.set(1, 0.55, 1);
    b.position.set(bx, SEAT_T / 2 - 0.04 + 0.006, bz);
  }

  // ---- backrest cushion
  const backGeo = pillowGeometry(THREE, BACK_W, BACK_H, BACK_T, { e: 0.38, segU: 96, segV: 64 });
  const bxo = 0.135;
  const backTufts = [[-bxo, 0.075], [bxo, 0.075], [-bxo, -0.085], [bxo, -0.085]];
  tuftGeometry(backGeo, backTufts, 'z', { radius: 0.095, depth: 0.04 });
  const backCord = applyStraightCorduroyColors(THREE, backGeo);
  const backPivot = new THREE.Group();
  backPivot.name = 'dyvlinge-back-pivot';
  swivel.add(backPivot);
  const back = addMesh(backPivot, backCord, fabric, 'dyvlinge-back');
  // place so the top of the backrest reaches ~0.68 m and leans comfortably backward
  backPivot.position.set(0, 0.455, -0.255);
  backPivot.rotation.x = -0.20;
  for (const [tx, ty] of backTufts) {
    const b = addMesh(back, btnGeo, buttonMat, 'dyvlinge-back-button');
    b.scale.set(1, 1, 0.55);
    b.position.set(tx, ty, BACK_T / 2 - 0.04 + 0.006);
  }

  // ---- matte-black under-seat swivel housing
  const housing = addMesh(swivel, new THREE.CylinderGeometry(0.085, 0.095, 0.05, 32), matteBlack, 'dyvlinge-swivel-housing');
  housing.position.y = seatBottom - 0.02;
  const plate = addMesh(swivel, new THREE.CylinderGeometry(0.13, 0.13, 0.012, 32), matteBlack, 'dyvlinge-swivel-plate');
  plate.position.y = seatBottom - 0.004;
  const collar = addMesh(group, new THREE.CylinderGeometry(0.036, 0.04, 0.05, 28), matteBlack, 'dyvlinge-column-collar');
  collar.position.y = seatBottom - 0.055;

  // ---- 5-leg polished chrome star base
  const base = new THREE.Group();
  base.name = 'dyvlinge-chrome-base';
  group.add(base);
  const hubTop = 0.135;
  const column = addMesh(base, new THREE.CylinderGeometry(0.024, 0.026, hubTop - 0.035, 32), chrome, 'dyvlinge-chrome-column');
  column.position.y = (hubTop + 0.035) / 2;
  const hub = addMesh(base, new THREE.CylinderGeometry(0.046, 0.05, 0.05, 32), chrome, 'dyvlinge-chrome-hub');
  hub.position.y = 0.058;

  const LEG_LEN = 0.34;
  const legGeo = spiderLegGeometry(THREE, LEG_LEN, 0.034, 0.024, 0.017);
  const tipY = 0.0085;
  const rootY = 0.066;
  const drop = Math.asin(Math.min(1, (rootY - tipY) / LEG_LEN));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI; // one leg points straight back (-Z)
    const pivot = new THREE.Group();
    pivot.rotation.y = a;
    base.add(pivot);
    const leg = addMesh(pivot, legGeo, chrome, 'dyvlinge-chrome-leg-' + (i + 1));
    leg.position.set(0, rootY, 0.03);
    leg.rotation.x = drop; // tip goes down toward the floor
    const tip = addMesh(pivot, new THREE.SphereGeometry(0.012, 16, 10), chrome, 'dyvlinge-leg-tip-' + (i + 1));
    tip.scale.set(1, 0.7, 1);
    const tz = 0.03 + Math.cos(drop) * LEG_LEN;
    tip.position.set(0, tipY, tz);
    // small black glide pad under each tip
    const pad = addMesh(pivot, new THREE.CylinderGeometry(0.011, 0.011, 0.004, 14), matteBlack, 'dyvlinge-leg-glide-' + (i + 1));
    pad.position.set(0, 0.002, tz);
  }

  group.userData.swivel = swivel;
  group.userData.units = 'metres';
  group.userData.dimensionsM = { w: 0.63, d: 0.75, h: 0.68 };
  return group;
}

// ---------------------------------------------------------------- rug
// Distressed vintage rug: mottled navy, charcoal, warm cream and muted rust,
// faded central medallion with corner echoes, finished with a dark-navy serged border.
export function createVintageRugCanvas(width = 2048, depth = 2048, seed = 77) {
  if (!hasDom()) return null;
  const W = width, H = depth;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const r = rng(seed);
  const S = Math.min(W, H); // feature scale

  // base: deep navy-charcoal
  g.fillStyle = '#3a3f4c';
  g.fillRect(0, 0, W, H);

  const PAL = {
    navy: ['#1d2740', '#26324f', '#2d3a58', '#1a2236'],
    charcoal: ['#2a2b30', '#34353a', '#3d3e43', '#222327'],
    cream: ['#d9cfbb', '#cfc3ab', '#e2d9c7', '#bfb39c', '#c8bba3'],
    rust: ['#9a5a45', '#8b4f3c', '#a6674f', '#7c4636'],
    grey: ['#8b8882', '#77756f', '#9a958c'],
  };
  const pick = (arr) => arr[Math.floor(r() * arr.length)];

  // large soft mottled blotches (distressed over-dyed look)
  for (let i = 0; i < 900; i++) {
    const x = r() * W, y = r() * H;
    const rad = S * (0.02 + r() * 0.07);
    const pool = r();
    const col = pool < 0.34 ? pick(PAL.navy) : pool < 0.62 ? pick(PAL.charcoal) : pool < 0.86 ? pick(PAL.cream) : pick(PAL.rust);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, col);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.18 + r() * 0.28;
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  // faded ornamental field: diamond lattice of small floral motifs
  const cell = S * 0.085;
  const motif = (x, y, s, alpha) => {
    g.save();
    g.translate(x, y);
    g.rotate(r() * 0.3 - 0.15);
    g.globalAlpha = alpha;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      g.fillStyle = r() < 0.7 ? pick(PAL.cream) : pick(PAL.rust);
      g.beginPath();
      g.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.32, s * 0.16, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = pick(PAL.rust);
    g.beginPath(); g.arc(0, 0, s * 0.2, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  let row = 0;
  for (let y = cell * 0.5; y < H; y += cell * 0.866, row++) {
    for (let x = (row % 2) * cell * 0.5; x < W + cell; x += cell) {
      motif(x + (r() - 0.5) * cell * 0.12, y + (r() - 0.5) * cell * 0.12, cell * 0.42, 0.22 + r() * 0.22);
    }
  }

  // central medallion (faded)
  const medallion = (cx, cy, s, alpha) => {
    g.save();
    g.translate(cx, cy);
    g.globalAlpha = alpha;
    for (let ring = 4; ring >= 1; ring--) {
      const rr = s * ring / 4;
      g.fillStyle = ring % 2 ? pick(PAL.cream) : pick(PAL.navy);
      g.beginPath();
      const lobes = 12;
      for (let k = 0; k <= lobes * 8; k++) {
        const a = (k / (lobes * 8)) * Math.PI * 2;
        const rad = rr * (1 + 0.12 * Math.cos(a * lobes));
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad * 1.25;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
    }
    g.fillStyle = pick(PAL.rust);
    g.beginPath(); g.ellipse(0, 0, s * 0.16, s * 0.2, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  medallion(W / 2, H / 2, S * 0.2, 0.42);
  // corner spandrels
  for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]]) medallion(cx, cy, S * 0.2, 0.32);

  // heavy speckle: the "distressed / worn" look from the photos
  const speckles = Math.floor((W * H) / 38);
  for (let i = 0; i < speckles; i++) {
    const x = r() * W, y = r() * H;
    const p = r();
    let col;
    if (p < 0.30) col = pick(PAL.cream);
    else if (p < 0.52) col = pick(PAL.navy);
    else if (p < 0.72) col = pick(PAL.charcoal);
    else if (p < 0.86) col = pick(PAL.rust);
    else col = pick(PAL.grey);
    g.globalAlpha = 0.35 + r() * 0.55;
    g.fillStyle = col;
    const w = 1 + r() * S * 0.0045, h = 1 + r() * S * 0.003;
    g.fillRect(x, y, w, h);
  }
  g.globalAlpha = 1;

  // worn patches: lighter faded areas
  for (let i = 0; i < 40; i++) {
    const x = r() * W, y = r() * H;
    const rad = S * (0.03 + r() * 0.08);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(214,205,186,0.16)');
    grd.addColorStop(1, 'rgba(214,205,186,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }

  // fine woven thread texture
  g.globalAlpha = 0.07;
  g.fillStyle = '#000';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  g.fillStyle = '#fff';
  for (let x = 0; x < W; x += 3) g.fillRect(x, 0, 1, H);
  g.globalAlpha = 1;

  // dark-navy serged border trim around all four edges, with visible overlock stitches
  const border = Math.max(6, Math.round(S * 0.022));
  g.fillStyle = '#141c33';
  g.fillRect(0, 0, W, border);
  g.fillRect(0, H - border, W, border);
  g.fillRect(0, 0, border, H);
  g.fillRect(W - border, 0, border, H);
  g.strokeStyle = 'rgba(120,130,160,0.35)';
  g.lineWidth = Math.max(1, border * 0.08);
  const stitch = Math.max(3, border * 0.32);
  g.beginPath();
  for (let x = 0; x < W; x += stitch) {
    g.moveTo(x, border * 0.15); g.lineTo(x + stitch * 0.6, border * 0.85);
    g.moveTo(x, H - border * 0.85); g.lineTo(x + stitch * 0.6, H - border * 0.15);
  }
  for (let y = 0; y < H; y += stitch) {
    g.moveTo(border * 0.15, y); g.lineTo(border * 0.85, y + stitch * 0.6);
    g.moveTo(W - border * 0.85, y); g.lineTo(W - border * 0.15, y + stitch * 0.6);
  }
  g.stroke();
  // thin inner lip where the binding meets the field
  g.strokeStyle = 'rgba(10,14,28,0.8)';
  g.lineWidth = Math.max(1.5, border * 0.12);
  g.strokeRect(border, border, W - border * 2, H - border * 2);
  return c;
}

export function createVintageAreaRug(THREE, width = 2.0, depth = 2.9) {
  const group = new THREE.Group();
  group.name = 'vintage-area-rug';
  const aspect = depth / width;
  const isMob = typeof window !== "undefined" && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 820);
  const maxTex = isMob ? 512 : 1024;
  const texW = Math.min(maxTex, aspect >= 1 ? Math.max(256, Math.round(maxTex / aspect)) : maxTex);
  const texH = Math.min(maxTex, aspect >= 1 ? maxTex : Math.max(256, Math.round(maxTex * aspect)));
  const canvas = createVintageRugCanvas(texW, texH);
  const map = canvas ? canvasTex(THREE, canvas, { srgb: true }) : null;
  const thick = 0.008;
  const mat = new THREE.MeshStandardMaterial({ map, color: map ? '#ffffff' : '#2a3040', roughness: 0.96, metalness: 0 });
  const side = new THREE.MeshStandardMaterial({ color: '#141c33', roughness: 0.95 });
  const geo = new THREE.BoxGeometry(width, thick, depth);
  // BoxGeometry material order: +x, -x, +y, -y, +z, -z
  const rug = new THREE.Mesh(geo, [side, side, mat, side, side, side]);
  rug.name = 'vintage-area-rug-body';
  rug.position.y = thick / 2;
  rug.receiveShadow = true;
  rug.castShadow = false;
  group.add(rug);
  group.userData.rug = rug;
  group.userData.size = { width, depth, thickness: thick };
  return group;
}

export default createDyvlingeChair;
