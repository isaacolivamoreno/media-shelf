import type * as THREE from "three";

export const DEVICE_META: {
  id: string;
  title: string;
  brand: string;
  category: string;
};

export function createDeviceModel(three: typeof THREE): {
  group: THREE.Group;
  animate: (timeSec: number, isActive: boolean) => void;
  desktopSurfaceY: number;
  underDeskFloorY: number;
  caseBottomY: number;
};

export default createDeviceModel;
