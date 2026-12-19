import type * as THREE from "three";

/** Room units per metre (listening room: 1 unit = 0.889 m). */
export const ROOM_UNITS_PER_METRE: number;

export const TRASH_CAN_DIMENSIONS_M: { w: number; h: number; d: number };

/** Brushed stainless step/pedal trash can. Metres, origin at bottom centre, pedal side +Z. */
export function createStainlessTrashCan(three: typeof THREE): THREE.Group;

export default createStainlessTrashCan;
