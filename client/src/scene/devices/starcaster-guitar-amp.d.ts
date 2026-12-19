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

export function createStarcasterGuitarAndAmp(
  three: typeof THREE,
  opts?: { leanDeg?: number; rollDeg?: number; guitarX?: number; guitarZ?: number; powerCable?: boolean },
): {
  group: THREE.Group;
  amp: THREE.Group;
  guitar: THREE.Group;
  animate: () => void;
};

export default createStarcasterGuitarAndAmp;
