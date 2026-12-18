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

export function crateTitles(object: Object3D): string[] {
  let node: Object3D | null = object;
  while (node) {
    const records = node.userData.records as { userData?: { title?: string } }[] | undefined;
    if (Array.isArray(records)) return records.map((record) => record.userData?.title || "LP");
    node = node.parent;
  }
  return [];
}

export function handleRoomRole(role: string, shelf: ShelfState, titles: string[]): boolean {
  if (role === "vinyl-crate") {
    shelf.openCrate(titles);
    return true;
  }
  if (role === "cd-rack") {
    shelf.openDiscs();
    return true;
  }
  if (role === "ddj-sb3") {
    shelf.focusModel("pioneer-ddj-sb3");
    return true;
  }
  if (role === "stanton-m203") {
    shelf.focusModel("stanton-m203");
    return true;
  }
  return false;
}
