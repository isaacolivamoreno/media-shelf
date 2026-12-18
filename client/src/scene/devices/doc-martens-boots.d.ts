import type * as THREE from "three";

export const DEVICE_META: { id: string; title: string };

export function createDocMartensBoots(
  three: typeof THREE,
  opts?: { leftAngleDeg?: number; rightAngleDeg?: number },
): {
  group: THREE.Group;
  animate: (timeSec: number, isActive: boolean) => void;
};

export default createDocMartensBoots;
