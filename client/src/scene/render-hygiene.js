// Renderer setup and GPU memory hygiene helpers for the media shelf scenes.
import * as THREE from "three";
import { isSharedTexture } from "./procedural-materials.js";

/** Detects mobile / iOS devices where WebKit WebGL memory limits are strict. */
export function isMobileDevice() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 820;
}

/**
 * Adaptive pixel ratio. Desktop caps at 2, mobile / iOS caps strictly at 1.25
 * to prevent iPhone 3x Retina GPU OOM crashes.
 */
export function adaptivePixelRatio(options = {}) {
  if (typeof window === "undefined") return 1;
  const dpr = window.devicePixelRatio || 1;
  const mobile = options.mobile ?? isMobileDevice();
  const cap = mobile ? 1.25 : 2;
  return Math.max(1, Math.min(dpr, cap));
}

/**
 * Color management, tone mapping, and shadow map defaults.
 * On mobile / iOS, uses lightweight PCFShadowMap instead of PCFSoftShadowMap.
 */
export function configureRenderer(gl, options = {}) {
  const mobile = options.mobile ?? isMobileDevice();
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = options.exposure ?? 1.08;
  if (options.shadows) {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    gl.shadowMap.autoUpdate = true;
  } else if (options.shadows === false) {
    gl.shadowMap.enabled = false;
  }
  const pr = options.pixelRatio ?? adaptivePixelRatio({ mobile });
  gl.setPixelRatio(pr);
  return pr;
}

/** Crisp shadow camera defaults for a directional or spot light (capped to 512 on mobile). */
export function configureShadowLight(light, options = {}) {
  if (!light || !light.shadow) return light;
  const mobile = options.mobile ?? isMobileDevice();
  const size = Math.min(options.mapSize ?? (mobile ? 512 : 2048), mobile ? 512 : 2048);
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.bias = options.bias ?? -0.0004;
  light.shadow.normalBias = options.normalBias ?? 0.02;
  light.shadow.radius = mobile ? 1 : (options.radius ?? 3);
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
 * Walks a scene subtree and caps oversized CanvasTextures to keep GPU VRAM well
 * inside iOS Safari's WebGL budget (512px max on mobile, 1024px max on desktop).
 * Also caps shadow-casting lights on mobile to at most one 512x512 light.
 */
export function enforceTextureBudget(root, options = {}) {
  if (!root || typeof document === "undefined") return { resized: 0, total: 0 };
  const mobile = options.mobile ?? isMobileDevice();
  const maxDim = options.maxDim ?? (mobile ? 512 : 1024);
  const seen = new Set();
  let resized = 0;
  let shadowLights = 0;

  root.traverse((obj) => {
    if (obj.isLight && obj.castShadow) {
      if (mobile) {
        if (shadowLights >= 1) {
          obj.castShadow = false;
        } else {
          shadowLights++;
          if (obj.shadow && obj.shadow.mapSize) {
            obj.shadow.mapSize.set(
              Math.min(obj.shadow.mapSize.x || 512, 512),
              Math.min(obj.shadow.mapSize.y || 512, 512),
            );
          }
        }
      }
    }
    const material = obj.material;
    if (!material) return;
    const mats = Array.isArray(material) ? material : [material];
    for (const m of mats) {
      if (!m) continue;
      for (const key of MAP_KEYS) {
        const tex = m[key];
        if (!tex || !tex.isTexture || seen.has(tex)) continue;
        seen.add(tex);
        const img = tex.image;
        if (img && typeof img.width === "number" && typeof img.height === "number") {
          const w = img.width;
          const h = img.height;
          if (w > maxDim || h > maxDim) {
            const scale = maxDim / Math.max(w, h);
            const nw = Math.max(1, Math.round(w * scale));
            const nh = Math.max(1, Math.round(h * scale));
            const c = document.createElement("canvas");
            c.width = nw;
            c.height = nh;
            const ctx = c.getContext("2d");
            if (ctx) {
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = "high";
              ctx.drawImage(img, 0, 0, nw, nh);
              tex.image = c;
              // Free oversized backing canvas bitmap immediately if not shared
              if (!isSharedTexture(tex) && img instanceof HTMLCanvasElement) {
                img.width = 1;
                img.height = 1;
              }
              resized++;
            }
          }
        }
        if (mobile && !(tex.generateMipmaps && tex.minFilter === THREE.LinearMipmapLinearFilter)) {
          tex.anisotropy = 1;
          if (tex.wrapS === THREE.ClampToEdgeWrapping && tex.wrapT === THREE.ClampToEdgeWrapping) {
            tex.generateMipmaps = false;
            tex.minFilter = THREE.LinearFilter;
          }
        }
        tex.needsUpdate = true;
      }
    }
  });
  return { resized, total: seen.size };
}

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
