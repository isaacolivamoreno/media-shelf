import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BOOTH_ID } from "../../../shared/gear";
import type { MediaItem } from "../../../shared/types";
import { ShelfContext } from "../shelfState";
import { ROLE_LABELS, publishRoomHover, publishSimClick } from "../ui/roomHover";
import { createGearModel, disposeTree } from "./devices/registry";
import type { SimController } from "./devices/sim-character";
import { crateTitles, deckSideOf, handleRoomRole, roleOf } from "./roomHit";

export function CustomGear({ item, focused }: { item: MediaItem; focused: boolean }) {
  const center = useRef<THREE.Group>(null);
  const halfHeight = useRef(0);
  const shelf = useContext(ShelfContext);
  const { camera, gl } = useThree();
  const modelId = item.customModelId || "";
  const built = useMemo(() => (modelId ? createGearModel(THREE, modelId) : null), [modelId]);
  useEffect(() => {
    if (!built) return;
    built.group.updateMatrixWorld(true);
    // Recompute the bounds after the model's own rotation and scaling, then rest it on y = 0.
    const box = new THREE.Box3().setFromObject(built.group);
    const size = box.getSize(new THREE.Vector3());
    if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.0005) {
      built.group.position.y -= box.min.y;
    }
    halfHeight.current = Number.isFinite(size.y) ? size.y / 2 : 0;
    return () => {
      publishRoomHover(null);
      gl.domElement.style.cursor = "";
      disposeTree(built.group);
    };
  }, [built, gl]);
  const boothItem = item.customModelId === BOOTH_ID;

  useEffect(() => {
    if (!built?.setCrateVinyls || !shelf) return;
    built.setCrateVinyls(shelf.crateVinyls, shelf.crateIndex);
  }, [built, shelf?.crateVinyls, shelf?.crateIndex]);

  useFrame(({ clock }, delta) => {
    built?.animate(clock.elapsedTime, focused);
    built?.animateCrate?.(delta, Boolean(shelf?.crateMode), shelf?.crateScrub.current.cursor);
    if (boothItem && built) {
      const sim = built.group.userData.sim as SimController | undefined;
      if (sim) {
        sim.update(delta, clock.elapsedTime, { cameraPosition: camera.position, musicPlaying: false });
      }
    }
    const node = center.current;
    if (!node) return;
    // When inspected, offset so the model's center, not its base, sits at the float height.
    const target = focused && !boothItem ? -halfHeight.current : 0;
    node.position.y += (target - node.position.y) * 0.18;
  });
  if (!built) return <group ref={center}><GearSlab /></group>;
  return (
    <group ref={center}>
      <primitive
        object={built.group}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          if (event.delta > 6) return;
          const control = roleOf(event.object);
          const role = control?.userData.role;
          if (!control || typeof role !== "string") return;
          if (role === "sim-character") {
            const sim = built.group.userData.sim as SimController | undefined;
            if (sim) publishSimClick(sim);
            event.stopPropagation();
            return;
          }
          if (shelf && handleRoomRole(role, shelf, crateTitles(control), deckSideOf(control), event.object)) {
            event.stopPropagation();
            return;
          }
          const toggle = control.userData.toggleLamp;
          if (role === "lamp" && typeof toggle === "function") {
            event.stopPropagation();
            toggle();
          }
        }}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => {
          if (!boothItem) return;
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
          event.stopPropagation();
          gl.domElement.style.cursor = "pointer";
          publishRoomHover({ role, x: event.clientX, y: event.clientY });
        }}
        onPointerOut={() => {
          if (!boothItem) return;
          publishRoomHover(null);
          gl.domElement.style.cursor = "";
        }}
        onPointerLeave={() => {
          if (!boothItem) return;
          publishRoomHover(null);
          gl.domElement.style.cursor = "";
        }}
      />
    </group>
  );
}

function GearSlab() {
  return (
    <RoundedBox args={[1.35, 0.32, 0.86]} radius={0.04} smoothness={3} position={[0, 0.16, 0]}>
      <meshStandardMaterial color="#2c2c30" metalness={0.45} roughness={0.38} />
    </RoundedBox>
  );
}
