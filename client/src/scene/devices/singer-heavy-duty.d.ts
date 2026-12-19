import type * as THREE from "three";

export const DEVICE_META: {
  id: string;
  title: string;
  brand: string;
  category: string;
  setupGroup: string;
  year: number;
  subFormat: string;
  notes: string;
  dimensionsMm: { w: number; d: number; h: number };
  accentColor: string;
};

export function createSingerHeavyDuty(
  three: typeof THREE,
  opts?: { cord?: boolean },
): {
  group: THREE.Group;
  animate: () => void;
};

export default createSingerHeavyDuty;
