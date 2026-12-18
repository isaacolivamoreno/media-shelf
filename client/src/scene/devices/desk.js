// Pike & Main Isabel 63 inch writing desk.
// Geometry comes from pike-main-desk.js and is already in room units
// (1 unit = 0.889 m). +Z is the drawer front, +Y is up, sled runners rest at y = 0.

import { createDeviceModel } from "./pike-main-desk.js";

export function createDesk(THREE) {
  const model = createDeviceModel(THREE);
  model.group.name = "room-desk";
  const topY = model.desktopSurfaceY;
  return {
    group: model.group,
    width: 1.8,
    depth: 0.743,
    height: topY,
    topY,
  };
}
