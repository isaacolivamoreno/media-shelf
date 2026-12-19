import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { forwardRef, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef, type MutableRefObject, type Ref } from "react";
import * as THREE from "three";
import { BOOTH_ID } from "../../../shared/gear";
import type { MediaItem } from "../../../shared/types";
import { ShelfContext, type RoomView } from "../shelfState";
import { createBooth } from "./devices/booth";
import { calmTextures, disposeTree } from "./devices/registry";
import { adaptivePixelRatio, configureRenderer, isMobileDevice } from "./render-hygiene.js";
import { publishSimClick } from "../ui/roomHover";
import type { SimController } from "./devices/sim-character";
import { crateTitles, deckSideOf, handleRoomRole, roleOf } from "./roomHit";
import { MediaModel } from "./models";
import { sharedBlob } from "./textures";
import type { DeckId } from "./vinylBooth";

export type ShelfHandle = {
  nudge: (direction: -1 | 1) => void;
};

type SceneProps = {
  items: MediaItem[];
  focusId: string | null;
  mobile: boolean;
  reduceMotion: boolean;
  filterKey: string;
  revealId: string | null;
  playing: boolean;
  deck: DeckId;
  onFocus: (id: string) => void;
  onClear: () => void;
  onHover: (id: string | null) => void;
  onRevealHandled: () => void;
};

type Layout = {
  centers: number[];
  width: number;
};

function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function itemSpan(item: MediaItem): number {
  if (item.customModelId === BOOTH_ID) return 2.75;
  if (item.customModelId) return 2.32;
  if (item.type === "cassette") return 1.86;
  return 2.02;
}

export function buildLayout(items: MediaItem[]): Layout {
  const centers: number[] = [];
  let cursor = 0;
  for (const item of items) {
    const span = itemSpan(item);
    centers.push(cursor + span / 2);
    cursor += span;
  }
  return { centers, width: cursor };
}

function panRange(layout: Layout) {
  if (layout.centers.length === 0) return { min: 0, max: 0 };
  return { min: layout.centers[0] ?? 0, max: layout.centers[layout.centers.length - 1] ?? 0 };
}

const ROOM_PRESETS: Record<RoomView, { cam: [number, number, number]; look: [number, number, number] }> = {
  room: { cam: [0.15, 1.92, 4.35], look: [0.05, 0.82, 0.35] },
  desk: { cam: [0.12, 1.62, 2.15], look: [0.04, 0.92, 0.02] },
  bay: { cam: [1.42, 1.28, 1.72], look: [2.84, 0.74, 0.94] },
  bed: { cam: [0.42, 1.42, 2.05], look: [-0.22, 0.52, 3.54] },
  deck: { cam: [0.05, 1.42, 1.35], look: [0.0, 0.92, 0.04] },
  mixer: { cam: [0.02, 1.38, 1.22], look: [0.0, 0.9, 0.02] },
  crate: { cam: [-1.36, 0.72, 0.62], look: [-1.52, 0.31, -0.16] },
  rack: { cam: [1.42, 1.28, 1.72], look: [2.84, 0.74, 0.94] },
  shelf: { cam: [-0.48, 0.92, 3.16], look: [-1.96, 0.2, 3.16] },
  tv: { cam: [0.08, 1.48, 1.55], look: [0.0, 1.72, -0.58] },
  lamp: { cam: [0.95, 1.42, 1.15], look: [0.74, 1.12, -0.24] },
  korg: { cam: [0.42, 1.32, 1.18], look: [-0.01, 0.9, 0.21] },
  // Close, angled hover over one Roland 909 deck (left Deck A, right Deck B).
  deckA: { cam: [-0.5, 1.4, 0.66], look: [-0.5, 0.95, 0.02] },
  deckB: { cam: [0.46, 1.4, 0.8], look: [0.46, 0.95, 0.155] },
};

const ROOM_WALL = {
  left: -2.35,
  right: 2.35,
  bay: 3.1,
  back: -0.62,
  front: 4.9,
  ceiling: 2.75,
  bayZ0: 0.35,
  bayZ1: 3.35,
};

function pushOutOfBox(
  point: THREE.Vector3,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
) {
  if (point.x <= minX || point.x >= maxX || point.y <= minY || point.y >= maxY || point.z <= minZ || point.z >= maxZ) return;
  const faces = [
    { dist: point.x - minX, apply: () => { point.x = minX; } },
    { dist: maxX - point.x, apply: () => { point.x = maxX; } },
    { dist: point.z - minZ, apply: () => { point.z = minZ; } },
    { dist: maxZ - point.z, apply: () => { point.z = maxZ; } },
  ];
  faces.sort((a, b) => a.dist - b.dist)[0]?.apply();
}

function clampRoomCamera(point: THREE.Vector3) {
  const inset = 0.4;
  point.y = clamp(point.y, 0.42, ROOM_WALL.ceiling - 0.28);
  point.z = clamp(point.z, ROOM_WALL.back + inset, ROOM_WALL.front - inset);
  const inBay = point.z >= ROOM_WALL.bayZ0 && point.z <= ROOM_WALL.bayZ1;
  const maxX = (inBay ? ROOM_WALL.bay : ROOM_WALL.right) - inset;
  point.x = clamp(point.x, ROOM_WALL.left + inset, maxX);
  pushOutOfBox(point, -0.98, 0.98, 0.2, 1.12, -0.48, 0.48);
  pushOutOfBox(point, 1.68, 2.28, 0.1, 2.2, -0.62, -0.22);
  if (point.z > 2.85 && point.z < 4.25 && point.x < -1.78) point.x = -1.78;
  point.z = clamp(point.z, ROOM_WALL.back + inset, ROOM_WALL.front - inset);
  point.x = clamp(point.x, ROOM_WALL.left + inset, maxX);
}

function clampRoomTarget(point: THREE.Vector3) {
  point.y = clamp(point.y, 0.12, 2.35);
  point.z = clamp(point.z, ROOM_WALL.back + 0.18, ROOM_WALL.front - 0.18);
  const inBay = point.z >= ROOM_WALL.bayZ0 && point.z <= ROOM_WALL.bayZ1;
  const maxX = (inBay ? ROOM_WALL.bay : ROOM_WALL.right) - 0.16;
  point.x = clamp(point.x, ROOM_WALL.left + 0.16, maxX);
}

function roomReady(node: THREE.Object3D) {
  return node.scale.x > 0.98 && node.position.lengthSq() < 0.0025;
}

function typingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function isRoomItem(item: { type: string; customModelId: string | null } | undefined) {
  return Boolean(item && (item.type === "vinyl" || item.customModelId === BOOTH_ID));
}

export const ShelfScene = forwardRef<ShelfHandle, SceneProps>(function ShelfScene(props, ref) {
  const mobileGpu = props.mobile || isMobileDevice();
  const [contextLost, setContextLost] = useState(false);
  const canvasCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      canvasCleanupRef.current?.();
      canvasCleanupRef.current = null;
    };
  }, []);

  return (
    <>
      <Canvas
        dpr={mobileGpu ? [1, Math.min(1.25, adaptivePixelRatio({ mobile: true }))] : [1, adaptivePixelRatio({ mobile: false })]}
        gl={{
          antialias: !mobileGpu,
          alpha: true,
          powerPreference: mobileGpu ? "default" : "high-performance",
          stencil: false,
          failIfMajorPerformanceCaveat: false,
        }}
        camera={{ position: [0.15, 1.92, 4.35], fov: 52, near: 0.12, far: 80 }}
        performance={{ min: mobileGpu ? 0.5 : 0.6 }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          configureRenderer(gl, { exposure: 1.08, shadows: false, mobile: mobileGpu });
          (window as unknown as { __msRendererInfo?: () => { textures: number; geometries: number } }).__msRendererInfo = () => ({
            textures: gl.info.memory.textures,
            geometries: gl.info.memory.geometries,
          });
          canvasCleanupRef.current?.();
          const el = gl.domElement;
          const onLost = (event: Event) => {
            event.preventDefault();
            setContextLost(true);
          };
          const onRestored = () => {
            setContextLost(false);
          };
          el.addEventListener("webglcontextlost", onLost, false);
          el.addEventListener("webglcontextrestored", onRestored, false);
          canvasCleanupRef.current = () => {
            el.removeEventListener("webglcontextlost", onLost, false);
            el.removeEventListener("webglcontextrestored", onRestored, false);
          };
        }}
      >
        <World {...props} handle={ref} />
      </Canvas>
      {contextLost ? (
        <div
          role="alert"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 40,
            display: "grid",
            placeItems: "center",
            padding: "24px",
            background: "rgba(18, 16, 14, 0.92)",
            color: "#f4f1ea",
            textAlign: "center",
          }}
        >
          <div style={{ maxWidth: 320, display: "grid", gap: 12 }}>
            <strong style={{ fontSize: 16 }}>3D view paused to save memory</strong>
            <span style={{ fontSize: 13, color: "rgba(244, 241, 234, 0.78)" }}>
              Your browser reset the WebGL context. Tap below to restore the room.
            </span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: "10px 16px",
                borderRadius: 999,
                border: "none",
                background: "#f4f1ea",
                color: "#161412",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Reload room
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
});

function World({ handle, ...props }: SceneProps & { handle: Ref<ShelfHandle> }) {
  const motion = useRef({ pan: 0, panTarget: 0 });
  const rotations = useRef(new Map<string, { x: number; y: number }>());
  const focusRef = useRef(props.focusId);
  const onFocusRef = useRef(props.onFocus);
  const onClearRef = useRef(props.onClear);
  const onRevealRef = useRef(props.onRevealHandled);
  const itemsRef = useRef(props.items);
  const layout = useMemo(() => buildLayout(props.items), [props.items]);
  const layoutRef = useRef(layout);
  focusRef.current = props.focusId;
  onFocusRef.current = props.onFocus;
  onClearRef.current = props.onClear;
  onRevealRef.current = props.onRevealHandled;
  itemsRef.current = props.items;
  layoutRef.current = layout;
  const centered = useRef(false);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    if (centered.current || props.items.length === 0) return;
    const next = buildLayout(props.items);
    const range = panRange(next);
    const mid = (range.min + range.max) / 2;
    motion.current.pan = mid;
    motion.current.panTarget = mid;
    centered.current = true;
  }, [props.items]);

  useEffect(() => {
    if (!centered.current) return;
    const range = panRange(layoutRef.current);
    motion.current.panTarget = (range.min + range.max) / 2;
  }, [props.filterKey]);

  useEffect(() => {
    if (!props.revealId) return;
    const index = props.items.findIndex((item) => item.id === props.revealId);
    if (index >= 0) motion.current.panTarget = layoutRef.current.centers[index] ?? motion.current.panTarget;
    onRevealRef.current();
  }, [props.revealId, props.items]);

  useEffect(() => {
    if (!props.focusId) return;
    const item = itemsRef.current.find((entry) => entry.id === props.focusId);
    const rot = rotations.current.get(props.focusId) ?? { x: 0.08, y: 0.42 };
    if (item && isRoomItem(item)) {
      rot.x = 0;
      rot.y = 0;
    } else if (item?.customModelId) {
      rot.x = 0.2;
      rot.y = 0.62;
    } else if (item?.type === "movie") {
      rot.x = 0.05;
      rot.y = 0.55;
    } else {
      rot.x = 0.05;
      rot.y = 0.38;
    }
    rotations.current.set(props.focusId, rot);
  }, [props.focusId]);

  useImperativeHandle(handle, () => ({
    nudge(direction) {
      const centers = layoutRef.current.centers;
      if (centers.length === 0) return;
      const current = motion.current.panTarget;
      let index = 0;
      let best = Infinity;
      centers.forEach((center, i) => {
        const distance = Math.abs(center - current);
        if (distance < best) {
          best = distance;
          index = i;
        }
      });
      const next = clamp(index + direction, 0, centers.length - 1);
      motion.current.panTarget = centers[next] ?? current;
    },
  }));

  const roomAnchor = useRef<THREE.Group | null>(null);
  const orbit = useRef({
    cam: new THREE.Vector3(...ROOM_PRESETS.room.cam),
    look: new THREE.Vector3(...ROOM_PRESETS.room.look),
  });
  const seenNonce = useRef<number | null>(null);
  const seenFocus = useRef<string | null | undefined>(undefined);
  const { gl } = useThree();
  const roomNow = () => isRoomItem(itemsRef.current.find((item) => item.id === focusRef.current));
  useEffect(() => {
    const element = gl.domElement;
    const onWheel = (event: WheelEvent) => {
      if (roomNow()) return;
      if (focusRef.current) return;
      event.preventDefault();
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const range = panRange(layoutRef.current);
      motion.current.panTarget = clamp(motion.current.panTarget + delta * 0.0032, range.min, range.max);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [gl]);

  const cinema = useContext(ShelfContext);
  useFrame((_, dt) => {
    if (cinema?.shot) return;
    const perspective = camera as THREE.PerspectiveCamera;
    const applyLens = (fov: number, near: number) => {
      if (perspective.isPerspectiveCamera && (perspective.fov !== fov || perspective.near !== near)) {
        perspective.fov = fov;
        perspective.near = near;
        perspective.updateProjectionMatrix();
      }
    };
    if (seenFocus.current !== focusRef.current) {
      seenFocus.current = focusRef.current;
      const preset = ROOM_PRESETS.room;
      orbit.current.cam.set(...preset.cam);
      orbit.current.look.set(...preset.look);
    }
    const nonce = cinema?.roomNonce ?? 0;
    if (seenNonce.current !== nonce) {
      seenNonce.current = nonce;
      const preset = ROOM_PRESETS[cinema?.roomView ?? "room"];
      orbit.current.cam.set(...preset.cam);
      orbit.current.look.set(...preset.look);
    }
    const focused = itemsRef.current.find((item) => item.id === focusRef.current);
    const inside = isRoomItem(focused);
    if (inside && roomAnchor.current) {
      applyLens(52, 0.12);
      return;
    }
    applyLens(30, 0.12);
    const range = panRange(layoutRef.current);
    motion.current.panTarget = clamp(motion.current.panTarget, range.min, range.max);
    motion.current.pan = damp(motion.current.pan, motion.current.panTarget, props.reduceMotion ? 12 : 7, dt);
    const booth = focused?.customModelId === BOOTH_ID;
    camera.position.z = damp(camera.position.z, booth ? 8.4 : 6.7, props.reduceMotion ? 10 : 3.4, dt);
    camera.position.y = damp(camera.position.y, booth ? 1.7 : 0.92, props.reduceMotion ? 10 : 3.4, dt);
    camera.lookAt(0, booth ? 0.55 : 0.38, booth ? 0.4 : 0);
  });

  const startGesture = (event: { clientX: number; clientY: number; pointerId: number }, id: string | null) => {
    if (roomNow()) return;
    const startX = event.clientX;
    const pointerId = event.pointerId;
    const panStart = motion.current.panTarget;
    let moved = 0;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startX;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(ev.clientY - event.clientY));
      if (focusRef.current && id === focusRef.current && roomNow()) {
        const offset = orbit.current.cam.clone().sub(orbit.current.look);
        const radius = Math.max(0.75, offset.length());
        let yaw = Math.atan2(offset.x, offset.z);
        let pitch = Math.asin(clamp(offset.y / radius, -0.95, 0.95));
        yaw -= ev.movementX * 0.005;
        pitch = clamp(pitch + ev.movementY * 0.003, -0.2, 0.72);
        const cp = Math.cos(pitch);
        orbit.current.cam.set(
          orbit.current.look.x + Math.sin(yaw) * cp * radius,
          orbit.current.look.y + Math.sin(pitch) * radius,
          orbit.current.look.z + Math.cos(yaw) * cp * radius,
        );
        clampRoomCamera(orbit.current.cam);
      } else if (focusRef.current && id === focusRef.current) {
        const rot = rotations.current.get(id) ?? { x: 0.08, y: 0.4 };
        rot.y += ev.movementX * 0.01;
        rot.x = clamp(rot.x + ev.movementY * 0.0045, -0.55, 0.85);
        rotations.current.set(id, rot);
      } else if (!focusRef.current) {
        const range = panRange(layoutRef.current);
        motion.current.panTarget = clamp(panStart - dx * 0.012, range.min, range.max);
      }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (ev.pointerId !== pointerId) return;
      if (moved < 8) {
        if (id) onFocusRef.current(id);
        else if (focusRef.current) onClearRef.current();
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const range = panRange(layout);
  const shelfWidth = Math.max(18, (range.max - range.min) * 2 + 12);
  const focusedItem = props.focusId ? props.items.find((item) => item.id === props.focusId) : undefined;
  const inspectingGear = Boolean(focusedItem?.customModelId && !isRoomItem(focusedItem));

  if (cinema?.shot) {
    return (
      <>
        <hemisphereLight args={["#fff6ec", "#2a241c", 0.55]} />
        <directionalLight position={[4, 6, 4]} intensity={1.6} color={"#fff4e8"} />
        <Environment resolution={props.mobile ? 64 : 128} frames={1} environmentIntensity={0.5}>
          <Lightformer form="rect" intensity={2.2} position={[0, 2.2, 3]} scale={[6, 2, 1]} color="#fff8f1" />
          <Lightformer form="rect" intensity={1.1} position={[2.4, 1.4, -1]} scale={[2, 2, 1]} color="#ffd0a4" />
        </Environment>
        <CinemaRoom shot={cinema.shot} disc={cinema.disc} reduceMotion={props.reduceMotion} />
      </>
    );
  }

  return (
    <>
      <hemisphereLight args={["#fff6ec", "#2a241c", 0.72]} />
      <directionalLight position={[4.5, 6.5, 4]} intensity={2.35} color={"#fff8f0"} />
      <directionalLight position={[-5, 2.4, 3]} intensity={0.7} color={"#d5e0f4"} />
      <directionalLight position={[0.5, 2.2, -4]} intensity={0.85} color={"#ffd8b4"} />
      <Environment resolution={props.mobile ? 64 : 128} frames={1} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={2.4} position={[0, 2.4, 3]} scale={[8, 3, 1]} color="#fff8f1" />
        <Lightformer form="rect" intensity={1} position={[-4, 1, 1]} scale={[3, 2, 1]} color="#d7e3f8" />
        <Lightformer form="rect" intensity={1.3} position={[3.5, 1.2, -2]} scale={[3, 2.4, 1]} color="#ffc9a2" />
      </Environment>
      {isRoomItem(props.items.find((item) => item.id === props.focusId)) ? (
        <RoomRig roomAnchor={roomAnchor} reduceMotion={props.reduceMotion} mobile={props.mobile} />
      ) : null}
      <mesh
        position={[0, 0.55, -1.6]}
        onPointerDown={(event) => {
          event.stopPropagation();
          startGesture(event, null);
        }}
      >
        <planeGeometry args={[Math.max(40, shelfWidth), 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* Hide the shelf plank while an Audio Gear model is being inspected so it floats freely. */}
      <mesh position={[0, -0.08, 0.02]} visible={!inspectingGear}>
        <boxGeometry args={[shelfWidth, 0.16, 3.1]} />
        <meshStandardMaterial color="#4e453c" roughness={0.62} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.005, 1.5]} visible={!inspectingGear}>
        <boxGeometry args={[shelfWidth, 0.018, 0.045]} />
        <meshStandardMaterial color="#c6b394" roughness={0.4} metalness={0.18} />
      </mesh>
      {props.items.map((item, index) => (
        <ShelfItem
          key={item.id}
          item={item}
          homeX={layout.centers[index] ?? 0}
          motion={motion}
          rotations={rotations}
          focused={props.focusId === item.id}
          dimmed={Boolean(props.focusId) && props.focusId !== item.id}
          mobile={props.mobile}
          reduceMotion={props.reduceMotion}
          playing={props.playing}
          deck={props.deck}
          onHover={props.onHover}
          onPointerDown={(event) => {
            event.stopPropagation();
            startGesture(event, item.id);
          }}
          roomAnchor={roomAnchor}
        />
      ))}
    </>
  );
}

function ShelfItem({
  item,
  homeX,
  motion,
  rotations,
  focused,
  dimmed,
  mobile,
  reduceMotion,
  playing,
  deck,
  onHover,
  onPointerDown,
  roomAnchor,
}: {
  item: MediaItem;
  homeX: number;
  motion: MutableRefObject<{ pan: number; panTarget: number }>;
  rotations: MutableRefObject<Map<string, { x: number; y: number }>>;
  focused: boolean;
  dimmed: boolean;
  mobile: boolean;
  reduceMotion: boolean;
  playing: boolean;
  deck: DeckId;
  onHover: (id: string | null) => void;
  onPointerDown: (event: { clientX: number; clientY: number; pointerId: number; stopPropagation: () => void }) => void;
  roomAnchor: MutableRefObject<THREE.Group | null>;
}) {
  const group = useRef<THREE.Group>(null);
  const ready = useRef(false);
  const booth = item.customModelId === BOOTH_ID;
  const gear = Boolean(item.customModelId);
  const live = item.type === "vinyl";
  const wide = item.type === "cd" || (gear && !booth);
  useFrame((_, dt) => {
    const node = group.current;
    if (!node) return;
    const shelfX = homeX - motion.current.pan;
    const inside = focused && (live || booth);
    if (inside) {
      node.position.set(0, 0, 0);
      node.scale.setScalar(1);
      node.rotation.set(0, 0, 0);
      ready.current = true;
      return;
    }
    // Inspected Audio Gear floats centered in mid-air; the shelf plank is hidden while inspecting.
    const floatGear = focused && gear && !booth;
    const targetX = floatGear ? 0 : focused ? (mobile ? 0 : wide ? -1.25 : -1.05) : shelfX;
    const targetY = floatGear ? (mobile ? 0.62 : 0.42) : focused ? (mobile ? 0.48 : 0.02) : 0;
    const targetZ = focused ? 0.55 : booth ? -0.35 : 0;
    const targetS = focused ? (mobile ? 0.98 : wide ? 1.04 : 1.14) : booth ? 0.28 : 1;
    const rot = rotations.current.get(item.id);
    // Front controls face the viewer, with only a gentle tilt, for every Audio Gear item.
    const destY = focused ? (rot?.y ?? 0.4) : booth ? 0.35 : gear ? 0 : 0.42;
    const destX = focused ? (rot?.x ?? 0.08) : booth ? 0.08 : gear ? 0.06 : 0;
    const lambda = reduceMotion ? 12 : 4.4;
    if (!ready.current) {
      node.position.set(targetX, targetY, targetZ);
      node.scale.setScalar(targetS);
      node.rotation.set(destX, destY, 0);
      ready.current = true;
      return;
    }
    node.position.x = damp(node.position.x, targetX, lambda, dt);
    node.position.y = damp(node.position.y, targetY, lambda, dt);
    node.position.z = damp(node.position.z, targetZ, lambda, dt);
    const scale = damp(node.scale.x, targetS, lambda, dt);
    node.scale.setScalar(scale);
    node.rotation.x = damp(node.rotation.x, destX, lambda, dt);
    node.rotation.y = damp(node.rotation.y, destY, lambda, dt);
  });

  const shadowWidth = booth ? 1.15 : gear ? 0.82 : item.type === "cassette" ? 0.85 : 0.62;
  const showModel = !(dimmed && booth);
  return (
    <group
      ref={(node) => {
        group.current = node;
        if (node && focused && (live || booth)) roomAnchor.current = node;
      }}
      visible={!dimmed}
      onPointerDown={onPointerDown}
      onPointerOver={(event) => {
        event.stopPropagation();
        onHover(item.id);
        document.body.style.cursor = focused ? "grab" : "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "";
      }}
    >
      {(focused && (live || booth)) || (focused && gear && !booth) ? null : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0.08]}>
          <circleGeometry args={[shadowWidth, 28]} />
          <meshBasicMaterial map={sharedBlob()} transparent depthWrite={false} />
        </mesh>
      )}
      {showModel ? <MediaModel
        item={item}
        focused={focused}
        reduceMotion={reduceMotion}
        playing={playing}
        deck={deck}
        texSize={focused ? (mobile ? 640 : 768) : mobile ? 256 : 384}
      /> : null}
    </group>
  );
}

function RoomRig({
  roomAnchor,
  reduceMotion,
  mobile,
}: {
  roomAnchor: MutableRefObject<THREE.Group | null>;
  reduceMotion: boolean;
  mobile: boolean;
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const shelf = useContext(ShelfContext);
  const { camera, gl } = useThree();
  const keys = useRef(new Set<string>());
  const glide = useRef<{ cam: THREE.Vector3; look: THREE.Vector3 } | null>(null);
  const seen = useRef<number | null>(null);
  const placed = useRef(false);
  const crateModeRef = useRef(false);
  crateModeRef.current = Boolean(shelf?.crateMode);

  useEffect(() => {
    const control = controls.current;
    if (!control) return;
    let locking = false;
    const keepInside = () => {
      if (locking) return;
      locking = true;
      const before = camera.position.clone();
      clampRoomCamera(camera.position);
      control.target.add(camera.position.clone().sub(before));
      clampRoomTarget(control.target);
      locking = false;
    };
    control.addEventListener("change", keepInside);
    return () => control.removeEventListener("change", keepInside);
  }, [camera]);

  useEffect(() => {
    const element = gl.domElement;
    const down = (event: KeyboardEvent) => {
      if (typingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "shift") keys.current.add("shift");
      if (!["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) return;
      event.preventDefault();
      keys.current.add(key);
    };
    const up = (event: KeyboardEvent) => {
      keys.current.delete(event.key.toLowerCase());
    };
    const clear = () => keys.current.clear();
    const stopMenu = (event: Event) => event.preventDefault();
    const cancelGlide = () => {
      glide.current = null;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    element.addEventListener("contextmenu", stopMenu);
    element.addEventListener("pointerdown", cancelGlide);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      element.removeEventListener("contextmenu", stopMenu);
      element.removeEventListener("pointerdown", cancelGlide);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const node = roomAnchor.current;
    const control = controls.current;
    if (!node || !control) return;
    node.updateWorldMatrix(true, false);
    if (!roomReady(node)) return;

    control.zoomToCursor = true;
    control.mouseButtons.LEFT = keys.current.has("shift") ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    const busy = gl.domElement.dataset.roomControl === "1";
    // While digging through the Amoeba crate, drags and swipes flip records instead of orbiting.
    control.enabled = !busy && !glide.current && !crateModeRef.current;

    const nonce = shelf?.roomNonce ?? 0;
    if (seen.current !== nonce) {
      seen.current = nonce;
      const preset = ROOM_PRESETS[shelf?.roomView ?? "room"];
      const cam = new THREE.Vector3(...preset.cam);
      const look = new THREE.Vector3(...preset.look);
      node.localToWorld(cam);
      node.localToWorld(look);
      clampRoomCamera(cam);
      clampRoomTarget(look);
      if (!placed.current) {
        camera.position.copy(cam);
        control.target.copy(look);
        camera.lookAt(look);
        glide.current = null;
        placed.current = true;
      } else {
        glide.current = { cam, look };
      }
    }

    if (glide.current) {
      const k = 1 - Math.exp(-(reduceMotion ? 12 : 4.2) * dt);
      camera.position.lerp(glide.current.cam, k);
      control.target.lerp(glide.current.look, k);
      camera.lookAt(control.target);
      if (camera.position.distanceTo(glide.current.cam) < 0.015 && control.target.distanceTo(glide.current.look) < 0.015) {
        camera.position.copy(glide.current.cam);
        control.target.copy(glide.current.look);
        glide.current = null;
        control.enabled = !busy;
      }
    } else if (!busy) {
      const pressed = keys.current;
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 0.0001) forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      const step = (reduceMotion ? 1.35 : 2.15) * dt;
      const move = new THREE.Vector3();
      if (pressed.has("w") || pressed.has("arrowup")) move.add(forward);
      if (pressed.has("s") || pressed.has("arrowdown")) move.sub(forward);
      if (pressed.has("d") || pressed.has("arrowright")) move.add(right);
      if (pressed.has("a") || pressed.has("arrowleft")) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(step);
        camera.position.add(move);
        control.target.add(move);
      }
    }

    const before = camera.position.clone();
    clampRoomCamera(camera.position);
    control.target.add(camera.position.clone().sub(before));
    clampRoomTarget(control.target);
    control.update();
    (window as Window & { __roomPose?: { x: number; y: number; z: number; tx: number; ty: number; tz: number } }).__roomPose = {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
      tx: control.target.x,
      ty: control.target.y,
      tz: control.target.z,
    };
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      // Slightly calmer orbit and pinch on phones so one-finger drags and two-finger pinches feel controlled.
      rotateSpeed={mobile ? 0.7 : 0.95}
      panSpeed={mobile ? 0.85 : 1.05}
      zoomSpeed={mobile ? 0.9 : 1.1}
      enablePan
      screenSpacePanning
      minDistance={0.42}
      maxDistance={5.4}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2 - 0.08}
      mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
    />
  );
}

function CinemaRoom({
  shot,
  disc,
  reduceMotion,
}: {
  shot: "wide" | "player" | "tv";
  disc: number;
  reduceMotion: boolean;
}) {
  const built = useMemo(() => {
    const booth = createBooth(THREE);
    calmTextures(booth.group);
    return booth;
  }, []);
  const shown = useRef(0);
  const look = useRef(new THREE.Vector3());
  const shelf = useContext(ShelfContext);
  const { camera, scene } = useThree();
  useEffect(() => () => disposeTree(built.group), [built]);
  useFrame(({ clock }, dt) => {
    const speed = reduceMotion ? 9 : shot === "tv" ? 4.4 : 3.1;
    shown.current += (disc - shown.current) * (1 - Math.exp(-speed * dt));
    built.setDisc(shown.current);
    built.setLamp(true);
    built.animate(clock.elapsedTime, false);
    const sim = built.group.userData.sim as SimController | undefined;
    if (sim) sim.update(dt, clock.elapsedTime, { cameraPosition: camera.position, musicPlaying: false });
    const anchor = scene.getObjectByName(shot === "player" ? "room-player" : shot === "tv" ? "room-tv" : "room-desk");
    if (!anchor) return;
    const perspective = camera as THREE.PerspectiveCamera;
    const fov = shot === "player" ? 32 : shot === "tv" ? 34 : 44;
    if (perspective.isPerspectiveCamera && perspective.fov !== fov) {
      perspective.fov = fov;
      perspective.near = 0.12;
      perspective.updateProjectionMatrix();
    }
    const point = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    anchor.getWorldPosition(point);
    anchor.getWorldQuaternion(quat);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    const dist = shot === "player" ? 0.62 : shot === "tv" ? 1.45 : 2.65;
    const lift = shot === "player" ? 0.1 : shot === "tv" ? 0.04 : 1.25;
    const dest = point.clone().addScaledVector(forward, dist);
    dest.y += lift;
    const lookTarget = shot === "wide" ? point.clone().add(new THREE.Vector3(0, 0.9, 0.35)) : point;
    camera.position.lerp(dest, 1 - Math.exp(-speed * dt));
    look.current.lerp(lookTarget, 1 - Math.exp(-speed * dt));
    camera.lookAt(look.current);
  });
  return (
    <primitive
      object={built.group}
      onPointerDown={(event: ThreeEvent<PointerEvent>) => {
        const control = roleOf(event.object);
        const role = control?.userData.role;
        if (!control || typeof role !== "string") return;
        if (shelf && handleRoomRole(role, shelf, crateTitles(control), deckSideOf(control))) {
          event.stopPropagation();
          return;
        }
        const toggle = control.userData.toggleLamp;
        if (role === "lamp" && typeof toggle === "function") {
          event.stopPropagation();
          toggle();
        }
      }}
    />
  );
}
