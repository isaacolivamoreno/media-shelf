import type * as THREE from "three";

export type WoodKind = "walnut" | "oak" | "birch";

export interface WoodTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

export interface DetailTextureSet {
  normalMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface MetalTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

export interface EnhanceStats {
  bedding: number;
  rug: number;
  linen: number;
  walnut: number;
  oak: number;
  brushed: number;
  anodized: number;
}

export function isSharedTexture(tex: THREE.Texture | null | undefined): boolean;
export function proceduralCacheStats(): { entries: number; sharedTextures: number };
export function woodTextures(kind?: WoodKind, options?: { size?: number; seed?: number }): WoodTextureSet;
export function linenTextures(options?: { size?: number }): DetailTextureSet;
export function beddingTextures(options?: { size?: number }): DetailTextureSet;
export function rugWeaveTextures(options?: { size?: number }): DetailTextureSet;
export function brushedMetalTextures(options?: { size?: number; vertical?: boolean; stainless?: boolean }): MetalTextureSet;
export function anodizedBlackTextures(options?: { size?: number }): MetalTextureSet;
export function createWoodMaterial(kind?: WoodKind, params?: { size?: number; seed?: number; material?: THREE.MeshStandardMaterialParameters }): THREE.MeshStandardMaterial;
export function createFabricMaterial(kind?: "linen" | "bedding" | "rug", params?: { size?: number; color?: THREE.ColorRepresentation; material?: THREE.MeshStandardMaterialParameters }): THREE.MeshStandardMaterial;
export function createMetalMaterial(kind?: "brushed" | "stainless" | "anodized", params?: { size?: number; vertical?: boolean; color?: THREE.ColorRepresentation; material?: THREE.MeshStandardMaterialParameters }): THREE.MeshStandardMaterial;
export function enhanceRoomMaterials(root: THREE.Object3D, options?: { size?: number }): EnhanceStats;
export function disposeProceduralCache(): void;
