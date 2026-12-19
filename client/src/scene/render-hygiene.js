// Renderer setup and GPU memory hygiene helpers for the media shelf scenes.
import * as THREE from "three";
import { isSharedTexture } from "./procedural-materials.js";

/**
 * Adaptive pixel ratio. Desktop caps at 2, phones and coarse pointers cap at
 * 1.5, and very small or low-memory devices cap at 1.25 to keep fill rate sane.
 */
export function adaptivePixelRatio(options = {}) {
  if (typeof window === "undefined") return 1;
  const dpr = window.devicePixelRatio || 1;
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const mobile = options.mobile ?? (coarse || Math.min(window.innerWidth, window.innerHeight) < 720);
  const mem = navigator.deviceMemory;
  let cap = mobile ? 1.5 : 2;
  if (mobile && typeof mem === "number" && mem <= 3) cap = 1.25;
  return Math.max(1, Math.min(dpr, cap));
}

/**
 * Color management, tone mapping, and shadow map defaults.
 * Shadows are only switched on when options.shadows is true, because the room
 * currently uses blob shadows and calmTextures turns mesh shadows off.
 */
export function configureRenderer(gl, options = {}) {
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = options.exposure ?? 1.08;
  if (options.shadows) {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.shadowMap.autoUpdate = true;
  } else if (options.shadows === false) {
    gl.shadowMap.enabled = false;
  }
  const pr = options.pixelRatio ?? adaptivePixelRatio({ mobile: options.mobile });
  gl.setPixelRatio(pr);
  return pr;
}

/** Crisp shadow camera defaults for a directional or spot light. */
export function configureShadowLight(light, options = {}) {
  if (!light || !light.shadow) return light;
  const size = options.mapSize ?? 2048;
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.bias = options.bias ?? -0.0004;
  light.shadow.normalBias = options.normalBias ?? 0.02;
  light.shadow.radius = options.radius ?? 3;
  const cam = light.shadow.camera;
  if (cam && cam.isOrthographicCamera && options.extent) {
    const e = options.extent;
    cam.left = -e; cam.right = e; cam.top = e; cam.bottom = -e;
    cam.near = options.near ?? 0.5;
    cam.far = options.far ?? 30;
    cam.updateProjectionMatrix();
  }
  return light;
}

const MAP_KEYS = ["map", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap", "aoMap", "bumpMap", "lightMap", "displacementMap", "envMap", "specularMap", "gradientMap", "matcap"];

/**
 * Disposes geometries, materials, skeletons, and non-shared textures under root.
 * Textures tagged shared (procedural cache, module-level caches) are kept.
 * Safe to call more than once. Returns counts for debugging.
 */
export function disposeSceneResources(root, options = {}) {
  const stats = { geometries: 0, materials: 0, textures: 0, keptShared: 0 };
  if (!root) return stats;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const skeletons = new Set();
  root.traverse((obj) => {
    if (obj.geometry && !geometries.has(obj.geometry)) {
      geometries.add(obj.geometry);
    }
    if (obj.skeleton) skeletons.add(obj.skeleton);
    const material = obj.material;
    if (!material) return;
    for (const m of Array.isArray(material) ? material : [material]) if (m) materials.add(m);
  });
  for (const m of materials) {
    for (const key of MAP_KEYS) {
      const t = m[key];
      if (t && t.isTexture) textures.add(t);
    }
    for (const value of Object.values(m)) {
      if (value && value.isTexture) textures.add(value);
    }
    if (m.uniforms) {
      for (const u of Object.values(m.uniforms)) {
        const v = u && u.value;
        if (v && v.isTexture) textures.add(v);
        if (Array.isArray(v)) for (const item of v) if (item && item.isTexture) textures.add(item);
      }
    }
  }
  for (const g of geometries) { g.dispose(); stats.geometries++; }
  for (const s of skeletons) s.dispose?.();
  for (const m of materials) { m.dispose(); stats.materials++; }
  for (const t of textures) {
    if (!options.includeShared && isSharedTexture(t)) { stats.keptShared++; continue; }
    t.dispose();
    stats.textures++;
  }
  if (options.removeFromParent !== false) root.removeFromParent();
  return stats;
}

/** Releases renderer GPU resources such as render lists and programs. */
export function disposeRenderer(gl) {
  if (!gl) return;
  gl.renderLists?.dispose?.();
  gl.dispose();
}
