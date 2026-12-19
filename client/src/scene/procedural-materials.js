// Procedural PBR texture and material library for the listening room.
// Every texture is drawn once per key and memoized, so repeated builds (device
// previews, hot reloads, remounts) reuse the same GPU upload instead of
// redrawing canvases. Cached textures are tagged shared so disposal helpers
// never free them while another view may still use them.
import * as THREE from "three";

const cache = new Map();
const tmpScale = new THREE.Vector3();
const shared = new Set();

function markShared(tex) {
  tex.userData.proceduralShared = true;
  shared.add(tex);
  return tex;
}

export function isSharedTexture(tex) {
  return Boolean(tex && (shared.has(tex) || tex.userData?.proceduralShared || tex.userData?.shared));
}

function memo(key, build) {
  const hit = cache.get(key);
  if (hit) return hit;
  const value = build();
  cache.set(key, value);
  return value;
}

export function proceduralCacheStats() {
  return { entries: cache.size, sharedTextures: shared.size };
}

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// Tileable value noise: lattice wraps at period px, py so edges match.
function lattice(seed, px, py) {
  const r = rng(seed);
  const g = new Float32Array(px * py);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px;
    const y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
    const a = g[y0 * px + x0], b = g[y0 * px + x1], c = g[y1 * px + x0], d = g[y1 * px + x1];
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };
}

function fbmFactory(seed, baseX, baseY, octaves = 4) {
  const layers = [];
  for (let o = 0; o < octaves; o++) {
    const px = baseX * 2 ** o, py = baseY * 2 ** o;
    layers.push({ n: lattice(seed + o * 101, px, py), px, py, amp: 0.5 ** o });
  }
  const norm = layers.reduce((s, l) => s + l.amp, 0);
  return (u, v) => {
    let s = 0;
    for (const l of layers) s += l.n(u * l.px, v * l.py) * l.amp;
    return s / norm;
  };
}

function dataTexture(canvas, { repeat = [1, 1], anisotropy = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return markShared(t);
}

function colorTexture(canvas, opts = {}) {
  const t = dataTexture(canvas, opts);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function heightCanvas(size, fn) {
  const c = makeCanvas(size, size);
  const g = c.getContext("2d");
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = Math.max(0, Math.min(1, fn(x / size, y / size, x, y)));
      const v = Math.round(h * 255);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Sobel conversion from a tileable height canvas to a tangent-space normal map.
function normalFromHeight(height, strength) {
  const size = height.width;
  const src = height.getContext("2d").getImageData(0, 0, size, size).data;
  const out = makeCanvas(size, size);
  const g = out.getContext("2d");
  const img = g.createImageData(size, size);
  const h = (x, y) => src[((((y % size) + size) % size) * size + (((x % size) + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      let nx = -dx * strength, ny = -dy * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      img.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return out;
}

// ---------------------------------------------------------------- wood

const WOOD = {
  walnut: { light: [118, 76, 48], mid: [84, 52, 32], dark: [46, 27, 16], pore: [30, 17, 10], roughLo: 0.62, roughHi: 0.96 },
  oak: { light: [222, 184, 132], mid: [196, 150, 96], dark: [150, 106, 60], pore: [112, 74, 38], roughLo: 0.7, roughHi: 0.98 },
  birch: { light: [238, 216, 176], mid: [224, 196, 150], dark: [190, 156, 106], pore: [160, 126, 80], roughLo: 0.74, roughHi: 1.0 },
};

// Grain runs along V. Returns { tone 0..1 (0 = dark latewood), pore 0..1 }.
function woodField(kind, seed) {
  const warp = fbmFactory(seed, 3, 2, 4);
  const fine = fbmFactory(seed + 17, 48, 3, 3);
  const rings = kind === "walnut" ? 11 : 16;
  const pores = lattice(seed + 53, 90, 220);
  return (u, v) => {
    const w = (warp(u, v) - 0.5) * 0.9 + (fine(u, v) - 0.5) * 0.18;
    const ring = 0.5 + 0.5 * Math.sin((u * rings + w * 3.2) * Math.PI * 2);
    const late = Math.pow(ring, kind === "walnut" ? 2.2 : 3.0);
    const streak = fine(u * 1.0, v);
    const pore = pores(u * 90, v * 220) > 0.8 ? 1 : 0;
    const tone = Math.max(0, Math.min(1, 1 - late * 0.85 - (1 - streak) * 0.15));
    return { tone, pore };
  };
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function woodTextures(kind = "walnut", { size = 512, seed = 11 } = {}) {
  return memo("wood:" + kind + ":" + size + ":" + seed, () => {
    const pal = WOOD[kind] || WOOD.walnut;
    const field = woodField(kind, seed);
    const color = makeCanvas(size, size);
    const cg = color.getContext("2d");
    const cimg = cg.createImageData(size, size);
    const roughVals = new Float32Array(size * size);
    const heightVals = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const { tone, pore } = field(x / size, y / size);
        let rgb = tone > 0.5 ? mix(pal.mid, pal.light, (tone - 0.5) * 2) : mix(pal.dark, pal.mid, tone * 2);
        if (pore) rgb = mix(rgb, pal.pore, 0.55);
        const i = (y * size + x) * 4;
        cimg.data[i] = rgb[0]; cimg.data[i + 1] = rgb[1]; cimg.data[i + 2] = rgb[2]; cimg.data[i + 3] = 255;
        // Latewood and open pores are slightly rougher and sit a touch lower.
        roughVals[y * size + x] = pal.roughLo + (1 - tone) * (pal.roughHi - pal.roughLo) * 0.7 + pore * 0.12;
        heightVals[y * size + x] = 0.55 + tone * 0.3 - pore * 0.35;
      }
    }
    cg.putImageData(cimg, 0, 0);
    const rough = heightCanvas(size, (u, v, x, y) => roughVals[y * size + x]);
    const height = heightCanvas(size, (u, v, x, y) => heightVals[y * size + x]);
    return {
      map: colorTexture(color),
      roughnessMap: dataTexture(rough),
      bumpMap: dataTexture(height),
      normalMap: dataTexture(normalFromHeight(height, kind === "walnut" ? 1.4 : 1.1)),
    };
  });
}

// ---------------------------------------------------------------- fabric

// Plain / linen weave height: alternating warp and weft threads with slubs.
function weaveField(seed, threads, slub) {
  const jitter = fbmFactory(seed, 6, 6, 3);
  const slubs = lattice(seed + 9, threads, threads);
  return (u, v) => {
    const ju = u + (jitter(u, v) - 0.5) * 0.004;
    const jv = v + (jitter(v, u) - 0.5) * 0.004;
    const tu = ju * threads, tv = jv * threads;
    const cu = Math.floor(tu), cv = Math.floor(tv);
    const warpOver = ((cu + cv) & 1) === 0;
    const pu = Math.abs((tu - cu) - 0.5) * 2; // 0 center of thread, 1 gap
    const pv = Math.abs((tv - cv) - 0.5) * 2;
    const round = (p) => Math.sqrt(Math.max(0, 1 - p * p));
    const top = warpOver ? round(pu) : round(pv);
    const under = warpOver ? round(pv) : round(pu);
    const gap = Math.min(pu, pv) > 0.82 ? 0.25 : 0;
    const s = (slubs(cu, cv) - 0.5) * slub;
    return 0.35 + top * 0.45 + under * 0.12 - gap + s;
  };
}

function weaveSet(key, seed, threads, slub, strength, roughBase, roughVar, size) {
  return memo(key, () => {
    const field = weaveField(seed, threads, slub);
    const height = heightCanvas(size, field);
    const rough = heightCanvas(size, (u, v) => roughBase + (1 - field(u, v)) * roughVar);
    return {
      normalMap: dataTexture(normalFromHeight(height, strength)),
      bumpMap: dataTexture(height),
      roughnessMap: dataTexture(rough),
    };
  });
}

export function linenTextures({ size = 512 } = {}) {
  return weaveSet("linen:" + size, 71, 96, 0.12, 1.6, 0.82, 0.18, size);
}

export function beddingTextures({ size = 512 } = {}) {
  return weaveSet("bedding:" + size, 23, 128, 0.06, 1.1, 0.86, 0.14, size);
}

export function rugWeaveTextures({ size = 512 } = {}) {
  // Chunky looped pile: coarser threads plus tuft noise.
  return memo("rug:" + size, () => {
    const weave = weaveField(41, 56, 0.2);
    const tuft = fbmFactory(5, 40, 40, 3);
    const field = (u, v) => weave(u, v) * 0.7 + tuft(u, v) * 0.3;
    const height = heightCanvas(size, field);
    const rough = heightCanvas(size, (u, v) => 0.88 + (1 - field(u, v)) * 0.12);
    return {
      normalMap: dataTexture(normalFromHeight(height, 2.2)),
      bumpMap: dataTexture(height),
      roughnessMap: dataTexture(rough),
    };
  });
}

// ---------------------------------------------------------------- metals

function brushedField(seed, vertical) {
  const streak = fbmFactory(seed, vertical ? 160 : 2, vertical ? 2 : 160, 3);
  const micro = lattice(seed + 3, vertical ? 256 : 4, vertical ? 4 : 256);
  return (u, v) => streak(u, v) * 0.75 + micro(u * (vertical ? 256 : 4), v * (vertical ? 4 : 256)) * 0.25;
}

function metalSet(key, field, roughLo, roughHi, strength, size, tint) {
  return memo(key, () => {
    const rough = heightCanvas(size, (u, v) => roughLo + field(u, v) * (roughHi - roughLo));
    const height = heightCanvas(size, (u, v) => 0.5 + (field(u, v) - 0.5) * 0.5);
    const color = makeCanvas(size, size);
    const g = color.getContext("2d");
    const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const f = field(x / size, y / size);
        const i = (y * size + x) * 4;
        for (let k = 0; k < 3; k++) img.data[i + k] = Math.round(tint[k] * (0.9 + f * 0.1));
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return {
      map: colorTexture(color),
      roughnessMap: dataTexture(rough),
      normalMap: dataTexture(normalFromHeight(height, strength)),
    };
  });
}

export function brushedMetalTextures({ size = 512, vertical = false, stainless = false } = {}) {
  const tint = stainless ? [214, 218, 222] : [200, 204, 208];
  return metalSet("brushed:" + size + ":" + vertical + ":" + stainless, brushedField(stainless ? 131 : 97, vertical), 0.22, 0.62, 0.35, size, tint);
}

export function anodizedBlackTextures({ size = 512 } = {}) {
  return memo("anodized:" + size, () => {
    const grain = fbmFactory(211, 64, 64, 3);
    const bead = lattice(307, 220, 220);
    const field = (u, v) => grain(u, v) * 0.6 + bead(u * 220, v * 220) * 0.4;
    const rough = heightCanvas(size, (u, v) => 0.7 + field(u, v) * 0.3);
    const height = heightCanvas(size, field);
    const color = makeCanvas(size, size);
    const g = color.getContext("2d");
    const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const f = field(x / size, y / size);
        const i = (y * size + x) * 4;
        const v0 = Math.round(26 + f * 10);
        img.data[i] = v0; img.data[i + 1] = v0; img.data[i + 2] = v0 + 2; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return {
      map: colorTexture(color),
      roughnessMap: dataTexture(rough),
      normalMap: dataTexture(normalFromHeight(height, 0.5)),
    };
  });
}

// ---------------------------------------------------------------- material factories

export function createWoodMaterial(kind = "walnut", params = {}) {
  const t = woodTextures(kind, params);
  return new THREE.MeshStandardMaterial({
    map: t.map,
    roughnessMap: t.roughnessMap,
    normalMap: t.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 1,
    metalness: 0.02,
    ...params.material,
  });
}

export function createFabricMaterial(kind = "linen", params = {}) {
  const t = kind === "rug" ? rugWeaveTextures(params) : kind === "bedding" ? beddingTextures(params) : linenTextures(params);
  return new THREE.MeshStandardMaterial({
    color: params.color ?? "#d8d0c2",
    normalMap: t.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: t.roughnessMap,
    roughness: 1,
    metalness: 0,
    ...params.material,
  });
}

export function createMetalMaterial(kind = "brushed", params = {}) {
  if (kind === "anodized") {
    const t = anodizedBlackTextures(params);
    return new THREE.MeshStandardMaterial({ color: params.color ?? "#1c1d20", roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.15, 0.15), roughness: 1, metalness: 0.35, ...params.material });
  }
  const t = brushedMetalTextures({ ...params, stainless: kind === "stainless" });
  return new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.2, 0.2), roughness: 1, metalness: 0.9, ...params.material });
}

// ---------------------------------------------------------------- room enhancer

// Repeat a shared detail texture independently of the cached original.
function detailClone(tex, repeat, source) {
  const key = "clone:" + tex.uuid + ":" + repeat[0] + ":" + repeat[1] + ":" + (source ? source.uuid : "-");
  return memo(key, () => {
    const c = tex.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    if (source) {
      c.repeat.copy(source.repeat);
      c.offset.copy(source.offset);
      c.rotation = source.rotation;
      c.center.copy(source.center);
      c.repeat.multiply(new THREE.Vector2(repeat[0], repeat[1]));
    } else {
      c.repeat.set(repeat[0], repeat[1]);
    }
    c.generateMipmaps = true;
    c.minFilter = THREE.LinearMipmapLinearFilter;
    c.magFilter = THREE.LinearFilter;
    c.needsUpdate = true;
    return markShared(c);
  });
}

function ancestry(obj) {
  const names = [];
  for (let n = obj; n; n = n.parent) if (n.name) names.push(n.name);
  return names;
}

function luminance(color) {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
}

const BEDDING = /^(bed-duvet|bed-duvet-drape|bed-duvet-foot|bed-pillow|bed-mattress)$/;
const RUG = /(^|-)rug$|rug-/;
const CURTAIN = /curtain/i;
const WALNUT = /^(bed-base|bed-platform-top|bed-headboard)$/;
const LIGHT_WOOD = /^(crate-bottom|crate-back|crate-side-right|crate-front|crate-slat-left|stool-step|stool-top|hardwood-floor)$/;
const KLIPSCH = /^(leftSatellite|rightSatellite|subwoofer|klipsch-promedia-heritage-21)$/;

function classify(mesh, mat) {
  const names = ancestry(mesh);
  if (names.some((n) => /lounge-chair|dyvlinge/i.test(n))) return null;
  const self = mesh.name || "";
  if (names.some((n) => BEDDING.test(n))) return { kind: "bedding" };
  if (names.some((n) => RUG.test(n))) return { kind: "rug" };
  if (names.some((n) => CURTAIN.test(n)) && !/duvet/.test(self)) return { kind: "linen" };
  if (names.some((n) => WALNUT.test(n))) return { kind: "walnut-detail" };
  if (names.some((n) => LIGHT_WOOD.test(n)) && mat.map) return { kind: "oak-detail" };
  if ((names.includes("pike-main-desk") || names.includes("room-desk")) && mat.map && mat.metalness < 0.2) return { kind: "walnut-detail" };
  if (names.some((n) => KLIPSCH.test(n)) && mat.map && mat.metalness < 0.2 && mat.roughness < 0.7) return { kind: "walnut-detail" };
  // Brushed aluminum and stainless only: skip warm metals such as brass and gold.
  const c = mat.color;
  const neutral = c ? c.r - c.b < 0.08 : false;
  if (mat.metalness >= 0.6 && mat.roughness >= 0.18 && mat.roughness <= 0.5 && !mat.roughnessMap && neutral) return { kind: "brushed" };
  if (!mat.map && mat.metalness >= 0.04 && mat.metalness <= 0.3 && luminance(mat.color) < 0.03 && mat.roughness >= 0.3 && mat.roughness <= 0.8 && !mat.transparent) return { kind: "anodized" };
  return null;
}

/**
 * Adds cached procedural detail (normal, roughness, bump) to room surfaces in place.
 * Keeps every authored color map and tint, clones shared materials once per
 * material and repeat setting, and is idempotent (safe to call twice).
 */
export function enhanceRoomMaterials(root, options = {}) {
  const size = options.size ?? 512;
  const clones = new Map();
  const stats = { bedding: 0, rug: 0, linen: 0, walnut: 0, oak: 0, brushed: 0, anodized: 0 };
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const mesh = obj;
    if (!mesh.isMesh || !mesh.material) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = list.map((mat) => {
      if (!mat || !(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) return mat;
      if (mat.userData.proceduralEnhanced) return mat;
      const hit = classify(mesh, mat);
      if (!hit) return mat;
      // Box and plane UVs are 0..1 per face, so detail density follows face size.
      // Face size in world units, so extruded cabinets and scaled mm models count too.
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox;
      const ws = mesh.getWorldScale(tmpScale);
      const faceMax = bb ? Math.max((bb.max.x - bb.min.x) * ws.x, (bb.max.y - bb.min.y) * ws.y, (bb.max.z - bb.min.z) * ws.z) : 0.5;
      const density = hit.kind === "bedding" || hit.kind === "linen" ? 7 : hit.kind === "rug" ? 5 : 1.6;
      const rep = Math.max(1, Math.round(Math.min(8, faceMax * density)));
      const key = mat.uuid + ":" + hit.kind + ":" + rep;
      let clone = clones.get(key);
      if (!clone) {
        clone = mat.clone();
        applyDetail(clone, hit.kind, rep, size);
        clone.userData.proceduralEnhanced = hit.kind;
        clones.set(key, clone);
      }
      stats[hit.kind === "walnut-detail" ? "walnut" : hit.kind === "oak-detail" ? "oak" : hit.kind]++;
      return clone;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
  return stats;
}

function applyDetail(mat, kind, rep, size) {
  const repeat = [rep, rep];
  if (kind === "bedding" || kind === "linen" || kind === "rug") {
    const t = kind === "rug" ? rugWeaveTextures({ size }) : kind === "bedding" ? beddingTextures({ size }) : linenTextures({ size });
    if (!mat.normalMap) {
      mat.normalMap = detailClone(t.normalMap, repeat, mat.map);
      const s = kind === "rug" ? 0.7 : 0.45;
      mat.normalScale = new THREE.Vector2(s, s);
    }
    if (!mat.roughnessMap) {
      mat.roughnessMap = detailClone(t.roughnessMap, repeat, mat.map);
      mat.roughness = Math.min(1, Math.max(mat.roughness, 0.95));
    }
    if (mat.metalness > 0.05) mat.metalness = 0;
  } else if (kind === "walnut-detail" || kind === "oak-detail") {
    const t = woodTextures(kind === "walnut-detail" ? "walnut" : "oak", { size });
    if (!mat.normalMap && !mat.bumpMap) {
      mat.bumpMap = detailClone(t.bumpMap, repeat, mat.map);
      mat.bumpScale = kind === "walnut-detail" ? 0.0016 : 0.0012;
    }
    if (!mat.roughnessMap) {
      mat.roughnessMap = detailClone(t.roughnessMap, repeat, mat.map);
      mat.roughness = Math.min(1, mat.roughness + 0.25);
    }
  } else if (kind === "brushed") {
    const t = brushedMetalTextures({ size, stainless: true });
    mat.roughnessMap = detailClone(t.roughnessMap, repeat, mat.map);
    if (!mat.normalMap) {
      mat.normalMap = detailClone(t.normalMap, repeat, mat.map);
      mat.normalScale = new THREE.Vector2(0.12, 0.12);
    }
  } else if (kind === "anodized") {
    const t = anodizedBlackTextures({ size });
    mat.roughnessMap = detailClone(t.roughnessMap, repeat, null);
    if (!mat.normalMap) {
      mat.normalMap = detailClone(t.normalMap, repeat, null);
      mat.normalScale = new THREE.Vector2(0.08, 0.08);
    }
  }
  mat.needsUpdate = true;
}

/** Frees cached procedural textures. Only call when no scene uses them. */
export function disposeProceduralCache() {
  for (const tex of shared) tex.dispose();
  shared.clear();
  cache.clear();
}
