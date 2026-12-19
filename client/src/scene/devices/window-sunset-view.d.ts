import type * as THREE from "three";

export interface SunsetBackdropOptions {
  width?: number;
  height?: number;
  seed?: number;
}

export interface TwinSunsetWindowsLayout {
  wallX: number;
  bayOuterX: number;
  centerZ: number;
  sillY: number;
  windowHeight: number;
  windowWidth: number;
  pierWidth: number;
  trimWidth: number;
  ceilingY: number;
}

export interface TwinSunsetWindowsOptions {
  texture?: THREE.Texture;
  textureOptions?: SunsetBackdropOptions;
  pendants?: boolean;
  glow?: boolean;
  glowIntensity?: number;
  emissiveIntensity?: number;
  backdropDepth?: number;
  backdropWidth?: number;
  backdropHeight?: number;
  animateLights?: boolean;
  layout?: Partial<TwinSunsetWindowsLayout>;
}

export interface TwinSunsetWindowsModel {
  group: THREE.Group;
  animate: (timeSec: number) => void;
  backdrop: THREE.Mesh;
  texture: THREE.Texture;
  sunLight: THREE.PointLight | null;
  materials: Record<string, THREE.Material>;
  layout: TwinSunsetWindowsLayout;
  totalWidth: number;
}

export const WINDOW_VIEW_LAYOUT: TwinSunsetWindowsLayout;

export function createSunsetBackdropTexture(three: typeof THREE, opts?: SunsetBackdropOptions): THREE.CanvasTexture;

export function createTwinSunsetWindows(three: typeof THREE, opts?: TwinSunsetWindowsOptions): TwinSunsetWindowsModel;

export default createTwinSunsetWindows;
