import type * as THREE from "three";

export function isMobileDevice(): boolean;
export function adaptivePixelRatio(options?: { mobile?: boolean }): number;
export function configureRenderer(
  gl: THREE.WebGLRenderer,
  options?: { exposure?: number; shadows?: boolean; pixelRatio?: number; mobile?: boolean },
): number;
export function configureShadowLight(
  light: THREE.Light,
  options?: { mapSize?: number; bias?: number; normalBias?: number; radius?: number; extent?: number; near?: number; far?: number; mobile?: boolean },
): THREE.Light;
export function enforceTextureBudget(
  root: THREE.Object3D | null | undefined,
  options?: { mobile?: boolean; maxDim?: number },
): { resized: number; total: number };
export function disposeSceneResources(
  root: THREE.Object3D | null | undefined,
  options?: { includeShared?: boolean; removeFromParent?: boolean },
): { geometries: number; materials: number; textures: number; keptShared: number };
export function disposeRenderer(gl: THREE.WebGLRenderer | null | undefined): void;
