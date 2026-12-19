import type * as THREE from "three";

export interface DoorCornerLayout {
  leftWallX: number;
  backWallZ: number;
  ceilingY: number;
  entryDoor: { centerZ: number; widthIn: number; heightIn: number };
  closetDoor: { centerZ: number; widthIn: number; heightIn: number };
  wallMirrorZ: number;
  doorWallYaw: number;
}

export interface DoorWallCornerOptions {
  /** Place the group on the left wall (x = -2.35, yaw +90 deg). Default true. */
  place?: boolean;
  /** Add the black soft-sided laundry hamper left of the entry door. Default true. */
  hamper?: boolean;
  leftWallX?: number;
  entryCenterZ?: number;
  closetCenterZ?: number;
  wallMirrorZ?: number;
}

export interface RightWallCornerDecorOptions {
  /** Place the group on the back wall (z = -0.62). Default true. */
  place?: boolean;
  backWallZ?: number;
  /** Add the white paper bag in front of the step stool. Default true. */
  paperBag?: boolean;
  /** Add the weathered step stool on the back wall. Default true. */
  stepStool?: boolean;
}

export interface DoorCornerDetailsOptions extends DoorWallCornerOptions, RightWallCornerDecorOptions {
  doorWall?: DoorWallCornerOptions;
  rightWall?: RightWallCornerDecorOptions;
}

export declare const DOOR_CORNER_LAYOUT: DoorCornerLayout;

/** Two Shaker doors, small wall mirror, double switch, outlet, tall closet-door mirror. */
export declare function createDoorWallCorner(three: typeof THREE, opts?: DoorWallCornerOptions): THREE.Group;

/** December calendar, small landscape print, street photo, weathered step stool, vent. */
export declare function createRightWallCornerDecor(three: typeof THREE, opts?: RightWallCornerDecorOptions): THREE.Group;

/** Both pieces together, placed in room coordinates. */
export declare function createDoorCornerDetails(three: typeof THREE, opts?: DoorCornerDetailsOptions): THREE.Group;

export default createDoorCornerDetails;

export declare function createWeatheredStepStool(three: typeof THREE): THREE.Group;
