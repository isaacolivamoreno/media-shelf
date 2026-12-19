import type * as THREE from "three";

export const DEVICE_META: {
  id: string;
  title: string;
  name: string;
  brand: string;
  category: string;
  setupGroup: string;
  subFormat: string;
  notes: string;
  dimensionsMm: { w: number; d: number; h: number };
  accentColor: string;
};

export interface DecorProp {
  group: THREE.Group;
  animate: (timeSec?: number, isActive?: boolean) => void;
  meta: typeof DEVICE_META;
}

/** Suited Brain Gremlin with Aesop Istros, Dossier Spicy Star and Burberry Hero. Listening-room units, y = 0 on the shelf, fronts face +Z. */
export function createGremlinFragranceSet(three: typeof THREE, opts?: Record<string, never>): DecorProp;

/** Hirono 0427 striped figurine lying on its back with a lime green BIC lighter. Listening-room units, y = 0 on the book. */
export function createHironoAndLighter(three: typeof THREE, opts?: Record<string, never>): DecorProp;

/** Red and blue portrait stretched canvas, centered on the origin, painted face on +Z. Defaults to 13.5 x 17.5 x 0.9 in. */
export function createRedPortraitPainting(
  three: typeof THREE,
  opts?: { width?: number; height?: number; depth?: number },
): DecorProp;

export default createGremlinFragranceSet;
