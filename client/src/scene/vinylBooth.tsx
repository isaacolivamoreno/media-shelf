import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { ShelfContext } from "../shelfState";
import { createBooth, type BoothModel } from "./devices/booth";
import { calmTextures, disposeTree } from "./devices/registry";
import { crateTitles, deckSideOf, handleRoomRole, roleOf } from "./roomHit";
import { ROLE_LABELS, publishRoomHover, publishSimClick } from "../ui/roomHover";
import type { SimController } from "./devices/sim-character";
import { useCoverMap } from "./textures";

export type DeckId = "a" | "b";

function pointerRay(event: PointerEvent, camera: THREE.Camera, element: HTMLCanvasElement) {
  const rect = element.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
  return raycaster;
}

type RecordDisc = {
  group: THREE.Group;
  paint: (cover: CanvasImageSource | null, title: string) => void;
};

function makeRecord(): RecordDisc {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(149, 96),
    new THREE.MeshStandardMaterial({
      map: texture,
      color: "#ffffff",
      roughness: 0.38,
      metalness: 0.22,
      transparent: true,
      alphaTest: 0.4,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.7;
  top.renderOrder = 3;
  const edge = new THREE.Mesh(
    new THREE.CylinderGeometry(149, 149, 1.15, 80, 1, true),
    new THREE.MeshStandardMaterial({ color: "#101010", roughness: 0.5, metalness: 0.12, side: THREE.DoubleSide }),
  );
  const group = new THREE.Group();
  group.name = "playing-record";
  group.add(edge, top);

  const paint = (cover: CanvasImageSource | null, title: string) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = canvas.width;
    const center = size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#101010";
    ctx.beginPath();
    ctx.arc(center, center, center - 1, 0, Math.PI * 2);
    ctx.fill();
    for (let radius = center * 0.36; radius < center - 3; radius += 2.4) {
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.strokeStyle = radius % 4.8 < 2.4 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.45)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, center * 0.4, 0, Math.PI * 2);
    ctx.clip();
    if (cover) {
      ctx.drawImage(cover, center * 0.6, center * 0.6, center * 0.8, center * 0.8);
    } else {
      ctx.fillStyle = "#f3ecdf";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#1c1916";
      ctx.font = "600 54px Outfit, DejaVu Sans, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = title.length > 18 ? `${title.slice(0, 16)}...` : title;
      ctx.fillText(label, center, center);
    }
    ctx.restore();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(center, center, center * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    texture.needsUpdate = true;
  };

  return { group, paint };
}

function Jacket({ front, back }: { front: THREE.Texture | null; back: THREE.Texture | null }) {
  const size = 0.3;
  const depth = 0.05;
  const cover = front ?? back;
  const face = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide }), []);
  useLayoutEffect(() => {
    face.map = cover;
    face.color.set(cover ? "#ffffff" : "#1a1714");
    face.needsUpdate = true;
    if (cover) cover.needsUpdate = true;
  }, [cover, face]);
  useEffect(() => () => face.dispose(), [face]);
  return (
    <group rotation={[-0.12, 0.35, 0.02]}>
      <RoundedBox args={[size, size, depth]} radius={0.012} smoothness={2} position={[0, size / 2, 0]}>
        <meshStandardMaterial color="#2a241c" roughness={0.74} />
      </RoundedBox>
      <mesh position={[0, size / 2, depth / 2 + 0.02]} material={face}>
        <planeGeometry args={[size - 0.05, size - 0.05]} />
      </mesh>
      <mesh position={[0, size / 2, -(depth / 2 + 0.02)]} rotation={[0, Math.PI, 0]} material={face}>
        <planeGeometry args={[size - 0.05, size - 0.05]} />
      </mesh>
    </group>
  );
}

export function VinylOnBooth({
  reduceMotion,
  texSize,
}: {
  reduceMotion: boolean;
  texSize: number;
}) {
  const state = useContext(ShelfContext);
  const mixer = state?.mixer ?? null;
  const snap = useSyncExternalStore(
    (listener) => (mixer ? mixer.subscribe(listener) : () => undefined),
    () => (mixer ? mixer.snapshot() : EMPTY_SNAP),
    () => EMPTY_SNAP,
  );
  const frontA = useCoverMap(snap.decks.a.cover, texSize);
  const frontB = useCoverMap(snap.decks.b.cover, texSize);
  const jacketCover = snap.focus === "b" ? snap.decks.b.cover : snap.decks.a.cover || snap.decks.b.cover;
  const jacketMap = useCoverMap(jacketCover, texSize);
  const built = useMemo(() => {
    const booth: BoothModel = createBooth(THREE);
    calmTextures(booth.group);
    return booth;
  }, []);
  const recordA = useMemo(() => makeRecord(), []);
  const recordB = useMemo(() => makeRecord(), []);
  const jacketAt = useMemo(() => {
    const anchor = built.group.getObjectByName("jacket-anchor");
    const point = new THREE.Vector3();
    if (anchor) {
      built.group.updateMatrixWorld(true);
      anchor.getWorldPosition(point);
    }
    return point;
  }, [built]);
  const drag = useRef<THREE.Object3D | null>(null);
  const pending = useRef<{ role: string; control: THREE.Object3D; target: THREE.Object3D; x: number; y: number; pointerId: number; travel: number } | null>(null);
  const { camera, gl } = useThree();

  useEffect(() => {
    const mount = (platter: THREE.Object3D, record: ReturnType<typeof makeRecord>) => {
      platter.add(record.group);
      const height = typeof platter.userData.recordY === "number" ? platter.userData.recordY : 95.2;
      record.group.position.set(0, height, 0);
    };
    mount(built.platters.a, recordA);
    mount(built.platters.b, recordB);
  }, [built, recordA, recordB]);

  useEffect(() => {
    recordA.paint((frontA?.image as CanvasImageSource | undefined) ?? null, snap.decks.a.title || "Deck A");
    recordA.group.visible = Boolean(snap.decks.a.itemId);
  }, [frontA, recordA, snap.decks.a.itemId, snap.decks.a.title]);

  useEffect(() => {
    recordB.paint((frontB?.image as CanvasImageSource | undefined) ?? null, snap.decks.b.title || "Deck B");
    recordB.group.visible = Boolean(snap.decks.b.itemId);
  }, [frontB, recordB, snap.decks.b.itemId, snap.decks.b.title]);

  useEffect(() => {
    return () => {
      recordA.group.removeFromParent();
      recordB.group.removeFromParent();
      disposeTree(recordA.group);
      disposeTree(recordB.group);
      disposeTree(built.group);
    };
  }, [built, recordA, recordB]);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      const pendingHit = pending.current;
      if (pendingHit && pendingHit.pointerId === event.pointerId) {
        pendingHit.travel = Math.max(pendingHit.travel, Math.hypot(event.clientX - pendingHit.x, event.clientY - pendingHit.y));
      }
      const control = drag.current;
      if (control && (control.userData.role === "vinyl-crate" || control.userData.role === "cd-rack" || control.userData.role === "ddj-sb3" || control.userData.role === "stanton-m203")) return;
      if (!control || !mixer) return;
      const raycaster = pointerRay(event, camera, gl.domElement);
      const parent = control.parent;
      if (!parent) return;
      parent.updateWorldMatrix(true, false);
      const normal = new THREE.Vector3(0, 1, 0).transformDirection(parent.matrixWorld);
      const origin = new THREE.Vector3();
      control.getWorldPosition(origin);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, origin), hit)) return;
      const local = parent.worldToLocal(hit);
      if (control.userData.role === "crossfader") {
        const home = Number(control.userData.homeX);
        const travel = Number(control.userData.travel) || 42;
        mixer.setCrossfade((local.x - (home - travel)) / (travel * 2));
      } else if (control.userData.role === "fader-a" || control.userData.role === "fader-b") {
        const top = Number(control.userData.topZ);
        const bot = Number(control.userData.botZ);
        const span = top - bot || 1;
        mixer.setTrim(control.userData.role === "fader-a" ? "a" : "b", (local.z - bot) / span);
      }
    };
    const up = (event: PointerEvent) => {
      drag.current = null;
      delete gl.domElement.dataset.roomControl;
      const hit = pending.current;
      if (!hit || hit.pointerId !== event.pointerId) return;
      pending.current = null;
      const travel = Math.max(hit.travel, Math.hypot(event.clientX - hit.x, event.clientY - hit.y));
      if (travel > 6) return;
      if (hit.role === "sim-character") {
        const sim = built.group.userData.sim as SimController | undefined;
        if (sim) publishSimClick(sim);
        return;
      }
      if (state && handleRoomRole(hit.role, state, crateTitles(hit.control), deckSideOf(hit.control), hit.target)) return;
      if (!mixer) return;
      if (hit.role === "lamp") {
        mixer.toggleLamp();
        return;
      }
      if (hit.role === "deck-a" || hit.role === "fader-a") mixer.setFocus("a");
      if (hit.role === "deck-b" || hit.role === "fader-b") mixer.setFocus("b");
    };
    const cancel = () => {
      pending.current = null;
      drag.current = null;
      delete gl.domElement.dataset.roomControl;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [camera, gl, mixer, state]);

  useEffect(() => {
    if (!built.setCrateVinyls || !state) return;
    built.setCrateVinyls(state.crateVinyls, state.crateIndex);
  }, [built, state?.crateVinyls, state?.crateIndex]);

  useFrame(({ clock }, delta) => {
    built.animateCrate?.(delta, Boolean(state?.crateMode), state?.crateScrub.current.cursor);
    const sim = built.group.userData.sim as SimController | undefined;
    if (sim) {
      const musicPlaying = Boolean(mixer && (mixer.decks.a.playing || mixer.decks.b.playing));
      sim.update(delta, clock.elapsedTime, { cameraPosition: camera.position, musicPlaying });
    }
    if (!mixer) return;
    const levels = reduceMotion ? null : mixer.sample();
    built.setLamp(mixer.lampOn);
    built.setCrossfader(mixer.crossfade);
    built.setTrim("a", mixer.decks.a.trim);
    built.setTrim("b", mixer.decks.b.trim);
    // Mixer lights follow the real transport, even with reduced motion.
    const anyPlaying = mixer.decks.a.playing || mixer.decks.b.playing;
    built.animatePlayback(clock.elapsedTime, {
      aPlaying: mixer.decks.a.playing && !reduceMotion,
      bPlaying: mixer.decks.b.playing && !reduceMotion,
      aProgress: mixer.decks.a.duration ? mixer.decks.a.current / mixer.decks.a.duration : 0,
      bProgress: mixer.decks.b.duration ? mixer.decks.b.current / mixer.decks.b.duration : 0,
      levels: anyPlaying ? levels : null,
    });
    setMixerLights(built.group, anyPlaying);
  });

  return (
    <group>
      <primitive
        object={built.group}
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          const control = roleOf(event.object);
          const role = control?.userData.role;
          if (!control || typeof role !== "string") return;
          if (role === "crossfader" || role === "fader-a" || role === "fader-b") {
            event.stopPropagation();
            drag.current = control;
            gl.domElement.dataset.roomControl = "1";
            if (role === "fader-a") mixer?.setFocus("a");
            if (role === "fader-b") mixer?.setFocus("b");
            return;
          }
          pending.current = { role, control, target: event.object, x: event.clientX, y: event.clientY, pointerId: event.pointerId, travel: 0 };
        }}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => {
          // Mouse and pen only: touch has no hover, and a tap should not leave a stale tooltip.
          if (event.pointerType === "touch" || event.buttons) {
            publishRoomHover(null);
            return;
          }
          const control = roleOf(event.object);
          const role = control?.userData.role;
          if (typeof role !== "string" || !ROLE_LABELS[role]) {
            publishRoomHover(null);
            gl.domElement.style.cursor = "";
            return;
          }
          gl.domElement.style.cursor = "pointer";
          publishRoomHover({ role, x: event.clientX, y: event.clientY });
        }}
        onPointerOut={() => {
          publishRoomHover(null);
          gl.domElement.style.cursor = "";
        }}
        onPointerLeave={() => {
          publishRoomHover(null);
          gl.domElement.style.cursor = "";
        }}
      />
      <group position={[jacketAt.x, jacketAt.y, jacketAt.z]}>
        <Jacket front={jacketMap} back={null} />
      </group>
    </group>
  );
}

// Pioneer DJM-600 light materials, cached per booth so idle frames stay cheap.
const mixerLightCache = new WeakMap<THREE.Object3D, THREE.MeshStandardMaterial[]>();

function mixerLights(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const cached = mixerLightCache.get(root);
  if (cached) return cached;
  let mixerGroup: THREE.Object3D | null = null;
  root.traverse((node) => {
    if (!mixerGroup && node.userData.role === "pioneer-djm-600") mixerGroup = node;
  });
  const mats: THREE.MeshStandardMaterial[] = [];
  (mixerGroup ?? root).traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of list) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std && std.emissive && std.emissive.getHex() !== 0 && !mats.includes(std)) mats.push(std);
    }
  });
  if (mixerGroup) mixerLightCache.set(root, mats);
  return mats;
}

function setMixerLights(root: THREE.Object3D, on: boolean) {
  for (const mat of mixerLights(root)) {
    if (!on) {
      if (mat.userData.litEmissive === undefined) mat.userData.litEmissive = mat.emissive.getHex();
      mat.emissiveIntensity = 0;
      mat.emissive.setHex(0x000000);
    } else if (typeof mat.userData.litEmissive === "number" && mat.emissive.getHex() === 0) {
      mat.emissive.setHex(mat.userData.litEmissive);
    }
  }
}

const EMPTY_DECK = {
  itemId: null as string | null,
  title: "",
  cover: null as string | null,
  tracks: [] as [],
  index: 0,
  playing: false,
  current: 0,
  duration: 0,
  trim: 0.85,
};

const EMPTY_SNAP = {
  focus: "a" as const,
  crossfade: 0.5,
  volume: 0.9,
  lampOn: true,
  decks: { a: EMPTY_DECK, b: EMPTY_DECK },
};
