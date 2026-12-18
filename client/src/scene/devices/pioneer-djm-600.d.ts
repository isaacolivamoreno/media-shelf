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
    levels?: { a: number; b: number; master: number } | null,
  ) => void;
  setCrossfader: (value: number) => void;
  setTrim: (deck: "a" | "b", value: number) => void;
};
