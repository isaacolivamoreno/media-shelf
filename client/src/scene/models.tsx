import { useEffect, useMemo, useRef, type RefObject } from "react";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { MediaItem } from "../../../shared/types";
import { coverAspect } from "../../../shared/types";
import { CustomGear } from "./gear";
import { VinylOnBooth, type DeckId } from "./vinylBooth";
import {
  makePrintedBack,
  makeSpine,
  makeVinylMap,
  sharedRainbow,
  useCoverMap,
} from "./textures";

function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

type ModelProps = {
  item: MediaItem;
  focused: boolean;
  reduceMotion: boolean;
  texSize: number;
  playing: boolean;
  deck: DeckId;
};

function Face({
  y,
  z,
  width,
  height,
  map,
  color,
  flip = false,
}: {
  y: number;
  z: number;
  width: number;
  height: number;
  map: THREE.Texture | null;
  color: string;
  flip?: boolean;
}) {
  return (
    <mesh position={[0, y, z]} rotation={flip ? [0, Math.PI, 0] : [0, 0, 0]}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial
        map={map ?? undefined}
        color={map ? "#ffffff" : color}
        roughness={0.62}
        metalness={0.02}
        needsUpdate
      />
    </mesh>
  );
}

function edgeColor(item: MediaItem): string {
  const format = item.format.toLowerCase();
  if (format.includes("vhs")) return "#121212";
  if (format.includes("4k") || format.includes("blu")) return "#10284a";
  if (format.includes("dvd")) return "#1a1a1a";
  if (item.type === "other") return "#3c342b";
  if (item.type === "movie") return "#161b22";
  return "#ded6c8";
}

export function MediaModel(props: ModelProps) {
  if (props.item.customModelId) return <CustomGear item={props.item} focused={props.focused} />;
  if (props.item.type === "vinyl" && props.focused) {
    return <VinylOnBooth reduceMotion={props.reduceMotion} texSize={props.texSize} />;
  }
  if (props.item.type === "vinyl" || props.item.type === "digital") return <Vinyl {...props} />;
  if (props.item.type === "cd") return <CompactDisc {...props} />;
  if (props.item.type === "cassette") return <Cassette {...props} />;
  return <KeepCase {...props} />;
}

function Vinyl({ item, focused, reduceMotion, texSize }: ModelProps) {
  const front = useCoverMap(item.coverFront, texSize);
  const back = useCoverMap(item.coverBack, texSize);
  const vinylMap = useMemo(() => makeVinylMap(item.discColor || "#161616", item.title), [item.discColor, item.title]);
  useEffect(() => () => vinylMap.dispose(), [vinylMap]);
  const disc = useRef<THREE.Group>(null);
  const slide = useRef(0);
  const spin = useRef(0);
  useFrame((_, dt) => {
    const node = disc.current;
    if (!node) return;
    slide.current = damp(slide.current, focused ? 1 : 0, reduceMotion ? 9 : 2.4, dt);
    if (focused && !reduceMotion) spin.current += dt * 2.15 * slide.current;
    const t = slide.current;
    node.position.set(t * 0.78, 0, -0.02);
    node.rotation.z = -spin.current;
  });
  const size = 1.22;
  const depth = 0.055;
  return (
    <group>
      <RoundedBox args={[size, size, depth]} radius={0.018} smoothness={2} position={[0, size / 2, 0]}>
        <meshStandardMaterial color="#e6dfd2" roughness={0.74} />
      </RoundedBox>
      <Face y={size / 2} z={depth / 2 + 0.004} width={size - 0.07} height={size - 0.07} map={front} color="#d8d0c2" />
      <Face y={size / 2} z={-(depth / 2 + 0.004)} width={size - 0.07} height={size - 0.07} map={back} color="#cfc6b8" flip />
      <group ref={disc} position={[0, 0, -0.02]}>
        <mesh position={[0, size / 2, 0]}>
          <circleGeometry args={[0.56, 72]} />
          <meshStandardMaterial map={vinylMap} roughness={0.36} metalness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

function CompactDisc({ item, focused, reduceMotion, texSize }: ModelProps) {
  const front = useCoverMap(item.coverFront, texSize);
  const back = useCoverMap(item.coverBack, texSize);
  const screen = useMemo(() => makeScreen(item.title), [item.title]);
  useEffect(() => () => screen.dispose(), [screen]);
  const disc = useRef<THREE.Group>(null);
  const player = useRef<THREE.Group>(null);
  const slide = useRef(0);
  const spin = useRef(0);
  const width = 1.12;
  const height = 1.16;
  const depth = 0.07;
  useFrame((_, dt) => {
    slide.current = damp(slide.current, focused ? 1 : 0, reduceMotion ? 9 : 2.3, dt);
    if (focused && !reduceMotion) spin.current += dt * 2.4 * slide.current;
    const t = slide.current;
    if (disc.current) {
      disc.current.position.set(focused ? t * 1.05 : 0, 0, -0.015);
      disc.current.rotation.z = -spin.current;
      disc.current.visible = focused && t > 0.04;
    }
    if (player.current) {
      player.current.visible = t > 0.03;
      const scale = Math.max(0.001, t);
      player.current.scale.setScalar(scale);
    }
  });
  return (
    <group>
      <RoundedBox args={[width, height, depth]} radius={0.012} smoothness={2} position={[0, height / 2, 0]}>
        <meshStandardMaterial color="#1b1e24" roughness={0.38} metalness={0.18} />
      </RoundedBox>
      <Face y={height / 2} z={depth / 2 + 0.003} width={width - 0.08} height={height - 0.1} map={front} color="#d9d3c7" />
      <Face y={height / 2} z={-(depth / 2 + 0.003)} width={width - 0.08} height={height - 0.1} map={back} color="#c8c2b6" flip />
      <mesh position={[0, height / 2, depth / 2 + 0.012]}>
        <planeGeometry args={[width + 0.02, height + 0.02]} />
        <meshStandardMaterial color="#f4f7fb" transparent opacity={0.14} roughness={0.05} metalness={0.15} />
      </mesh>
      <group ref={player} position={[1.12, 0, 0]} visible={false}>
        <RoundedBox args={[1.18, 1.3, 0.16]} radius={0.05} smoothness={3} position={[0, 0.65, 0]}>
          <meshStandardMaterial color="#d5d9df" metalness={0.72} roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, height / 2, 0.075]}>
          <circleGeometry args={[0.5, 48]} />
          <meshStandardMaterial color="#1a1c20" roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, 1.08, 0.084]}>
          <planeGeometry args={[0.62, 0.14]} />
          <meshStandardMaterial map={screen} roughness={0.4} metalness={0.1} />
        </mesh>
        <mesh position={[-0.22, 0.18, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.02, 16]} />
          <meshStandardMaterial color="#f4f1ea" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[0.0, 0.18, 0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.02, 16]} />
          <meshStandardMaterial color="#2a2d32" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0.28, 1.08, 0.09]}>
          <boxGeometry args={[0.06, 0.06, 0.02]} />
          <meshStandardMaterial color="#e25b2a" emissive="#e25b2a" emissiveIntensity={0.4} />
        </mesh>
      </group>
      <group ref={disc} position={[0, 0, -0.015]} visible={false}>
        <mesh position={[0, height / 2, 0]}>
          <circleGeometry args={[0.48, 72]} />
          <meshPhysicalMaterial
            map={front ?? undefined}
            color={front ? "#ffffff" : "#d5dbe3"}
            metalness={0.55}
            roughness={0.22}
            iridescence={1}
            iridescenceIOR={1.4}
            iridescenceThicknessRange={[90, 420]}
            clearcoat={1}
            clearcoatRoughness={0.12}
          />
        </mesh>
        <mesh position={[0, height / 2, 0.004]}>
          <ringGeometry args={[0.14, 0.48, 64]} />
          <meshBasicMaterial map={sharedRainbow()} transparent opacity={0.32} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        <mesh position={[0, height / 2, 0.006]}>
          <circleGeometry args={[0.07, 24]} />
          <meshStandardMaterial color="#f3efe6" roughness={0.45} />
        </mesh>
        <mesh position={[0, height / 2, 0.008]}>
          <circleGeometry args={[0.02, 16]} />
          <meshStandardMaterial color="#161616" />
        </mesh>
      </group>
    </group>
  );
}

function makeScreen(title: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a screen.");
  ctx.fillStyle = "#10211c";
  ctx.fillRect(0, 0, 320, 72);
  ctx.fillStyle = "#b7f3c9";
  ctx.font = "600 28px Outfit, DejaVu Sans, sans-serif";
  ctx.textBaseline = "middle";
  const label = title.length > 18 ? `${title.slice(0, 16)}...` : title;
  ctx.fillText(label, 16, 36);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function Cassette({ item, focused, reduceMotion, texSize }: ModelProps) {
  const front = useCoverMap(item.coverFront, texSize);
  const speed = useRef(0);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    speed.current = damp(speed.current, focused && !reduceMotion ? 2.7 : 0, 2.2, dt);
    if (left.current) left.current.rotation.z -= dt * speed.current;
    if (right.current) right.current.rotation.z -= dt * speed.current;
  });
  const width = 1.48;
  const height = 0.94;
  return (
    <group>
      <RoundedBox args={[width, height, 0.18]} radius={0.045} smoothness={3} position={[0, height / 2, 0]}>
        <meshStandardMaterial color="#1a1a1c" roughness={0.34} metalness={0.14} />
      </RoundedBox>
      <mesh position={[0, 0.5, 0.092]}>
        <planeGeometry args={[1.22, 0.74]} />
        <meshStandardMaterial map={front ?? undefined} color={front ? "#ffffff" : "#d7c7a4"} roughness={0.55} />
      </mesh>
      <Reel node={left} position={[-0.32, 0.36, 0.1]} />
      <Reel node={right} position={[0.32, 0.36, 0.1]} />
      {[-0.64, 0.64].flatMap((x) =>
        [0.2, 0.74].map((y) => (
          <mesh key={`${x}-${y}`} position={[x, y, 0.095]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.02, 12]} />
            <meshStandardMaterial color="#8d9096" metalness={0.85} roughness={0.28} />
          </mesh>
        )),
      )}
    </group>
  );
}

function Reel({ node, position }: { node: RefObject<THREE.Group | null>; position: [number, number, number] }) {
  return (
    <group ref={node} position={position}>
      <mesh>
        <circleGeometry args={[0.16, 32]} />
        <meshStandardMaterial color="#c7a36a" roughness={0.55} />
      </mesh>
      {[0, 1, 2, 3, 4].map((spoke) => (
        <mesh key={spoke} position={[0, 0, 0.004]} rotation={[0, 0, (spoke * Math.PI * 2) / 5]}>
          <boxGeometry args={[0.018, 0.15, 0.006]} />
          <meshStandardMaterial color="#f2efe6" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.008]}>
        <circleGeometry args={[0.045, 20]} />
        <meshStandardMaterial color="#f7f4ee" />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <circleGeometry args={[0.015, 12]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
    </group>
  );
}

function KeepCase({ item, texSize }: ModelProps) {
  const front = useCoverMap(item.coverFront, texSize);
  const uploadedBack = useCoverMap(item.coverBack, texSize);
  const movie = item.type === "movie";
  const vhs = /vhs/i.test(item.format);
  const width = movie ? (vhs ? 1.08 : 0.98) : 1.04;
  const height = movie ? (vhs ? 1.52 : 1.46) : 1.36;
  const depth = movie ? (vhs ? 0.24 : 0.09) : 0.16;
  const edge = edgeColor(item);
  const spine = useMemo(() => makeSpine(item.title, edge), [item.title, edge]);
  const printed = useMemo(
    () => makePrintedBack(item.title, item.creator, item.year, item.format, coverAspect(item.type)),
    [item.title, item.creator, item.year, item.format, item.type],
  );
  useEffect(() => () => spine.dispose(), [spine]);
  useEffect(() => () => printed.dispose(), [printed]);
  const back = uploadedBack || printed;
  return (
    <group>
      <RoundedBox args={[width, height, depth]} radius={Math.min(0.03, depth * 0.35)} smoothness={2} position={[0, height / 2, 0]}>
        <meshStandardMaterial color={edge} roughness={0.46} metalness={0.08} />
      </RoundedBox>
      <Face y={height / 2} z={depth / 2 + 0.004} width={width - 0.05} height={height - 0.05} map={front} color="#ddd4c6" />
      <Face y={height / 2} z={-(depth / 2 + 0.004)} width={width - 0.05} height={height - 0.05} map={back} color="#ece4d6" flip />
      <mesh position={[-width / 2 - 0.001, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[Math.max(0.04, depth - 0.01), height - 0.08]} />
        <meshStandardMaterial map={spine} roughness={0.5} />
      </mesh>
    </group>
  );
}
