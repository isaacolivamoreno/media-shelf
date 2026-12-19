import type { Object3D } from "three";
import type { ShelfState } from "../shelfState";

export function roleOf(object: Object3D | null): Object3D | null {
  let node = object;
  while (node) {
    if (typeof node.userData.role === "string") return node;
    node = node.parent;
  }
  return null;
}

export function crateVinylIndexOf(object: Object3D | null): number {
  let node = object;
  while (node) {
    if (typeof node.userData.vinylIndex === "number" && node.userData.vinylIndex >= 0) {
      return node.userData.vinylIndex;
    }
    node = node.parent;
  }
  return -1;
}

export function crateTitles(object: Object3D): string[] {
  let node: Object3D | null = object;
  while (node) {
    const records = node.userData.records as { userData?: { title?: string } }[] | undefined;
    if (Array.isArray(records)) return records.map((record) => record.userData?.title || "LP");
    node = node.parent;
  }
  return [];
}

const STATION_ROLES = new Set([
  "dj-desk",
  "roland-909",
  "pioneer-djm-600",
  "korg-esx-1",
  "marantz-pm6006",
  "marantz-dv4400",
  "hyllis",
  "ddj-sb3",
  "stanton-m203",
  "wall-tv",
  "lamp",
  "sony-wh1000xm4",
  "cd-rack",
  "vinyl-crate",
]);

export function deckSideOf(object: Object3D): "a" | "b" | null {
  let node: Object3D | null = object;
  while (node) {
    if (node.userData.deckSide === "a" || node.userData.deckSide === "b") return node.userData.deckSide;
    node = node.parent;
  }
  return null;
}

export function handleRoomRole(
  role: string,
  shelf: ShelfState,
  titles: string[],
  deckSide: "a" | "b" | null = null,
  clickedObject?: Object3D | null
): boolean {
  if (role === "roland-909" && deckSide) {
    shelf.focusStation(deckSide === "a" ? "roland-909-a" : "roland-909-b");
    return true;
  }
  if (role === "vinyl-crate") {
    const clickedIdx = clickedObject ? crateVinylIndexOf(clickedObject) : -1;
    if (shelf.crateMode && clickedIdx >= 0) {
      shelf.selectCrateIndex(clickedIdx);
      return true;
    }
    if (clickedIdx >= 0) {
      shelf.selectCrateIndex(clickedIdx);
    }
    shelf.enterCrateMode();
    return true;
  }
  if (role === "cd-rack") {
    shelf.focusStation("cd-rack");
    shelf.openDiscs();
    return true;
  }
  if (STATION_ROLES.has(role)) {
    shelf.focusStation(role);
    return role !== "lamp";
  }
  return false;
}
