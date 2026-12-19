import type * as THREE from "three";

/** Room units per metre (listening room: 1 unit = 0.889 m). */
export const ROOM_UNITS_PER_METRE: number;

export const KLIPSCH_DIMENSIONS_M: {
  satellite: { w: number; h: number; d: number };
  subwoofer: { w: number; h: number; d: number };
  remote: { w: number; h: number; d: number };
};

/** Klipsch ProMedia Heritage 2.1 satellite. Metres, origin at bottom centre, front +Z. */
export function createKlipschSatellite(three: typeof THREE): THREE.Group;

/** Klipsch ProMedia Heritage 2.1 8-inch subwoofer. Metres, origin at bottom centre, front +Z. */
export function createKlipschSubwoofer(three: typeof THREE): THREE.Group;

/** Slim Klipsch wireless remote. Metres, origin at bottom centre, front tip +Z. */
export function createKlipschRemote(three: typeof THREE): THREE.Group;

export default createKlipschSatellite;
