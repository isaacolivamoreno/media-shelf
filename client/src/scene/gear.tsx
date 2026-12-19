import { RoundedBox } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BOOTH_ID } from "../../../shared/gear";
import type { MediaItem } from "../../../shared/types";
import { ShelfContext } from "../shelfState";
import { createGearModel, disposeTree } from "./devices/registry";
import { crateTitles, deckSideOf, handleRoomRole, roleOf } from "./roomHit";

export function CustomGear({ item, focused }: { item: MediaItem; focused: boolean }) {
  const center = useRef<THREE.Group>(null);
  const halfHeight = useRef(0);
  const shelf = useContext(ShelfContext);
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
    return () => disposeTree(built.group);
  }, [built]);
  const boothItem = item.customModelId === BOOTH_ID;

  useEffect(() => {
    if (!built?.setCrateVinyls || !shelf) return;
    built.setCrateVinyls(shelf.crateVinyls, shelf.crateIndex);
  }, [built, shelf?.crateVinyls, shelf?.crateIndex]);

  useFrame(({ clock }, delta) => {
    built?.animate(clock.elapsedTime, focused);
    built?.animateCrate?.(delta, Boolean(shelf?.crateMode));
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
      onPointerDown={(event: ThreeEvent<PointerEvent>) => {
        const control = roleOf(event.object);
        const role = control?.userData.role;
        if (!control || typeof role !== "string") return;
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
