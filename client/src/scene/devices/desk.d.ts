import type * as THREE from "three";

export function createDesk(three: typeof THREE): {
  group: THREE.Group;
  width: number;
  depth: number;
  height: number;
  topY: number;
};
