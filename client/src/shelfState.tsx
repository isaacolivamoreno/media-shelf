import { createContext } from "react";
import type { MediaItem } from "../../shared/types";
import type { BoothMixer } from "./audio/mixer";

export type CinemaShot = "wide" | "player" | "tv";
export type RoomView = "room" | "desk" | "bay" | "bed" | "deck" | "mixer" | "crate" | "rack" | "shelf" | "tv" | "lamp" | "korg" | "deckA" | "deckB";

export type ShelfState = {
  mixer: BoothMixer;
  shot: CinemaShot | null;
  disc: number;
  roomView: RoomView;
  roomNonce: number;
  crateMode: boolean;
  crateVinyls: MediaItem[];
  crateIndex: number;
  setRoomView: (view: RoomView) => void;
  openCrate: (titles: string[]) => void;
  enterCrateMode: () => void;
  exitCrateMode: () => void;
  selectCrateIndex: (index: number) => void;
  openDiscs: () => void;
  focusModel: (modelId: string) => void;
  focusStation: (role: string) => void;
};

export const ShelfContext = createContext<ShelfState | null>(null);
