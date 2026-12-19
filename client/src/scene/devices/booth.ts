import { createDeviceModel as createCrate } from "./amoeba-crate.js";
import { createDocMartensBoots } from "./doc-martens-boots.js";
import { createDesk } from "./desk.js";
import { createDeviceModel as createLamp } from "./ikea-forsa-lamp.js";
import { createDeviceModel as createHelmer } from "./ikea-helmer-cabinet.js";
import { createDeviceModel as createKeys } from "./desk-keys.js";
import { createKlipschRemote, createKlipschSatellite, createKlipschSubwoofer, ROOM_UNITS_PER_METRE } from "./klipsch-promedia-heritage.js";
import { createDeviceModel as createKorg } from "./korg-esx-1.js";
import { createDeviceModel as createRoom } from "./listening-room.js";
import { createDeviceModel as createMarantz } from "./marantz-dv4400.js";
import { createDeviceModel as createAmp } from "./marantz-pm6006.js";
import { createDeviceModel as createRemote } from "./marantz-rc003pmcd.js";
import { createDeviceModel as createDdj } from "./pioneer-ddj-sb3.js";
import { createDeviceModel as createPioneer } from "./pioneer-djm-600.js";
import { createDeviceModel as createRoland } from "./roland-tt-99.js";
import { createDeviceModel as createSony } from "./sony-wh1000xm4.js";
import { createDeviceModel as createStanton } from "./stanton-m203.js";

type ThreeNS = typeof import("three");
type Object3D = import("three").Object3D;
type Box3 = import("three").Box3;

export type CrateVinylSpec = {
  id: string;
  title: string;
  creator?: string;
  coverFront?: string | null;
};

export type DeviceHandle = {
  group: import("three").Group;
  animate: (timeSec: number, isActive: boolean) => void;
  setCrateVinyls?: (vinyls: CrateVinylSpec[], activeIndex: number) => void;
  animateCrate?: (dt: number, browsing: boolean, cursor?: number) => void;
};

export type BoothLevels = { a: number; b: number; master: number; bass?: number } | null;

export type BoothPlayback = {
  aPlaying: boolean;
  bPlaying: boolean;
  aProgress: number;
  bProgress: number;
  levels: BoothLevels;
};

export type BoothModel = DeviceHandle & {
  platters: { a: Object3D; b: Object3D };
  setCrossfader: (value: number) => void;
  setTrim: (deck: "a" | "b", value: number) => void;
  setLamp: (on: boolean) => void;
  toggleLamp: () => boolean;
  setDisc: (amount: number) => void;
  animatePlayback: (timeSec: number, playback: BoothPlayback) => void;
};

type ShelfBay = {
  centerX: number;
  surfaceY: number;
  centerZ: number;
  width: number;
  depth: number;
  height: number;
};

/** Room scale: 1 unit = 0.889 m, so millimetres become room units at 1/889. */
const ROOM_PER_MM = 1 / 889;

function toRoom(object: Object3D, unitsPerMm: number) {
  object.scale.multiplyScalar(ROOM_PER_MM / unitsPerMm);
}

function tag(object: Object3D, role: string) {
  object.traverse((node) => {
    node.userData.role = role;
  });
}

function boxOf(T: ThreeNS, object: Object3D): Box3 {
  object.updateMatrixWorld(true);
  return new T.Box3().setFromObject(object);
}

/**
 * Isaac's bedroom, with the DJ desk, bay window, and bed in one orbitable room.
 * Camera anchors stay named room-desk, room-player, room-tv, and room-lamp.
 */
export function createBooth(T: ThreeNS): BoothModel {
  const room = createRoom(T);
  const root = room.group;
  const leftDeck = createRoland(T);
  const rightDeck = createRoland(T);
  const mixer = createPioneer(T);

  const player = createMarantz(T);
  const amp = createAmp(T);
  const groovebox = createKorg(T);
  const desk = createDesk(T);
  const lamp = createLamp(T);
  const headphones = createSony(T);
  const keys = createKeys(T);
  const remote = createRemote(T);
  const crate = createCrate(T);
  const helmer = createHelmer(T);
  const controller = createDdj(T);

  const satL = createKlipschSatellite(T);
  const satR = createKlipschSatellite(T);
  const sub = createKlipschSubwoofer(T);
  const klipschRemote = createKlipschRemote(T);
  satL.name = "leftSatellite";
  satR.name = "rightSatellite";
  sub.name = "subwoofer";
  klipschRemote.name = "klipsch-remote";
  const stanton = createStanton(T);

  const simpleCrate = root.userData.vinylCrate as Object3D | undefined;
  if (simpleCrate) simpleCrate.visible = false;

  const lampNative = 1.55 / 480;
  toRoom(lamp.group, lampNative);
  const lampScale = ROOM_PER_MM / lampNative;
  lamp.group.traverse((node) => {
    const light = node as import("three").SpotLight;
    if (!light.isLight) return;
    if (light.distance > 0) light.distance *= lampScale;
  });
  lamp.group.name = "room-lamp";
  let lampOn = true;
  const setLamp = (on: boolean) => {
    lampOn = on;
    lamp.setLampOn(on);
  };
  const toggleLamp = () => {
    setLamp(!lampOn);
    return lampOn;
  };
  lamp.group.userData.role = "lamp";
  lamp.group.userData.toggleLamp = toggleLamp;
  lamp.group.userData.setLit = setLamp;

  toRoom(leftDeck.group, 0.004);
  toRoom(rightDeck.group, 0.004);
  toRoom(mixer.group, 1.8 / 372);
  satL.scale.multiplyScalar(ROOM_UNITS_PER_METRE);
  satR.scale.multiplyScalar(ROOM_UNITS_PER_METRE);
  sub.scale.multiplyScalar(ROOM_UNITS_PER_METRE);
  klipschRemote.scale.multiplyScalar(ROOM_UNITS_PER_METRE);
  toRoom(player.group, 1.8 / 440);
  toRoom(amp.group, 1.8 / 440);
  toRoom(groovebox.group, 1.8 / 358);
  toRoom(headphones.group, 1.7 / 200);
  toRoom(keys.group, 0.42 / 160);
  toRoom(remote.group, 0.52 / 210);
  toRoom(crate.group, 0.001);
  toRoom(controller.group, 0.001);
  toRoom(stanton.group, 1.7 / 353);
  const boots = createDocMartensBoots(T);
  toRoom(boots.group, 0.001);

  root.add(desk.group);
  const deskBox = boxOf(T, desk.group);
  if (Math.abs(deskBox.min.y) > 0.001) desk.group.position.y -= deskBox.min.y;
  const deskTop = desk.topY + desk.group.position.y;

  function plant(object: Object3D, x: number, y: number, z: number, yaw = 0) {
    object.rotation.set(0, yaw, 0);
    object.position.set(x, 0, z);
    object.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(object);
    object.position.y += y - box.min.y;
    root.add(object);
  }

  const deckX = 0.47;
  plant(leftDeck.group, -0.5, deskTop, 0.02, 0);
  plant(rightDeck.group, 0.46, deskTop, 0.155, 0);
  plant(mixer.group, 0, deskTop, -0.155, 0);
  plant(lamp.group, 0.74, deskTop, -0.24, -0.35);
  plant(keys.group, 0.795, deskTop, 0.28, 0);
  plant(remote.group, -0.46, deskTop, 0.33, Math.PI / 2);
  // Sony WH-1000XM4 lying flat on the walnut desk: tip the upright headset forward so the
  // headband arch and both cups lie in a plane parallel to the tabletop.
  plant(headphones.group, -0.745, deskTop, 0.225, 0);
  // Yaw first, then tip forward a quarter turn, so the headband arch lies flat and the roll stays level.
  headphones.group.rotation.set(0, -0.35, 0);
  headphones.group.rotateX(Math.PI / 2);
  headphones.group.updateMatrixWorld(true);
  const phonesBox = boxOf(T, headphones.group);
  headphones.group.position.y += deskTop + 0.0008 - phonesBox.min.y;
  plant(groovebox.group, -0.01, deskTop, 0.21, 0);
  tag(groovebox.group, "korg-esx-1");
  tag(leftDeck.group, "roland-909");
  tag(rightDeck.group, "roland-909");
  leftDeck.group.userData.deckSide = "a";
  rightDeck.group.userData.deckSide = "b";
  tag(mixer.group, "pioneer-djm-600");
  tag(headphones.group, "sony-wh1000xm4");

  const leftBoard = root.getObjectByName("floating-shelf-left-board");
  const upperBoard = root.getObjectByName("floating-shelf-board");
  const rightBoard = root.getObjectByName("floating-shelf-right-board");
  if (!leftBoard || !upperBoard || !rightBoard) throw new Error("Listening room is missing the floating shelves.");
  const leftShelf = boxOf(T, leftBoard);
  const upperShelf = boxOf(T, upperBoard);
  const rightShelf = boxOf(T, rightBoard);
  const leftCenter = leftShelf.getCenter(new T.Vector3());
  const upperCenter = upperShelf.getCenter(new T.Vector3());
  const rightCenter = rightShelf.getCenter(new T.Vector3());
  // One Klipsch satellite on each smaller detached desk-wall shelf, facing into the room.
  // The center (top) shelf stays empty.
  plant(satL, leftCenter.x, leftShelf.max.y, leftCenter.z, 0);
  plant(satR, rightCenter.x, rightShelf.max.y, rightCenter.z, 0);
  root.userData.satelliteShelfSpots = {
    left: { x: leftCenter.x, topY: leftShelf.max.y, z: leftCenter.z },
    right: { x: rightCenter.x, topY: rightShelf.max.y, z: rightCenter.z },
  };
  plant(sub, 0.4, 0, 0.02, 0);
  const subBox = boxOf(T, sub);
  const subCenter = subBox.getCenter(new T.Vector3());
  plant(klipschRemote, subCenter.x, subBox.max.y, subCenter.z + 0.02, 0.15);

  const bays = root.userData.rightShelfBays as ShelfBay[] | undefined;
  if (!bays || bays.length < 2) throw new Error("Listening room is missing the side shelf bays.");
  const intoRoom = Math.PI / 2;
  plant(amp.group, bays[0].centerX, bays[0].surfaceY, bays[0].centerZ, intoRoom);
  const ampTop = boxOf(T, amp.group).max.y;
  plant(player.group, bays[0].centerX, ampTop, bays[0].centerZ, intoRoom);
  const playerTop = boxOf(T, player.group);
  const drive = usbDrive(T);
  drive.rotation.y = intoRoom;
  drive.updateMatrixWorld(true);
  const driveBox = new T.Box3().setFromObject(drive);
  drive.position.set(
    (playerTop.min.x + playerTop.max.x) / 2,
    playerTop.max.y - driveBox.min.y,
    (playerTop.min.z + playerTop.max.z) / 2 + 0.01,
  );
  root.add(drive);
  plant(ruggedCase(T), bays[1].centerX, bays[1].surfaceY, bays[1].centerZ + 0.18, 0);
  tag(amp.group, "marantz-pm6006");
  tag(player.group, "marantz-dv4400");

  const spot = root.userData.layout as { helmerSpot?: { x: number; z: number } } | undefined;
  const helmerSpot = spot?.helmerSpot ?? { x: 1.15, z: -0.15 };
  plant(helmer.group, helmerSpot.x, 0, helmerSpot.z, 0.15);
  const helmerTop = boxOf(T, helmer.group).max.y;
  stanton.group.name = "stanton-m203";
  plant(stanton.group, helmerSpot.x, helmerTop, helmerSpot.z + 0.01, 0.2);
  tag(stanton.group, "stanton-m203");

  const duvet = root.getObjectByName("bed-duvet");
  if (!duvet) throw new Error("Listening room is missing the bed duvet.");
  const bedBox = boxOf(T, duvet);
  const bedCenter = bedBox.getCenter(new T.Vector3());
  plant(controller.group, bedCenter.x, bedBox.max.y, bedCenter.z - 0.12, Math.PI);
  tag(controller.group, "ddj-sb3");

  if (simpleCrate) {
    crate.group.position.copy(simpleCrate.position);
    crate.group.rotation.copy(simpleCrate.rotation);
    crate.group.updateMatrixWorld(true);
    const fitted = new T.Box3().setFromObject(crate.group);
    crate.group.position.y += simpleCrate.position.y - fitted.min.y;
  }
  tag(crate.group, "vinyl-crate");
  root.add(crate.group);
  const crateBox = boxOf(T, crate.group);
  plant(boots.group, crateBox.max.x + 0.16, 0, crateBox.max.z + 0.34, 0.28);
  root.userData.shoes = boots.group;

  const rack = root.userData.cdRack as Object3D | undefined;
  if (!rack) throw new Error("Listening room is missing the CD rack.");
  tag(rack, "cd-rack");

  const adapter = new T.Mesh(
    new T.CylinderGeometry(4.2, 4.2, 16, 16),
    new T.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.82, roughness: 0.26 }),
  );
  adapter.name = "phones-adapter";
  adapter.position.set(22 - 160, -54 + 108.5 + 8, 289 - 186);
  mixer.group.add(adapter);

  const playerBox = boxOf(T, player.group);
  const playerAnchor = new T.Object3D();
  playerAnchor.name = "room-player";
  playerAnchor.position.set(playerBox.max.x, (playerBox.min.y + playerBox.max.y) / 2, (playerBox.min.z + playerBox.max.z) / 2);
  playerAnchor.rotation.y = intoRoom;
  root.add(playerAnchor);

  const disc = new T.Mesh(
    new T.CylinderGeometry(0.067, 0.067, 0.004, 40),
    new T.MeshStandardMaterial({ color: 0xd5d8dc, roughness: 0.22, metalness: 0.85 }),
  );
  disc.rotation.z = Math.PI / 2;
  disc.name = "room-disc";
  disc.visible = false;
  const outX = playerBox.max.x + 0.16;
  const inX = playerBox.max.x - 0.02;
  disc.position.set(outX, playerAnchor.position.y, playerAnchor.position.z);
  root.add(disc);

  const tv = root.getObjectByName("wall-tv");
  if (tv) {
    tv.userData.role = "wall-tv";
    const tvAnchor = new T.Object3D();
    tvAnchor.name = "room-tv";
    tvAnchor.position.set(0, 0, 0.05);
    tv.add(tvAnchor);
  }
  const hyllis = root.getObjectByName("right-shelf");
  if (hyllis) hyllis.userData.role = "hyllis";
  desk.group.userData.role = "dj-desk";

  const jacket = new T.Object3D();
  jacket.name = "jacket-anchor";
  jacket.position.set(-0.78, deskTop, 0.28);
  root.add(jacket);

  const tabletop = desk.group.getObjectByName("tabletop");
  layCables(T, root, {
    deskTop,
    top: tabletop ? boxOf(T, tabletop) : boxOf(T, desk.group),
    left: leftDeck.group,
    right: rightDeck.group,
    mixer: mixer.group,
    sub,
    satL,
    satR,
    phones: boxOf(T, headphones.group),
    adapter,
    leftShelf,
    upperShelf,
    rightShelf,
    korg: groovebox.group,
  });

  function setDisc(amount: number) {
    const t = Math.min(1, Math.max(0, amount));
    disc.position.x = outX + (inX - outX) * t;
    disc.visible = t > 0.02 && t < 0.98;
  }

  return {
    group: root,
    platters: {
      a: leftDeck.group.getObjectByName("tt-platter") ?? leftDeck.group,
      b: rightDeck.group.getObjectByName("tt-platter") ?? rightDeck.group,
    },
    setCrossfader: (value) => mixer.setCrossfader(value),
    setTrim: (deck, value) => mixer.setTrim(deck, value),
    setLamp,
    toggleLamp,
    setDisc,
    setCrateVinyls: (vinyls, activeIndex) => crate.setVinyls(vinyls, activeIndex),
    animateCrate: (dt, browsing, cursor) => crate.animateCrate(dt, browsing, cursor),
    animate(timeSec, isActive) {
      room.animate(timeSec, isActive);
      leftDeck.animate(timeSec, isActive);
      rightDeck.animate(timeSec, isActive);
      mixer.animate(timeSec, isActive);
      controller.animate(timeSec, isActive);
      lamp.animate(timeSec, isActive);
      stanton.animate(timeSec, isActive);
      boots.animate(timeSec, isActive);
      groovebox.animate(timeSec, isActive);
    },
    animatePlayback(timeSec, playback) {
      const live = Boolean(playback.levels && (playback.aPlaying || playback.bPlaying));
      room.animate(timeSec, live);
      leftDeck.animate(timeSec, playback.aPlaying, playback.aProgress);
      rightDeck.animate(timeSec, playback.bPlaying, playback.bProgress);
      mixer.animate(timeSec, playback.aPlaying || playback.bPlaying, live ? playback.levels : null);
      controller.animate(timeSec, live);
      lamp.animate(timeSec, live);
      stanton.animate(timeSec, live);
      boots.animate(timeSec, live);
      groovebox.animate(timeSec, live);
    },
  };
}

function take(name: string, root: Object3D) {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`Missing ${name}.`);
  found.removeFromParent();
  found.position.set(0, 0, 0);
  found.rotation.set(0, 0, 0);
  found.scale.set(1, 1, 1);
  return found;
}

function localBounds(T: ThreeNS, object: Object3D): Box3 {
  object.updateWorldMatrix(true, true);
  const inv = new T.Matrix4().copy(object.matrixWorld).invert();
  const box = new T.Box3();
  const v = new T.Vector3();
  const m = new T.Matrix4();
  object.traverse((node) => {
    const mesh = node as import("three").Mesh;
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    const pos = mesh.geometry.attributes.position;
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const step = Math.max(1, Math.floor(pos.count / 360));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      box.expandByPoint(v);
    }
  });
  if (box.isEmpty()) box.set(new T.Vector3(-0.05, 0, -0.05), new T.Vector3(0.05, 0.08, 0.05));
  return box;
}

function jackAt(T: ThreeNS, object: Object3D, xBias: number, yBias: number, tuck = 0.01) {
  const bounds = localBounds(T, object);
  const point = new T.Vector3(
    bounds.min.x + (bounds.max.x - bounds.min.x) * xBias,
    bounds.min.y + (bounds.max.y - bounds.min.y) * yBias,
    bounds.min.z + tuck,
  );
  return object.localToWorld(point);
}

function drape(T: ThreeNS, keys: import("three").Vector3[], sag: number[]) {
  const out: import("three").Vector3[] = [];
  const steps = 8;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    const drop = sag[i] ?? 0;
    for (let s = 0; s < steps; s += 1) {
      if (i > 0 && s === 0) continue;
      const t = s / steps;
      const point = a.clone().lerp(b, t);
      point.y -= Math.sin(Math.PI * t) * drop;
      out.push(point);
    }
  }
  const last = keys[keys.length - 1];
  if (last) out.push(last.clone());
  return out;
}

function layCables(
  T: ThreeNS,
  root: import("three").Group,
  parts: {
    deskTop: number;
    top: Box3;
    left: Object3D;
    right: Object3D;
    mixer: Object3D;
    sub: Object3D;
    satL: Object3D;
    satR: Object3D;
    phones: Box3;
    adapter: Object3D;
    leftShelf: Box3;
    upperShelf: Box3;
    rightShelf: Box3;
    korg: Object3D;
  },
) {
  const black = 0x1a1a1c;
  const red = 0xc4231c;
  const white = 0xe7e2d8;
  const outletMesh = root.getObjectByName("wall-outlet");
  const outlet = outletMesh ? boxOf(T, outletMesh).getCenter(new T.Vector3()) : new T.Vector3(-0.15, 0.96, -0.6);
  if (outletMesh) outlet.z = boxOf(T, outletMesh).max.z + 0.006;
  const hover = parts.deskTop + 0.032;
  const lipZ = parts.top.min.z + 0.024;
  const alleyZ = parts.top.min.z - 0.058;

  const tube = (points: import("three").Vector3[], radius: number, color: number, maxY = Infinity) => {
    for (const point of points) if (point.y > maxY) point.y = maxY;
    const curve = new T.CatmullRomCurve3(points, false, "centripetal");
    const mesh = new T.Mesh(
      new T.TubeGeometry(curve, Math.max(24, points.length * 3), radius, 5, false),
      new T.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05 }),
    );
    mesh.name = "room-cable";
    root.add(mesh);
  };

  const subJack = jackAt(T, parts.sub, 0.5, 0.42, 0.012);
  const rcaCap = parts.deskTop + 0.16;
  const toSub = (from: import("three").Vector3, end: import("three").Vector3, laneX: number) => [
    from,
    new T.Vector3(from.x, Math.min(from.y, hover), Math.min(from.z - 0.012, lipZ)),
    new T.Vector3(laneX, hover, lipZ),
    new T.Vector3(laneX, hover - 0.008, alleyZ),
    new T.Vector3(laneX, 0.4, alleyZ - 0.004),
    new T.Vector3(laneX, 0.16, alleyZ),
    new T.Vector3(end.x, 0.14, Math.min(alleyZ + 0.01, end.z - 0.03)),
    end,
  ];
  const layRca = (from: import("three").Vector3, laneX: number, endShift: import("three").Vector3) => {
    const end = subJack.clone().add(endShift);
    const sag = [0.004, 0.005, 0.008, 0.028, 0.018, 0.01, 0.008];
    tube(drape(T, toSub(from, end, laneX), sag), 0.0032, white, rcaCap);
    tube(
      drape(T, toSub(from.clone().add(new T.Vector3(0.012, -0.006, -0.004)), end.clone().add(new T.Vector3(0.014, -0.008, 0)), laneX + 0.016), sag),
      0.0032,
      red,
      rcaCap,
    );
  };
  layRca(jackAt(T, parts.left, 0.62, 0.46, 0.012), -0.2, new T.Vector3(-0.03, 0.01, 0));
  layRca(jackAt(T, parts.mixer, 0.38, 0.4, 0.01), 0.02, new T.Vector3(0, 0, 0));
  layRca(jackAt(T, parts.right, 0.38, 0.46, 0.012), 0.24, new T.Vector3(0.03, -0.008, 0));
  const korgOut = jackAt(T, parts.korg, 0.42, 0.55, 0.012);
  const mixerIn = jackAt(T, parts.mixer, 0.72, 0.42, 0.012);
  tube(
    drape(
      T,
      [
        korgOut,
        new T.Vector3(korgOut.x, parts.deskTop + 0.02, Math.min(korgOut.z - 0.02, lipZ)),
        new T.Vector3((korgOut.x + mixerIn.x) / 2, parts.deskTop + 0.018, lipZ),
        new T.Vector3(mixerIn.x, parts.deskTop + 0.02, mixerIn.z - 0.01),
        mixerIn,
      ],
      [0.004, 0.006, 0.005, 0.004],
    ),
    0.0032,
    white,
    parts.deskTop + 0.12,
  );

  const hangSpeaker = (sat: Object3D, dropX: number, end: import("three").Vector3) => {
    const jack = jackAt(T, sat, 0.5, 0.4, 0.01);
    tube(
      drape(
        T,
        [
          jack,
          new T.Vector3(dropX, jack.y - 0.03, Math.min(jack.z + 0.02, -0.48)),
          new T.Vector3(dropX, 0.78, -0.5),
          new T.Vector3(dropX, 0.3, -0.55),
          new T.Vector3(dropX, 0.16, alleyZ),
          new T.Vector3(end.x, 0.15, alleyZ),
          end,
        ],
        [0.012, 0.04, 0.045, 0.02, 0.016, 0.01],
      ),
      0.0041,
      black,
      jack.y + 0.01,
    );
  };
  hangSpeaker(parts.satL, parts.leftShelf.min.x - 0.05, subJack.clone().add(new T.Vector3(-0.03, 0.01, 0)));
  hangSpeaker(parts.satR, parts.rightShelf.max.x + 0.05, subJack.clone().add(new T.Vector3(0.03, -0.012, 0)));

  const powerFrom = jackAt(T, parts.mixer, 0.84, 0.32, 0.01);
  tube(
    drape(
      T,
      [
        powerFrom,
        new T.Vector3(powerFrom.x, hover, lipZ),
        new T.Vector3(0.16, hover, lipZ),
        new T.Vector3(0.16, hover, alleyZ),
        new T.Vector3(0.16, 0.5, alleyZ - 0.01),
        new T.Vector3(0.16, 0.2, alleyZ),
        new T.Vector3(outlet.x, 0.22, alleyZ),
        new T.Vector3(outlet.x, (outlet.y + 0.24) * 0.5, outlet.z + 0.035),
        outlet.clone(),
      ],
      [0.004, 0.004, 0.006, 0.03, 0.028, 0.02, 0.028, 0.012],
    ),
    0.005,
    black,
    Math.max(hover, outlet.y) + 0.02,
  );

  // Headphone cable: leaves the Sony WH-1000XM4, drops onto the walnut desktop, runs along the
  // front of the desk past the front edge of the left Roland 909, curves around its front/right
  // corner, and rises into the DJM-600 headphone jack. It never crosses the turntable body.
  const jack = new T.Vector3();
  parts.adapter.getWorldPosition(jack);
  const radius = 0.004;
  const restY = parts.deskTop + radius + 0.0006;
  const leftBox = boxOf(T, parts.left);
  const mixerBox = boxOf(T, parts.mixer);
  const hpBox = parts.phones;
  const frontLimit = parts.top.max.z - 0.035;
  const laneZ = Math.min(frontLimit, Math.max(leftBox.max.z + 0.045, hpBox.max.z + 0.02));
  const start = new T.Vector3(
    (hpBox.min.x + hpBox.max.x) / 2 + 0.03,
    Math.max(restY, hpBox.min.y + 0.012),
    Math.min(hpBox.max.z - 0.01, (hpBox.min.z + hpBox.max.z) / 2 + 0.04),
  );
  const drop = new T.Vector3(start.x + 0.015, restY, Math.min(laneZ, start.z + 0.06));
  const laneL = new T.Vector3(Math.min(leftBox.min.x + 0.06, start.x + 0.08), restY, laneZ);
  const laneR = new T.Vector3(leftBox.max.x - 0.03, restY, laneZ);
  const corner = new T.Vector3(leftBox.max.x + 0.05, restY, laneZ - 0.035);
  const side = new T.Vector3(leftBox.max.x + 0.055, restY, Math.max(mixerBox.max.z + 0.03, leftBox.max.z - 0.12));
  const approach = new T.Vector3(jack.x - 0.03, restY, Math.max(jack.z + 0.05, mixerBox.max.z + 0.025));
  const rise = new T.Vector3(jack.x - 0.006, (restY + jack.y) / 2 + 0.004, jack.z + 0.018);
  const path = [start, drop, laneL, laneR, corner, side, approach, rise, jack.clone()];
  tube(drape(T, path, [0.004, 0.002, 0.001, 0.004, 0.002, 0.001, 0.003, 0.0]), radius, black, jack.y + 0.01);
}

function ruggedCase(T: ThreeNS) {
  const group = new T.Group();
  group.name = "korg-case";
  const shellMat = new T.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.48, metalness: 0.18 });
  const trim = new T.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.4, metalness: 0.45 });
  const shell = new T.Mesh(new T.BoxGeometry(0.15, 0.085, 0.2), shellMat);
  shell.position.y = 0.0425;
  group.add(shell);
  for (let i = 0; i < 4; i += 1) {
    const rib = new T.Mesh(new T.BoxGeometry(0.154, 0.01, 0.012), trim);
    rib.position.set(0, 0.02 + i * 0.018, 0);
    group.add(rib);
  }
  const handle = new T.Mesh(new T.TorusGeometry(0.032, 0.005, 6, 12, Math.PI), trim);
  handle.rotation.z = Math.PI;
  handle.position.set(0, 0.092, 0);
  group.add(handle);
  const latch = new T.Mesh(new T.BoxGeometry(0.018, 0.014, 0.028), trim);
  latch.position.set(0.078, 0.05, 0);
  group.add(latch);
  return group;
}

function usbDrive(T: ThreeNS) {
  const group = new T.Group();
  group.name = "usb-cd-drive";
  const body = new T.Mesh(
    new T.BoxGeometry(0.158, 0.016, 0.142),
    new T.MeshStandardMaterial({ color: 0xc5c8ce, roughness: 0.32, metalness: 0.72 }),
  );
  body.position.y = 0.008;
  group.add(body);
  const slot = new T.Mesh(
    new T.BoxGeometry(0.11, 0.003, 0.006),
    new T.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.3 }),
  );
  slot.position.set(0, 0.0165, 0.04);
  group.add(slot);
  const tongue = new T.Mesh(
    new T.BoxGeometry(0.012, 0.004, 0.02),
    new T.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.28, metalness: 0.8 }),
  );
  tongue.position.set(-0.05, 0.008, -0.08);
  group.add(tongue);
  return group;
}
