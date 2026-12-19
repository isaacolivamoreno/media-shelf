// Lightweight hover channel between the 3D room and the HUD tooltip.
export const ROOM_HOVER_EVENT = "media-shelf:room-hover";

export type RoomHoverDetail = { role: string; x: number; y: number } | null;

export const ROLE_LABELS: Record<string, { label: string; action: string }> = {
  "dj-desk": { label: "DJ desk", action: "Click to look closer" },
  "roland-909": { label: "Roland 909 turntable", action: "Click to hover over this deck" },
  "pioneer-djm-600": { label: "Pioneer DJM-600 mixer", action: "Click to inspect" },
  "vinyl-crate": { label: "Amoeba vinyl crate", action: "Click to dig through records" },
  "cd-rack": { label: "CD rack", action: "Click to pick a CD" },
  hyllis: { label: "HYLLIS shelf", action: "Click to look closer" },
  "marantz-pm6006": { label: "Marantz PM6006 amplifier", action: "Click to inspect" },
  "marantz-dv4400": { label: "Marantz DV4400 player", action: "Click to inspect" },
  "korg-esx-1": { label: "Korg ESX-1", action: "Click to inspect" },
  "ddj-sb3": { label: "Pioneer DDJ-SB3", action: "Click to inspect" },
  "stanton-m203": { label: "Stanton M203 mixer", action: "Click to inspect" },
  "sony-wh1000xm4": { label: "Sony WH-1000XM4 headphones", action: "Click to inspect" },
  "wall-tv": { label: "Wall TV", action: "Click to look closer" },
  lamp: { label: "Desk lamp", action: "Click to switch it" },
  crossfader: { label: "Crossfader", action: "Drag to blend decks" },
  "fader-a": { label: "Deck A channel fader", action: "Drag to adjust" },
  "fader-b": { label: "Deck B channel fader", action: "Drag to adjust" },
  "deck-a": { label: "Roland 909, Deck A", action: "Click to select" },
  "deck-b": { label: "Roland 909, Deck B", action: "Click to select" },
  "sim-character": { label: "Isaac (Sim)", action: "Click to interact" },
};

let lastRole: string | null = null;

export function publishRoomHover(detail: RoomHoverDetail) {
  const role = detail?.role ?? null;
  if (!detail && lastRole === null) return;
  lastRole = role;
  window.dispatchEvent(new CustomEvent<RoomHoverDetail>(ROOM_HOVER_EVENT, { detail }));
}

import type { SimCharacterState, SimController } from "../scene/devices/sim-character";

export const SIM_CLICK_EVENT = "media-shelf:sim-click";

export type SimClickDetail = { sim: SimController; state: SimCharacterState };

export function publishSimClick(sim: SimController) {
  window.dispatchEvent(new CustomEvent<SimClickDetail>(SIM_CLICK_EVENT, { detail: { sim, state: sim.getState() } }));
}
