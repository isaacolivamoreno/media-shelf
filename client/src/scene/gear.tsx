import { RoundedBox } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useContext, useEffect, useMemo } from "react";
import * as THREE from "three";
import type { MediaItem } from "../../../shared/types";
import { ShelfContext } from "../shelfState";
import { createGearModel, disposeTree } from "./devices/registry";
import { crateTitles, handleRoomRole, roleOf } from "./roomHit";

export function CustomGear({ item, focused }: { item: MediaItem; focused: boolean }) {
  const shelf = useContext(ShelfContext);
  const modelId = item.customModelId || "";
  const built = useMemo(() => (modelId ? createGearModel(THREE, modelId) : null), [modelId]);
  useEffect(() => {
    if (!built) return;
    return () => disposeTree(built.group);
  }, [built]);
  useFrame(({ clock }) => {
    built?.animate(clock.elapsedTime, focused);
  });
  if (!built) return <GearSlab />;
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

function GearSlab() {
  return (
    <RoundedBox args={[1.35, 0.32, 0.86]} radius={0.04} smoothness={3} position={[0, 0.16, 0]}>
      <meshStandardMaterial color="#2c2c30" metalness={0.45} roughness={0.38} />
    </RoundedBox>
  );
}
