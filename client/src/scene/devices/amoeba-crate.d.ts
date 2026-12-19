import type * as THREE from "three";

export interface CrateVinylItem {
  id: string;
  title: string;
  creator?: string;
  coverFront?: string | null;
}

export declare const DEVICE_META: {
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

export declare function createDeviceModel(three: typeof THREE): {
  group: THREE.Group;
  animate: (timeSec: number, isActive: boolean) => void;
  setVinyls: (vinyls: CrateVinylItem[], activeIndex: number) => void;
  animateCrate: (dt: number, browsing: boolean, cursor?: number) => void;
  meta: typeof DEVICE_META;
};
