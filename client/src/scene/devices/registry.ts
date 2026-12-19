import * as THREE from "three";
import { BOOTH_ID } from "../../../../shared/gear";
import { enhanceRoomMaterials } from "../procedural-materials.js";
import { disposeSceneResources, enforceTextureBudget } from "../render-hygiene.js";
import { createBooth, type DeviceHandle } from "./booth";
import { DEVICE_META as klipschMeta, createDeviceModel as createKlipsch } from "./klipsch-promedia-heritage-21.js";
import { DEVICE_META as korgMeta, createDeviceModel as createKorg } from "./korg-esx-1.js";
import { DEVICE_META as dvMeta, createDeviceModel as createDv } from "./marantz-dv4400.js";
import { DEVICE_META as pmMeta, createDeviceModel as createPm } from "./marantz-pm6006.js";
import { DEVICE_META as ddjMeta, createDeviceModel as createDdj } from "./pioneer-ddj-sb3.js";
import { DEVICE_META as pioneerMeta, createDeviceModel as createPioneer } from "./pioneer-djm-600.js";
import { DEVICE_META as rolandMeta, createDeviceModel as createRoland } from "./roland-tt-99.js";
import { DEVICE_META as sonyMeta, createDeviceModel as createSony } from "./sony-wh1000xm4.js";
import { DEVICE_META as stantonMeta, createDeviceModel as createStanton } from "./stanton-m203.js";

const MAP_KEYS = ["map", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap", "aoMap", "bumpMap", "lightMap"] as const;

export const DEVICE_FACTORIES: Record<string, (three: typeof import("three")) => DeviceHandle> = {
  [ddjMeta.id]: (three) => {
    const model = createDdj(three);
    model.group.scale.multiplyScalar(1.65 / 0.483);
    return model;
  },
  [pioneerMeta.id]: createPioneer,
  [rolandMeta.id]: createRoland,
  [klipschMeta.id]: createKlipsch,
  [korgMeta.id]: createKorg,
  [dvMeta.id]: createDv,
  [pmMeta.id]: createPm,
  [stantonMeta.id]: createStanton,
  [sonyMeta.id]: createSony,
};

export function calmTextures(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    let corduroy = false;
    for (let n: THREE.Object3D | null = mesh; n; n = n.parent) {
      if (/lounge-chair|dyvlinge/i.test(n.name || "")) corduroy = true;
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material) continue;
      const bag = material as unknown as Record<string, THREE.Texture | null>;
      for (const key of MAP_KEYS) {
        const tex = bag[key];
        if (!tex?.isTexture) continue;
        if (corduroy) {
          // Keep mipmaps on the fine corduroy ribs so they do not alias into wood-grain swirls.
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = Math.max(tex.anisotropy || 1, 8);
          tex.needsUpdate = true;
          continue;
        }
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(tex.anisotropy || 1, 4);
        tex.needsUpdate = true;
      }
    }
  });
  // Procedural detail pass runs last so its mipmapped normal and roughness
  // maps are not flattened by the calm pass above. Idempotent.
  enhanceRoomMaterials(root);
  enforceTextureBudget(root);
}

function sitOnFloor(group: THREE.Object3D) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  if (maxDim > 1.78) group.scale.multiplyScalar(1.78 / maxDim);
  group.updateMatrixWorld(true);
  const centered = new THREE.Box3().setFromObject(group);
  const center = centered.getCenter(new THREE.Vector3());
  group.position.x -= center.x;
  group.position.z -= center.z;
  group.updateMatrixWorld(true);
  const grounded = new THREE.Box3().setFromObject(group);
  group.position.y -= grounded.min.y;
}

export function createGearModel(THREE: typeof import("three"), modelId: string): DeviceHandle | null {
  if (modelId === BOOTH_ID) {
    const booth = createBooth(THREE);
    calmTextures(booth.group);
    return booth;
  }
  const create = DEVICE_FACTORIES[modelId];
  if (!create) return null;
  const model = create(THREE);
  calmTextures(model.group);
  sitOnFloor(model.group);
  return model;
}

export function disposeTree(root: THREE.Object3D) {
  // Skips textures tagged shared (procedural cache) so other mounted views keep them.
  disposeSceneResources(root, { removeFromParent: false });
}
