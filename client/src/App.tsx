import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BOOTH_ID } from "../../shared/gear";
import { TYPE_LABEL, type DiscogsStatus, type MediaItem, type MediaType } from "../../shared/types";
import { ApiError, api } from "./api";
import { BoothMixer, type DeckId } from "./audio/mixer";
import { ShelfScene, type ShelfHandle } from "./scene/ShelfScene";
import { ShelfContext, type CinemaShot, type CrateScrub, type RoomView } from "./shelfState";
import { CrateHud } from "./ui/CrateHud";
import { InfoPanel } from "./ui/InfoPanel";
import { MediaForm } from "./ui/MediaForm";
import { MixerHud } from "./ui/MixerHud";
import { ReplaceCover } from "./ui/ReplaceCover";
import { ROLE_LABELS, ROOM_HOVER_EVENT, SIM_CLICK_EVENT, type RoomHoverDetail, type SimClickDetail } from "./ui/roomHover";
import { SimHud } from "./components/SimHud";
import type { SimActionId, SimCharacterState, SimController } from "./scene/devices/sim-character";

const ROOM_JUMPS: { label: string; short: string; view: RoomView; views: RoomView[] }[] = [
  { label: "Room overview", short: "Room", view: "room", views: ["room"] },
  { label: "Desk", short: "Desk", view: "desk", views: ["desk", "lamp"] },
  { label: "Amoeba Crate", short: "Crate", view: "crate", views: ["crate"] },
  { label: "DJ Setup", short: "DJ Setup", view: "deck", views: ["deck", "mixer", "deckA", "deckB"] },
  { label: "Shelf", short: "Shelf", view: "shelf", views: ["shelf"] },
  { label: "CD Rack", short: "CDs", view: "rack", views: ["rack", "bay"] },
  { label: "Bed", short: "Bed", view: "bed", views: ["bed"] },
];

const FILTERS: { id: "all" | MediaType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "vinyl", label: "Vinyl" },
  { id: "digital", label: "Digital Audio" },
  { id: "cd", label: "CD" },
  { id: "cassette", label: "Cassette" },
  { id: "movie", label: "Movie" },
  { id: "gear", label: "Audio Gear" },
  { id: "other", label: "Other" },
];

function stageLine(item: MediaItem | undefined, playing: boolean, deck: DeckId): string {
  if (!item) return "Scroll to browse";
  if (item.type === "vinyl") {
    if (!playing) return "Tonearm parked";
    return deck === "a" ? "33 1/3 RPM on Deck A" : "33 1/3 RPM on Deck B";
  }
  if (item.customModelId === BOOTH_ID) return "Listening room";
  if (item.customModelId === "pioneer-ddj-sb3") return "Gold jog wheels";
  if (item.customModelId === "roland-tt-99") return "Platter spinning";
  if (item.customModelId === "pioneer-djm-600") return "Meters live";
  if (item.customModelId === "klipsch-promedia-heritage-21") return "Woofers pulsing";
  if (item.customModelId === "korg-esx-1") return "Tubes glowing";
  if (item.type === "digital") return playing ? "Playing from the NAS" : "Digital album ready";
  if (item.type === "cd") return playing ? "Disc spinning" : "CD ready";
  if (item.type === "cassette") return "Reels turning";
  return "On the stage";
}

function isPlayableType(type: MediaType): boolean {
  return type === "vinyl" || type === "cd" || type === "digital";
}

function isVinylsPath(pathname: string): boolean {
  return /^\/vinyls\/?$/i.test(pathname);
}

function normMatch(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function matches(item: MediaItem, query: string): boolean {
  if (!query) return true;
  const haystack = [item.title, item.creator, item.edition, item.format, item.notes, item.tags.join(" "), item.year ? String(item.year) : ""]
    .join("\n")
    .toLowerCase();
  return haystack.includes(query);
}

class StageBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function App() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [authRequired, setAuthRequired] = useState(false);
  const [unlocked, setUnlocked] = useState(true);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [editing, setEditing] = useState<MediaItem | null | "new">(null);
  const [replacing, setReplacing] = useState<MediaItem | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [ready, setReady] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [revealId, setRevealId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [cinema, setCinema] = useState<{ movie: MediaItem; phase: "insert" | "pan" | "screen" | "eject" } | null>(null);
  const [roomView, setRoomView] = useState<RoomView>(() =>
    typeof window !== "undefined" && isVinylsPath(window.location.pathname) ? "crate" : "room",
  );
  const [crateMode, setCrateMode] = useState<boolean>(() =>
    typeof window !== "undefined" ? isVinylsPath(window.location.pathname) : false,
  );
  const [crateIndex, setCrateIndex] = useState(0);
  const playCrateRef = useRef<((index: number) => void) | null>(null);
  const crateScrub = useRef<CrateScrub>({ cursor: 0, target: 0, count: 0, settleAt: 0, dragging: false });
  const [crateSearch, setCrateSearch] = useState("");
  const [discogsStatus, setDiscogsStatus] = useState<DiscogsStatus | null>(null);
  const [discogsSyncing, setDiscogsSyncing] = useState(false);
  const pendingDiscogsSync = useRef(false);
  const landed = useRef(false);
  const prevFocusId = useRef<string | null>(null);
  const [stationId, setStationId] = useState<string | null>(null);
  const [roomNonce, setRoomNonce] = useState(0);
  const [discPicker, setDiscPicker] = useState(false);
  const shelfRef = useRef<ShelfHandle>(null);
  const [roomHover, setRoomHover] = useState<RoomHoverDetail>(null);
  const simRef = useRef<SimController | null>(null);
  const [simOpen, setSimOpen] = useState(false);
  const [simState, setSimState] = useState<SimCharacterState | null>(null);

  useEffect(() => {
    const onSimClick = (event: Event) => {
      const detail = (event as CustomEvent<SimClickDetail>).detail;
      if (!detail) return;
      simRef.current = detail.sim;
      setSimState(detail.state);
      setSimOpen(true);
    };
    window.addEventListener(SIM_CLICK_EVENT, onSimClick);
    return () => window.removeEventListener(SIM_CLICK_EVENT, onSimClick);
  }, []);

  useEffect(() => {
    if (!simOpen) return;
    const id = window.setInterval(() => {
      const cur = simRef.current?.getState();
      if (cur) setSimState(cur);
    }, 350);
    return () => window.clearInterval(id);
  }, [simOpen]);
  const [coarsePointer] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const mixerRef = useRef<BoothMixer | null>(null);
  if (!mixerRef.current) mixerRef.current = new BoothMixer();
  const mixer = mixerRef.current;
  const snap = useSyncExternalStore(mixer.subscribe, mixer.snapshot, mixer.snapshot);
  const audioA = useRef<HTMLAudioElement>(null);
  const audioB = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const onHover = (event: Event) => setRoomHover((event as CustomEvent<RoomHoverDetail>).detail);
    window.addEventListener(ROOM_HOVER_EVENT, onHover);
    return () => window.removeEventListener(ROOM_HOVER_EVENT, onHover);
  }, []);

  useEffect(() => {
    setRoomHover(null);
  }, [roomView, roomNonce, focusId, stationId]);

  const refresh = useCallback(async () => {
    const [status, media, discogs] = await Promise.all([
      api.auth(),
      api.media(),
      api.discogsStatus().catch(() => null),
    ]);
    setAuthRequired(status.authRequired);
    setUnlocked(status.unlocked);
    setItems(media.items);
    if (discogs) setDiscogsStatus(discogs);
  }, []);

  useEffect(() => {
    let cancel = false;
    refresh()
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof ApiError ? err.message : "Can't reach the shelf right now.");
      })
      .finally(() => {
        if (!cancel) setReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (audioA.current && audioB.current) mixer.attach(audioA.current, audioB.current);
  }, [mixer]);

  useEffect(() => {
    if (!cinema) return;
    const wait = cinema.phase === "insert" ? 1500 : cinema.phase === "pan" ? 2400 : cinema.phase === "eject" ? 1500 : 0;
    if (!wait) return;
    const timer = window.setTimeout(() => {
      setCinema((current) => {
        if (!current || current.phase !== cinema.phase) return current;
        if (current.phase === "insert") return { ...current, phase: "pan" };
        if (current.phase === "pan") return { ...current, phase: "screen" };
        return null;
      });
    }, wait);
    return () => window.clearTimeout(timer);
  }, [cinema]);

  useEffect(() => {
    if (cinema?.phase === "screen") videoRef.current?.play().catch(() => undefined);
  }, [cinema]);

  useEffect(() => {
    const width = window.matchMedia("(max-width: 760px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setMobile(width.matches);
      setReduceMotion(motion.matches);
    };
    apply();
    width.addEventListener("change", apply);
    motion.addEventListener("change", apply);
    return () => {
      width.removeEventListener("change", apply);
      motion.removeEventListener("change", apply);
    };
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => (filter === "all" ? true : item.type === filter)).filter((item) => matches(item, q));
  }, [items, filter, query]);

  const focused = visible.find((item) => item.id === focusId) ?? null;
  const hovered = visible.find((item) => item.id === hoverId) ?? null;
  const inRoom = Boolean(focused && (focused.type === "vinyl" || focused.customModelId === BOOTH_ID) && !cinema);
  const panelItem = items.find((item) => item.id === stationId) ?? focused;

  useEffect(() => {
    if (!focused || !isPlayableType(focused.type)) return;
    const deck = mixer.focus;
    const current = mixer.decks[deck];
    if (current.playing && current.itemId && current.itemId !== focused.id) return;
    let cancel = false;
    const load = async () => {
      const tracks = focused.libraryKind === "album" ? (await api.tracks(focused.id)).tracks : [];
      if (!cancel) mixer.load(deck, focused, tracks);
    };
    load().catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [focusId, focused, mixer]);

  useEffect(() => {
    if (focusId && !visible.some((item) => item.id === focusId)) setFocusId(null);
  }, [visible, focusId]);

  useEffect(() => {
    if (landed.current || !ready) return;
    const booth = items.find((item) => item.customModelId === BOOTH_ID);
    if (!booth) return;
    landed.current = true;
    prevFocusId.current = booth.id;
    setFocusId(booth.id);
    if (isVinylsPath(window.location.pathname)) {
      setCrateMode(true);
      setRoomView("crate");
      setRoomNonce((current) => current + 1);
    }
  }, [items, ready]);

  useEffect(() => {
    if (prevFocusId.current === focusId) return;
    prevFocusId.current = focusId;
    const onVinyls = typeof window !== "undefined" && isVinylsPath(window.location.pathname);
    setRoomView(onVinyls ? "crate" : "room");
    setCrateMode(onVinyls);
    setStationId(null);
    setDiscPicker(false);
  }, [focusId]);

  useEffect(() => {
    const onPopState = () => {
      const wantCrate = isVinylsPath(window.location.pathname);
      const booth = items.find((item) => item.customModelId === BOOTH_ID);
      if (booth && focusId !== booth.id) {
        prevFocusId.current = booth.id;
        setFocusId(booth.id);
      }
      setCrateMode(wantCrate);
      setStationId(null);
      setDiscPicker(false);
      setRoomView(wantCrate ? "crate" : "room");
      setRoomNonce((current) => current + 1);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [focusId, items]);

  function upsert(item: MediaItem) {
    setItems((current) => {
      const index = current.findIndex((entry) => entry.id === item.id);
      if (index === -1) return [...current, item];
      const next = current.slice();
      next[index] = item;
      return next;
    });
  }

  function needUnlock(err: unknown): boolean {
    if (err instanceof ApiError && err.status === 401) {
      setPassOpen(true);
      setError("Unlock the shelf to change your collection.");
      return true;
    }
    setError(err instanceof ApiError ? err.message : "Something went wrong.");
    return false;
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target?.closest("input, textarea, select"));
      if (event.key === "Escape") {
        if (passOpen) setPassOpen(false);
        else if (replacing) setReplacing(null);
        else if (editing) setEditing(null);
        else if (menuOpen) setMenuOpen(false);
        else if (inRoom && crateMode) {
          exitCrateMode("room");
        } else if (inRoom) {
          setStationId(null);
          setDiscPicker(false);
          chooseRoom("room");
        } else if (focusId) {
          const booth = items.find((item) => item.customModelId === BOOTH_ID);
          setFocusId(booth?.id ?? null);
        }
        return;
      }
      if (typing || editing || replacing || passOpen) return;
      if (inRoom && crateMode) {
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          stepCrate(1);
          return;
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          stepCrate(-1);
          return;
        }
      }
      if (inRoom && ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "w", "a", "s", "d", "W", "A", "S", "D"].includes(event.key)) {
        event.preventDefault();
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        if (focusId) {
          const index = visible.findIndex((item) => item.id === focusId);
          const next = visible[index + direction];
          if (next) {
            setFocusId(next.id);
            setRevealId(next.id);
          }
        } else {
          shelfRef.current?.nudge(direction as -1 | 1);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [crateMode, discPicker, editing, focusId, inRoom, items, menuOpen, passOpen, replacing, roomView, stationId, visible]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) map.set(item.type, (map.get(item.type) ?? 0) + 1);
    return map;
  }, [items]);

  const fallback = (
    <div className="fallback">
      {visible.map((item) => (
        <button key={item.id} type="button" onClick={() => setFocusId(item.id)}>
          {item.coverFront ? <img src={item.coverFront} alt="" /> : <span>{TYPE_LABEL[item.type]}</span>}
          <strong>{item.title}</strong>
        </button>
      ))}
    </div>
  );

  const shot: CinemaShot | null = !cinema ? null : cinema.phase === "insert" ? "player" : cinema.phase === "eject" ? "wide" : "tv";
  const disc = cinema && cinema.phase !== "eject" ? 1 : 0;
  const liveDeck = snap.focus;
  const livePlaying = snap.decks[liveDeck].playing;
  const vinylOnShelf = useMemo(() => {
    const vinyls = items.filter((item) => item.type === "vinyl");
    const nonSample = vinyls.filter((item) => !item.sample);
    const list = nonSample.length > 0 ? nonSample : vinyls;
    return list.slice().sort((a, b) => {
      const aDiscogs = a.source === "discogs" ? 0 : 1;
      const bDiscogs = b.source === "discogs" ? 0 : 1;
      if (aDiscogs !== bDiscogs) return aDiscogs - bDiscogs;
      const artistCmp = (a.creator || "").localeCompare(b.creator || "");
      if (artistCmp !== 0) return artistCmp;
      return a.title.localeCompare(b.title);
    });
  }, [items]);

  const crateVinyls = useMemo(() => {
    const q = crateSearch.trim().toLowerCase();
    if (!q) return vinylOnShelf;
    return vinylOnShelf.filter((item) => matches(item, q));
  }, [vinylOnShelf, crateSearch]);

  useEffect(() => {
    setCrateIndex((current) => {
      if (crateVinyls.length === 0) return 0;
      return Math.min(current, crateVinyls.length - 1);
    });
  }, [crateVinyls.length]);

  const cdsOnShelf = items.filter((item) => item.type === "cd");

  const enterCrateMode = useCallback(() => {
    const booth = items.find((item) => item.customModelId === BOOTH_ID);
    if (booth && focusId !== booth.id) {
      prevFocusId.current = booth.id;
      setFocusId(booth.id);
    }
    setCrateMode(true);
    setStationId(null);
    setDiscPicker(false);
    setRoomView("crate");
    setRoomNonce((current) => current + 1);
    if (typeof window !== "undefined" && !isVinylsPath(window.location.pathname)) {
      window.history.pushState({ view: "vinyls" }, "", "/vinyls");
    }
  }, [focusId, items]);

  const exitCrateMode = useCallback((nextView: RoomView = "room") => {
    setCrateMode(false);
    setStationId(null);
    setDiscPicker(false);
    setRoomView(nextView);
    setRoomNonce((current) => current + 1);
    if (typeof window !== "undefined" && isVinylsPath(window.location.pathname)) {
      window.history.pushState({ view: "room" }, "", "/");
    }
  }, []);

  const stepCrate = useCallback(
    (delta: number) => {
      const scrub = crateScrub.current;
      if (scrub.count === 0) return;
      const from = Math.round(scrub.target);
      scrub.target = Math.max(0, Math.min(scrub.count - 1, from + delta));
      scrub.settleAt = 0;
      scrub.dragging = false;
    },
    [],
  );

  // Ease the continuous crate cursor toward its target and settle onto a detent.
  useEffect(() => {
    crateScrub.current.count = crateVinyls.length;
    const max = Math.max(0, crateVinyls.length - 1);
    crateScrub.current.target = Math.max(0, Math.min(max, crateScrub.current.target));
    if (!crateMode) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const scrub = crateScrub.current;
      const top = Math.max(0, scrub.count - 1);
      if (!scrub.dragging && now >= scrub.settleAt) scrub.target = Math.round(scrub.target);
      scrub.target = Math.max(0, Math.min(top, scrub.target));
      const k = reduceMotion ? 1 : 1 - Math.exp(-14 * dt);
      scrub.cursor += (scrub.target - scrub.cursor) * k;
      if (Math.abs(scrub.target - scrub.cursor) < 0.001) scrub.cursor = scrub.target;
      const active = Math.max(0, Math.min(top, Math.round(scrub.cursor)));
      setCrateIndex((current) => (current === active ? current : active));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [crateMode, crateVinyls.length, reduceMotion]);

  const glideCrateTo = useCallback((index: number) => {
    const scrub = crateScrub.current;
    const top = Math.max(0, scrub.count - 1);
    scrub.target = Math.max(0, Math.min(top, index));
    scrub.settleAt = 0;
    scrub.dragging = false;
  }, []);

  // Wheel, trackpad, touch swipe, and drag scrubbing while digging through the crate.
  useEffect(() => {
    if (!crateMode || !inRoom) return;
    const scrub = crateScrub.current;
    const PX_PER_RECORD = 64;
    const clampTarget = (value: number) => Math.max(0, Math.min(Math.max(0, scrub.count - 1), value));
    const inList = (target: EventTarget | null) =>
      target instanceof HTMLElement && Boolean(target.closest(".crate-list"));
    const onWheel = (event: WheelEvent) => {
      if (inList(event.target)) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, .modal, .sheet")) return;
      if (scrub.count <= 1) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 360 : 1;
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      // Mouse wheel notches move about one record; trackpads move proportionally.
      const px = raw * unit;
      const stepPx = Math.abs(px) >= 90 && event.deltaMode === 0 && Number.isInteger(raw) ? Math.sign(px) * PX_PER_RECORD : px;
      scrub.target = clampTarget(scrub.target + stepPx / PX_PER_RECORD);
      scrub.settleAt = performance.now() + 140;
    };
    let pointer: { id: number; x: number; y: number; axis: "x" | "y" | null; moved: boolean; lastT: number; vel: number } | null = null;
    const onCanvas = (target: EventTarget | null) => target instanceof HTMLElement && target.tagName === "CANVAS";
    const onDown = (event: PointerEvent) => {
      const onHud =
        event.target instanceof HTMLElement &&
        Boolean(event.target.closest(".crate-hud")) &&
        !event.target.closest(".crate-list, button, a, input, textarea");
      if ((!onCanvas(event.target) && !onHud) || event.button !== 0) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null, moved: false, lastT: performance.now(), vel: 0 };
    };
    const onMove = (event: PointerEvent) => {
      if (!pointer || event.pointerId !== pointer.id) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      if (!pointer.axis) {
        if (Math.hypot(dx, dy) < 7) return;
        pointer.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        pointer.moved = true;
        scrub.dragging = true;
        scrub.target = scrub.cursor;
      }
      const delta = pointer.axis === "x" ? -dx : -dy;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const perRecord = event.pointerType === "touch" ? 46 : PX_PER_RECORD;
      const before = scrub.target;
      scrub.target = clampTarget(scrub.target + delta / perRecord);
      const now = performance.now();
      pointer.vel = (scrub.target - before) / Math.max(8, now - pointer.lastT);
      pointer.lastT = now;
      scrub.settleAt = now + 1000;
    };
    const onUp = (event: PointerEvent) => {
      if (!pointer || event.pointerId !== pointer.id) return;
      const wasDrag = pointer.moved;
      const vel = performance.now() - pointer.lastT < 80 ? pointer.vel : 0;
      pointer = null;
      if (!wasDrag) return;
      scrub.dragging = false;
      // Small flick carries a record or two further, then settles on a detent.
      scrub.target = clampTarget(scrub.target + Math.max(-2, Math.min(2, vel * 140)));
      scrub.settleAt = performance.now() + 60;
      suppressClickUntil = performance.now() + 250;
    };
    let suppressClickUntil = 0;
    const onClick = (event: MouseEvent) => {
      if (performance.now() < suppressClickUntil && onCanvas(event.target)) {
        event.stopPropagation();
        event.preventDefault();
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("click", onClick, true);
      scrub.dragging = false;
    };
  }, [crateMode, inRoom]);

  const selectCrateIndex = useCallback(
    (index: number) => {
      const scrub = crateScrub.current;
      if (scrub.count === 0) {
        setCrateIndex(0);
        return;
      }
      // Tapping the record that is already popped up loads it onto the deck.
      if (index === Math.round(scrub.cursor) && Math.abs(scrub.cursor - index) < 0.2) {
        playCrateRef.current?.(index);
        return;
      }
      glideCrateTo(index);
    },
    [glideCrateTo],
  );

  function chooseRoom(view: RoomView) {
    if (view === "crate") {
      enterCrateMode();
      return;
    }
    if (crateMode) {
      exitCrateMode(view);
      return;
    }
    setRoomView(view);
    setRoomNonce((current) => current + 1);
    if (view !== "bay" && view !== "rack") setDiscPicker(false);
    if (view === "room") {
      setStationId(null);
    }
  }

  const runDiscogsSync = useCallback(async () => {
    if (discogsSyncing) return;
    setDiscogsSyncing(true);
    try {
      const result = await api.discogsSync();
      await refresh();
      setToast(
        `Discogs synced: ${result.total} vinyls (${result.added} added, ${result.updated} updated${result.removed ? `, ${result.removed} removed` : ""}).`,
      );
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        pendingDiscogsSync.current = true;
        setPassOpen(true);
        setError("Unlock the shelf to sync Discogs.");
      } else {
        setError(err instanceof ApiError ? err.message : "Discogs sync failed.");
      }
    } finally {
      setDiscogsSyncing(false);
    }
  }, [discogsSyncing, refresh]);

  function focusStation(role: string) {
    const views: Record<string, RoomView> = {
      "dj-desk": "desk",
      "roland-909": "deck",
      "roland-909-a": "deckA",
      "roland-909-b": "deckB",
      "pioneer-djm-600": "mixer",
      "vinyl-crate": "crate",
      "cd-rack": "rack",
      hyllis: "shelf",
      "marantz-pm6006": "shelf",
      "marantz-dv4400": "shelf",
      "korg-esx-1": "korg",
      "ddj-sb3": "bed",
      "stanton-m203": "desk",
      "wall-tv": "tv",
      lamp: "lamp",
      "sony-wh1000xm4": "desk",
    };
    const models: Record<string, string> = {
      "roland-909": "roland-tt-99",
      "roland-909-a": "roland-tt-99",
      "roland-909-b": "roland-tt-99",
      "pioneer-djm-600": "pioneer-djm-600",
      "korg-esx-1": "korg-esx-1",
      "marantz-pm6006": "marantz-pm6006",
      "marantz-dv4400": "marantz-dv4400",
      "ddj-sb3": "pioneer-ddj-sb3",
      "stanton-m203": "stanton-m203",
      "sony-wh1000xm4": "sony-wh1000xm4",
    };
    const view = views[role];
    if (view) chooseRoom(view);
    const modelId = models[role];
    const item = modelId ? items.find((entry) => entry.customModelId === modelId) : null;
    setStationId(item?.id ?? null);
  }

  function openCrate(_titles: string[]) {
    enterCrateMode();
  }

  function openDiscs() {
    setDiscPicker(true);
    if (crateMode) exitCrateMode("bay");
    else {
      setRoomView("bay");
      setRoomNonce((current) => current + 1);
    }
  }

  function focusModel(modelId: string) {
    const item = items.find((entry) => entry.customModelId === modelId);
    if (!item) return;
    setFilter("all");
    setQuery("");
    setFocusId(item.id);
  }

  async function playCrateVinyl(item: MediaItem) {
    const deck = mixer.focus;
    const current = mixer.decks[deck];
    if (current.itemId === item.id) {
      await mixer.toggle(deck);
      return;
    }
    let trackOwner: MediaItem | undefined = item.libraryKind === "album" ? item : undefined;
    if (!trackOwner) {
      const targetTitle = normMatch(item.title);
      const targetArtist = normMatch(item.creator);
      trackOwner = items.find(
        (entry) =>
          entry.libraryKind === "album" &&
          normMatch(entry.title) === targetTitle &&
          (!targetArtist || !entry.creator || normMatch(entry.creator).includes(targetArtist) || targetArtist.includes(normMatch(entry.creator))),
      );
    }
    const tracks = trackOwner ? (await api.tracks(trackOwner.id)).tracks : [];
    mixer.load(deck, item, tracks);
    mixer.setFocus(deck);
    await mixer.toggle(deck);
  }

  playCrateRef.current = (index: number) => {
    const item = crateVinyls[index];
    if (item) void playCrateVinyl(item);
  };

  async function loadDeck(deck: DeckId) {
    const playable = (item: MediaItem | null | undefined) => item && isPlayableType(item.type);
    const record = playable(focused) ? focused : items.find((item) => item.id === mixer.decks[deck].itemId && isPlayableType(item.type));
    if (!record) return;
    const tracks = record.libraryKind === "album" ? (await api.tracks(record.id)).tracks : [];
    mixer.load(deck, record, tracks);
    mixer.setFocus(deck);
  }

  function eject() {
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    setCinema((current) => (current ? { ...current, phase: "eject" } : null));
  }

  return (
    <ShelfContext.Provider
      value={{
        mixer,
        shot,
        disc,
        roomView,
        roomNonce,
        crateMode,
        crateVinyls,
        crateIndex,
        crateScrub,
        setRoomView: chooseRoom,
        openCrate,
        enterCrateMode,
        exitCrateMode,
        selectCrateIndex,
        openDiscs,
        focusModel,
        focusStation,
      }}
    >
    <div className={`app${inRoom ? " in-room" : ""}${crateMode ? " is-crate-mode" : ""}`}>
      <audio ref={audioA} preload="none" />
      <audio ref={audioB} preload="none" />
      <div className="dots" />
      <div className="vignette" />
      <header className="top">
        <div className="brand">
          <span className="mark" aria-hidden="true" />
          <div>
            <p className="kicker">Studio shelf</p>
            <h1>Media Shelf</h1>
          </div>
        </div>
        <div className="filters" role="tablist" aria-label="Filter the shelf">
          {FILTERS.map((entry) => {
            const count = entry.id === "all" ? items.length : (counts.get(entry.id) ?? 0);
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={filter === entry.id}
                className={filter === entry.id ? "on" : ""}
                onClick={() => setFilter(entry.id)}
              >
                {entry.label}
                <span>{count}</span>
              </button>
            );
          })}
        </div>
        <label className="search">
          <span className="sr">Search</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search title, artist, year, tags"
          />
        </label>
        <div className="tools">
          <button type="button" className="primary" onClick={() => setEditing("new")}>
            Add media
          </button>
          <button type="button" className="icon-btn" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
            More
          </button>
          {menuOpen ? (
            <div className="menu">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  api
                    .clearSamples()
                    .then((result) => {
                      setItems((current) => current.filter((item) => !item.sample));
                      setToast(result.deleted ? "Sample items removed. Owned gear stays on the shelf." : "No sample items to remove.");
                    })
                    .catch(needUnlock);
                }}
              >
                Remove sample items
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  api
                    .restoreSamples()
                    .then(async () => {
                      await refresh();
                      setToast("Sample items are back on the shelf.");
                    })
                    .catch(needUnlock);
                }}
              >
                Restore sample items
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  api
                    .rescanLibrary()
                    .then((result) => refresh().then(() => result))
                    .then((result) => {
                      setToast(
                        `Library updated. ${result.music.albums} albums, ${result.music.tracks} tracks, ${result.movies.movies} movies.`,
                      );
                    })
                    .catch(needUnlock);
                }}
              >
                Rescan NAS Music
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void runDiscogsSync();
                }}
              >
                {discogsSyncing ? "Syncing Discogs..." : "Sync Discogs Vinyls"}
              </button>
              {authRequired ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (unlocked) {
                      api
                        .lock()
                        .then((status) => {
                          setUnlocked(status.unlocked);
                          setToast("Shelf locked.");
                        })
                        .catch(needUnlock);
                    } else setPassOpen(true);
                  }}
                >
                  {unlocked ? "Lock shelf" : "Unlock shelf"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setToast("Editing is open. Set ADMIN_PASSCODE before you share this site.");
                  }}
                >
                  Editing is open
                </button>
              )}
            </div>
          ) : null}
        </div>
      </header>
      <main className="stage">
        {!ready ? <p className="loading">Opening the shelf</p> : null}
        {ready && visible.length === 0 ? <p className="loading">Nothing on this shelf yet.</p> : null}
        {ready && items.some((item) => item.customModelId === BOOTH_ID) && !focusId ? <p className="loading">Opening the room</p> : null}
        {ready && visible.length > 0 && !(items.some((item) => item.customModelId === BOOTH_ID) && !focusId) ? (
          <StageBoundary fallback={fallback}>
            <ShelfScene
              ref={shelfRef}
              items={visible}
              focusId={focused?.id ?? null}
              mobile={mobile}
              reduceMotion={reduceMotion}
              filterKey={`${filter}:${query}`}
              revealId={revealId}
              playing={livePlaying}
              deck={liveDeck}
              onFocus={setFocusId}
              onClear={() => {
                const booth = items.find((item) => item.customModelId === BOOTH_ID);
                setFocusId(booth?.id ?? null);
              }}
              onHover={setHoverId}
              onRevealHandled={() => setRevealId(null)}
            />
          </StageBoundary>
        ) : null}
        <p className="hint">
          <strong>
            {cinema
              ? cinema.phase === "insert"
                ? "Disc into the Marantz"
                : cinema.phase === "eject"
                  ? "Back to the room"
                  : "Up to the wall TV"
              : focused
                ? stageLine(focused, livePlaying, liveDeck)
                : hovered
                  ? hovered.title
                  : "Scroll to browse"}
          </strong>
          <span>
            {focused
              ? inRoom
                ? coarsePointer || mobile
                  ? "One finger orbits, two fingers pinch to zoom and pan. Use the buttons to jump around."
                  : "Drag to orbit, right-drag or Shift-drag to pan, scroll to zoom. WASD or arrows walk the room."
                : "Drag to spin"
              : "Click an item to open it"}
          </span>
        </p>
        {inRoom && !crateMode ? (
          <div className="room-views" role="toolbar" aria-label="Jump to a spot in the room">
            {ROOM_JUMPS.map((jump) => {
              const active = jump.views.includes(roomView);
              return (
                <button
                  key={jump.label}
                  type="button"
                  className={active ? "on" : ""}
                  aria-pressed={active}
                  aria-label={jump.label}
                  onClick={() => chooseRoom(jump.view)}
                >
                  <span className="jump-full">{jump.label}</span>
                  <span className="jump-short" aria-hidden="true">
                    {jump.short}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
        {inRoom && !crateMode && (roomView === "deckA" || roomView === "deckB") && !cinema ? (
          <button type="button" className="deck-back" onClick={() => chooseRoom("room")}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to Room
          </button>
        ) : null}
        {inRoom && !crateMode && roomHover && !coarsePointer && ROLE_LABELS[roomHover.role] && !discPicker ? (
          <div
            className="room-tip"
            role="tooltip"
            style={{
              left: Math.min(roomHover.x + 16, (typeof window !== "undefined" ? window.innerWidth : 1200) - 230),
              top: roomHover.y + 18,
            }}
          >
            <strong>{ROLE_LABELS[roomHover.role].label}</strong>
            <span>{ROLE_LABELS[roomHover.role].action}</span>
          </div>
        ) : null}
        {inRoom && crateMode ? (
          <CrateHud
            vinyls={crateVinyls}
            totalVinyls={vinylOnShelf.length}
            activeIndex={crateIndex}
            search={crateSearch}
            onSearchChange={(val) => {
              setCrateSearch(val);
              crateScrub.current.cursor = 0;
              crateScrub.current.target = 0;
              setCrateIndex(0);
            }}
            onSelectIndex={selectCrateIndex}
            onStep={stepCrate}
            onPlay={(item) => void playCrateVinyl(item)}
            playingId={snap.decks[liveDeck].itemId}
            isPlaying={livePlaying}
            discogsStatus={discogsStatus}
            syncing={discogsSyncing}
            onSyncDiscogs={() => void runDiscogsSync()}
            onBackToRoom={() => exitCrateMode("room")}
          />
        ) : null}
        {inRoom && discPicker ? (
          <div className="room-panel" role="dialog" aria-label="CD rack">
            <div className="room-panel-head">
              <strong>CD rack</strong>
              <button type="button" onClick={() => setDiscPicker(false)}>
                Close
              </button>
            </div>
            {cdsOnShelf.length === 0 ? <p>No CDs on the shelf yet. The rack is full of jewel cases.</p> : <p>Pick a CD to open it.</p>}
            <div className="room-panel-list">
              {cdsOnShelf.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    mixer.load(mixer.focus, item, []);
                    setDiscPicker(false);
                    chooseRoom("rack");
                  }}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setFilter("cd");
                setQuery("");
                setFocusId(null);
              }}
            >
              Show CDs on the shelf
            </button>
          </div>
        ) : null}
        {panelItem && !cinema && (stationId || panelItem.customModelId !== BOOTH_ID) ? (
          <InfoPanel
            key={panelItem.id}
            item={panelItem}
            mobile={mobile}
            onClose={() => {
              if (stationId) {
                setStationId(null);
                chooseRoom("room");
                return;
              }
              setFocusId(null);
            }}
            onEdit={() => setEditing(panelItem)}
            onReplace={() => setReplacing(panelItem)}
            onInsert={
              panelItem.libraryKind === "movie"
                ? () => setCinema({ movie: panelItem, phase: "insert" })
                : undefined
            }
            onDelete={() => {
              api
                .remove(panelItem.id)
                .then(() => {
                  setItems((current) => current.filter((item) => item.id !== panelItem.id));
                  setStationId(null);
                  setFocusId(null);
                  setToast("Removed from the shelf.");
                })
                .catch(needUnlock);
            }}
          />
        ) : null}
      </main>
      {!crateMode ? (
      <div className="strip" aria-label="Items on the shelf">
        {visible.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === focusId ? "on" : ""}
            onClick={() => {
              setFocusId(item.id);
              setRevealId(item.id);
            }}
          >
            {item.title}
          </button>
        ))}
      </div>
      ) : null}
      <ul className="sr">
        {visible.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => setFocusId(item.id)}>
              {item.title}, {item.creator}, {item.year ?? "year unknown"}, {TYPE_LABEL[item.type]}
            </button>
          </li>
        ))}
      </ul>
      {editing ? (
        <MediaForm
          item={editing === "new" ? null : editing}
          authRequired={authRequired}
          onClose={() => setEditing(null)}
          onSaved={(saved, another) => {
            upsert(saved);
            setToast(another ? "Saved. Add another." : "Saved.");
            if (!another) {
              setEditing(null);
              setFocusId(saved.id);
              setRevealId(saved.id);
            }
          }}
        />
      ) : null}
      {replacing ? (
        <ReplaceCover
          item={replacing}
          onClose={() => setReplacing(null)}
          onSaved={(saved) => {
            upsert(saved);
            setReplacing(null);
            setToast("Cover updated.");
          }}
        />
      ) : null}
      {passOpen ? (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pass-title">
          <button className="modal-backdrop" type="button" aria-label="Close" onClick={() => setPassOpen(false)} />
          <form
            className="sheet sheet-narrow"
            onSubmit={(event) => {
              event.preventDefault();
              api
                .unlock(passcode)
                .then((status) => {
                  setUnlocked(status.unlocked);
                  setAuthRequired(status.authRequired);
                  setPassOpen(false);
                  setPasscode("");
                  setToast("Shelf unlocked.");
                  if (pendingDiscogsSync.current) {
                    pendingDiscogsSync.current = false;
                    void runDiscogsSync();
                  }
                })
                .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not unlock."));
            }}
          >
            <p className="kicker">Locked</p>
            <h2 id="pass-title">Unlock the shelf</h2>
            <label className="field">
              <span>Passcode</span>
              <input type="password" value={passcode} onChange={(event) => setPasscode(event.target.value)} autoFocus />
            </label>
            <div className="sheet-actions">
              <button className="primary" type="submit">
                Unlock
              </button>
              <button type="button" onClick={() => setPassOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : null}
        <SimHud
          open={simOpen && inRoom && !crateMode && !cinema}
          state={simState}
          onAction={(action: SimActionId) => {
            const next = simRef.current?.triggerAction(action) ?? null;
            if (next) setSimState(next);
          }}
          onClose={() => setSimOpen(false)}
        />
        {(inRoom || (focused && isPlayableType(focused.type))) && !cinema ? (
          <MixerHud mixer={mixer} onLoad={(deck) => void loadDeck(deck)} />
        ) : null}
        {cinema && cinema.phase !== "eject" ? (
          <div className={`cinema${cinema.phase === "screen" ? " is-open" : ""}`}>
            <video ref={videoRef} src={`/api/movies/stream/${cinema.movie.id}`} controls={cinema.phase === "screen"} playsInline autoPlay />
            {cinema.phase === "screen" ? (
              <div className="cinema-bar">
                <button type="button" onClick={() => void videoRef.current?.requestFullscreen()}>
                  Fullscreen
                </button>
                <button type="button" onClick={eject}>
                  Eject / Back to Room
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      {toast ? (
        <button className="toast" type="button" onClick={() => setToast("")}>
          {toast}
        </button>
      ) : null}
      {error ? (
        <button className="toast is-error" type="button" onClick={() => setError("")}>
          {error}
        </button>
      ) : null}
    </div>
    </ShelfContext.Provider>
  );
}
