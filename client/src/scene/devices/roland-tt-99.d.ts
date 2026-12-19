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

export function createDeviceModel(three: typeof THREE): {
  group: THREE.Group;
  animate: (
    timeSec: number,
    isActive: boolean,
    progress?: number | null,
    options?: { rpm?: number } | null,
  ) => void;
  /** Rotating platter group. The room mounts the loaded record here. */
  platter: THREE.Group;
  /** Built-in vinyl record, hidden while a loaded record is mounted on the platter. */
  record: THREE.Group;
  /** Place the tonearm: 0 = on the arm rest, 1 = stylus at the lead-in groove. */
  setTonearm: (cueAmount: number) => void;
  getPlatterAngle: () => number;
};
