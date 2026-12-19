import type * as THREE from "three";

export const DEVICE_META: {
  id: string;
  title: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  setupGroup: string;
  subFormat: string;
  notes: string;
  dimensionsMm: { w: number; d: number; h: number };
  accentColor: string;
};

/** Dyson bladeless purifier fan in listening-room units (1 unit = 35 in). y = 0 at the floor, display faces +Z. */
export function createDysonPurifier(
  three: typeof THREE,
  opts?: { displayOn?: boolean },
): {
  group: THREE.Group;
  animate: (timeSec: number, isActive?: boolean) => void;
  meta: typeof DEVICE_META;
};

export default createDysonPurifier;
