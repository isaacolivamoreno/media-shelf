import { createContext } from "react";
import type { BoothMixer } from "./audio/mixer";

export type CinemaShot = "wide" | "player" | "tv";
export type RoomView = "desk" | "bay" | "bed";

export type ShelfState = {
  mixer: BoothMixer;
  shot: CinemaShot | null;
  disc: number;
  roomView: RoomView;
  roomNonce: number;
  setRoomView: (view: RoomView) => void;
  openCrate: (titles: string[]) => void;
  openDiscs: () => void;
  focusModel: (modelId: string) => void;
};

export const ShelfContext = createContext<ShelfState | null>(null);
