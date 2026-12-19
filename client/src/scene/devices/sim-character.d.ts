import type * as THREE from "three";

export type SimMoodId = "happy" | "vibing" | "inspired" | "chill";

export type SimActionId = "wave" | "dj" | "crates" | "dance" | "chill" | "mood" | "wander";

export type SimStationId = "center" | "dj" | "leftMid" | "crates" | "rightFront" | "window" | "chair";

export interface SimWaypoint {
  id: SimStationId;
  x: number;
  z: number;
  facing: number;
  label: string;
}

export interface SimUpdateContext {
  cameraPosition?: { x: number; y: number; z: number };
  musicPlaying?: boolean;
}

export interface SimCharacterState {
  activity: SimActionId;
  phase: "walking" | "idle" | "acting";
  mood: SimMoodId;
  moodLabel: string;
  moodColor: string;
  station: SimStationId;
  stationLabel: string;
  musicPlaying: boolean;
  bubbleText: string;
}

export interface SimController {
  update: (dt: number, elapsed?: number, ctx?: SimUpdateContext) => void;
  triggerAction: (actionId: SimActionId, ctx?: SimUpdateContext) => SimCharacterState;
  cycleMood: () => SimCharacterState;
  getState: () => SimCharacterState;
  setMusicPlaying: (playing: boolean) => void;
  getHitTargets: () => THREE.Object3D[];
  showBubble: (text: string, duration?: number) => void;
  waypoints: Record<SimStationId, SimWaypoint>;
}

export interface SimCharacterOptions {
  startStation?: SimStationId;
}

export type SimCharacterGroup = THREE.Group & {
  userData: {
    role: string;
    sim: SimController;
    [key: string]: unknown;
  };
};

export declare const DEVICE_META: {
  id: string;
  title: string;
  brand: string;
  category: string;
  setupGroup: string;
  year: number;
  subFormat: string;
  notes: string;
  accentColor: string;
};

export declare const SIM_WAYPOINTS: Record<SimStationId, SimWaypoint>;

export declare function createSimCharacter(
  three: typeof THREE,
  options?: SimCharacterOptions,
): SimCharacterGroup;
