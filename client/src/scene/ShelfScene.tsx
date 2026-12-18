import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { forwardRef, useContext, useEffect, useImperativeHandle, useMemo, useRef, type MutableRefObject, type Ref } from "react";
import * as THREE from "three";
import { BOOTH_ID } from "../../../shared/gear";
import type { MediaItem } from "../../../shared/types";
import { ShelfContext, type RoomView } from "../shelfState";
import { createBooth } from "./devices/booth";
import { calmTextures, disposeTree } from "./devices/registry";
import { crateTitles, handleRoomRole, roleOf } from "./roomHit";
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
  desk: { cam: [0.16, 1.78, 3.2], look: [0.1, 0.68, -0.04] },
  bay: { cam: [1.15, 1.36, 2.05], look: [2.62, 1.05, 1.05] },
  bed: { cam: [0.15, 1.32, 2.55], look: [-1.95, 0.82, 4.05] },
};

function clampRoom(point: THREE.Vector3) {
  point.x = clamp(point.x, -2.05, 2.15);
  point.y = clamp(point.y, 0.4, 2.4);
  point.z = clamp(point.z, -0.32, 4.55);
}

function isRoomItem(item: { type: string; customModelId: string | null } | undefined) {
  return Boolean(item && (item.type === "vinyl" || item.customModelId === BOOTH_ID));
}

export const ShelfScene = forwardRef<ShelfHandle, SceneProps>(function ShelfScene(props, ref) {
  return (
    <Canvas
      dpr={props.mobile ? [1, 1.25] : [1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", stencil: false, failIfMajorPerformanceCaveat: false }}
      camera={{ position: [0, 0.78, 6.6], fov: 30, near: 0.08, far: 80 }}
      performance={{ min: 0.6 }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        gl.shadowMap.enabled = false;
      }}
    >
      <World {...props} handle={ref} />
    </Canvas>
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
    cam: new THREE.Vector3(...ROOM_PRESETS.desk.cam),
    look: new THREE.Vector3(...ROOM_PRESETS.desk.look),
  });
  const lookSmooth = useRef(new THREE.Vector3(0, 0.9, 6));
  const camScratch = useRef(new THREE.Vector3());
  const lookScratch = useRef(new THREE.Vector3());
  const seenNonce = useRef<number | null>(null);
  const seenFocus = useRef<string | null | undefined>(undefined);
  const { gl } = useThree();
  const roomNow = () => isRoomItem(itemsRef.current.find((item) => item.id === focusRef.current));
  useEffect(() => {
    const element = gl.domElement;
    const onWheel = (event: WheelEvent) => {
      if (roomNow()) {
        event.preventDefault();
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        const offset = orbit.current.cam.clone().sub(orbit.current.look);
        const next = clamp(offset.length() * (delta > 0 ? 1.08 : 0.92), 0.75, 4.2);
        if (offset.length() > 0.001) {
          offset.setLength(next);
          orbit.current.cam.copy(orbit.current.look).add(offset);
          clampRoom(orbit.current.cam);
        }
        return;
      }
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
      const preset = ROOM_PRESETS.desk;
      orbit.current.cam.set(...preset.cam);
      orbit.current.look.set(...preset.look);
    }
    const nonce = cinema?.roomNonce ?? 0;
    if (seenNonce.current !== nonce) {
      const jump = seenNonce.current !== null && roomNow();
      seenNonce.current = nonce;
      const preset = ROOM_PRESETS[cinema?.roomView ?? "desk"];
      orbit.current.cam.set(...preset.cam);
      orbit.current.look.set(...preset.look);
      if (jump) {
        const node = roomAnchor.current;
        if (node) {
          node.updateWorldMatrix(true, false);
          camera.position.copy(node.localToWorld(camScratch.current.copy(orbit.current.cam)));
          lookSmooth.current.copy(node.localToWorld(lookScratch.current.copy(orbit.current.look)));
          camera.lookAt(lookSmooth.current);
        }
      }
    }
    const focused = itemsRef.current.find((item) => item.id === focusRef.current);
    const inside = isRoomItem(focused);
    if (inside && roomAnchor.current) {
      applyLens(46, 0.04);
      const node = roomAnchor.current;
      node.updateWorldMatrix(true, false);
      const cam = node.localToWorld(camScratch.current.copy(orbit.current.cam));
      const look = node.localToWorld(lookScratch.current.copy(orbit.current.look));
      const k = 1 - Math.exp(-(props.reduceMotion ? 11 : 3.4) * dt);
      camera.position.lerp(cam, k);
      lookSmooth.current.lerp(look, k);
      camera.lookAt(lookSmooth.current);
      return;
    }
    applyLens(30, 0.08);
    const range = panRange(layoutRef.current);
    motion.current.panTarget = clamp(motion.current.panTarget, range.min, range.max);
    motion.current.pan = damp(motion.current.pan, motion.current.panTarget, props.reduceMotion ? 12 : 7, dt);
    const booth = focused?.customModelId === BOOTH_ID;
    camera.position.z = damp(camera.position.z, booth ? 8.4 : 6.7, props.reduceMotion ? 10 : 3.4, dt);
    camera.position.y = damp(camera.position.y, booth ? 1.7 : 0.92, props.reduceMotion ? 10 : 3.4, dt);
    camera.lookAt(0, booth ? 0.55 : 0.38, booth ? 0.4 : 0);
  });

  const startGesture = (event: { clientX: number; clientY: number; pointerId: number }, id: string | null) => {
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
        clampRoom(orbit.current.cam);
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

  if (cinema?.shot) {
    return (
      <>
        <hemisphereLight args={["#fff6ec", "#2a241c", 0.55]} />
        <directionalLight position={[4, 6, 4]} intensity={1.6} color={"#fff4e8"} />
        <Environment resolution={128} frames={1} environmentIntensity={0.5}>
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
      <Environment resolution={128} frames={1} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={2.4} position={[0, 2.4, 3]} scale={[8, 3, 1]} color="#fff8f1" />
        <Lightformer form="rect" intensity={1} position={[-4, 1, 1]} scale={[3, 2, 1]} color="#d7e3f8" />
        <Lightformer form="rect" intensity={1.3} position={[3.5, 1.2, -2]} scale={[3, 2.4, 1]} color="#ffc9a2" />
      </Environment>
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
      <mesh position={[0, -0.08, 0.02]}>
        <boxGeometry args={[shelfWidth, 0.16, 3.1]} />
        <meshStandardMaterial color="#4e453c" roughness={0.62} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.005, 1.5]}>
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
    const targetX = inside ? 0 : focused ? (mobile ? 0 : wide ? -1.25 : -1.05) : shelfX;
    const targetY = inside ? 0 : focused ? (mobile ? 0.48 : 0.02) : 0;
    const targetZ = inside ? 0 : focused ? 0.55 : booth ? -0.35 : 0;
    const targetS = inside ? 1 : focused ? (mobile ? 0.98 : wide ? 1.04 : 1.14) : booth ? 0.28 : 1;
    const rot = rotations.current.get(item.id);
    const destY = inside ? 0 : focused ? (rot?.y ?? 0.4) : booth ? 0.35 : 0.5;
    const destX = inside ? 0 : focused ? (rot?.x ?? 0.08) : booth ? 0.08 : gear ? 0.14 : 0;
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
      {focused && (live || booth) ? null : (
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
    const anchor = scene.getObjectByName(shot === "player" ? "room-player" : shot === "tv" ? "room-tv" : "room-desk");
    if (!anchor) return;
    const perspective = camera as THREE.PerspectiveCamera;
    const fov = shot === "player" ? 32 : shot === "tv" ? 34 : 44;
    if (perspective.isPerspectiveCamera && perspective.fov !== fov) {
      perspective.fov = fov;
      perspective.near = 0.04;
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
        if (shelf && handleRoomRole(role, shelf, crateTitles(control))) {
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
