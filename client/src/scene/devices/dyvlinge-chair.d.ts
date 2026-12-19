import type * as THREE from "three";

export const DYVLINGE_TO_ROOM: number;

export const DYVLINGE_META: {
  id: string;
  title: string;
  brand: string;
  category: string;
  notes: string;
  dimensionsM: { w: number; d: number; h: number };
};

/** Armless IKEA DYVLINGE swivel lounge chair. Metres, origin at floor centre, front faces +Z. */
export function createDyvlingeChair(three: typeof THREE): THREE.Group;

/** Distressed navy/charcoal/cream/rust vintage rug with dark-navy serged border. Metres, lies in XZ, centred. */
export function createVintageAreaRug(three: typeof THREE, width?: number, depth?: number): THREE.Group;

export function createVintageRugCanvas(width?: number, depth?: number, seed?: number): HTMLCanvasElement | null;

export function createCorduroyTextures(
  three: typeof THREE,
  opts?: { ribs?: number; size?: number },
): { map: THREE.Texture | null; normalMap: THREE.Texture | null; bumpMap?: THREE.Texture | null; roughnessMap: THREE.Texture | null };

export default createDyvlingeChair;
