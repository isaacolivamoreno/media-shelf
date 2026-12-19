import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BOOTH_ID } from "../../shared/gear";
import { TYPE_LABEL, type MediaItem, type MediaType } from "../../shared/types";
import { ApiError, api } from "./api";
import { BoothMixer, type DeckId } from "./audio/mixer";
import { ShelfScene, type ShelfHandle } from "./scene/ShelfScene";
import { ShelfContext, type CinemaShot, type RoomView } from "./shelfState";
import { InfoPanel } from "./ui/InfoPanel";
import { MediaForm } from "./ui/MediaForm";
import { MixerHud } from "./ui/MixerHud";
import { ReplaceCover } from "./ui/ReplaceCover";
import { ROLE_LABELS, ROOM_HOVER_EVENT, type RoomHoverDetail } from "./ui/roomHover";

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
  if (item.type === "cd") return playing ? "Disc spinning" : "CD ready";
  if (item.type === "cassette") return "Reels turning";
  return "On the stage";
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
  const [roomView, setRoomView] = useState<RoomView>("room");
  const landed = useRef(false);
  const [stationId, setStationId] = useState<string | null>(null);
  const [roomNonce, setRoomNonce] = useState(0);
  const [crateTitles, setCrateTitles] = useState<string[] | null>(null);
  const [discPicker, setDiscPicker] = useState(false);
  const shelfRef = useRef<ShelfHandle>(null);
  const [roomHover, setRoomHover] = useState<RoomHoverDetail>(null);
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
    const [status, media] = await Promise.all([api.auth(), api.media()]);
    setAuthRequired(status.authRequired);
    setUnlocked(status.unlocked);
    setItems(media.items);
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
    if (!focused || (focused.type !== "vinyl" && focused.type !== "cd")) return;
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
    setFocusId(booth.id);
  }, [items, ready]);

  useEffect(() => {
    setRoomView("room");
    setStationId(null);
    setCrateTitles(null);
    setDiscPicker(false);
  }, [focusId]);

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
        else if (inRoom) {
          setStationId(null);
          setCrateTitles(null);
          setDiscPicker(false);
          chooseRoom("room");
        } else if (focusId) {
          const booth = items.find((item) => item.customModelId === BOOTH_ID);
          setFocusId(booth?.id ?? null);
        }
        return;
      }
      if (typing || editing || replacing || passOpen) return;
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
  }, [crateTitles, discPicker, editing, focusId, inRoom, items, menuOpen, passOpen, replacing, roomView, stationId, visible]);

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
  const vinylOnShelf = items.filter((item) => item.type === "vinyl");
  const cdsOnShelf = items.filter((item) => item.type === "cd");

  function chooseRoom(view: RoomView) {
    setRoomView(view);
    setRoomNonce((current) => current + 1);
    if (view !== "bay" && view !== "rack") setDiscPicker(false);
    if (view === "room") {
      setStationId(null);
      setCrateTitles(null);
    }
  }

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

  function openCrate(titles: string[]) {
    setCrateTitles(titles);
    setDiscPicker(false);
  }

  function openDiscs() {
    setDiscPicker(true);
    setCrateTitles(null);
    setRoomView("bay");
    setRoomNonce((current) => current + 1);
  }

  function focusModel(modelId: string) {
    const item = items.find((entry) => entry.customModelId === modelId);
    if (!item) return;
    setFilter("all");
    setQuery("");
    setFocusId(item.id);
  }

  async function loadVinyl(item: MediaItem) {
    const tracks = item.libraryKind === "album" ? (await api.tracks(item.id)).tracks : [];
    const deck = mixer.focus;
    mixer.load(deck, item, tracks);
    mixer.setFocus(deck);
    setCrateTitles(null);
  }

  async function loadDeck(deck: DeckId) {
    const playable = (item: MediaItem | null | undefined) => item && (item.type === "vinyl" || item.type === "cd");
    const record = playable(focused) ? focused : items.find((item) => item.id === mixer.decks[deck].itemId && (item.type === "vinyl" || item.type === "cd"));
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
        setRoomView: chooseRoom,
        openCrate,
        openDiscs,
        focusModel,
        focusStation,
      }}
    >
    <div className={`app${inRoom ? " in-room" : ""}`}>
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
        {inRoom ? (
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
        {inRoom && (roomView === "deckA" || roomView === "deckB") && !cinema ? (
          <button type="button" className="deck-back" onClick={() => chooseRoom("room")}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to Room
          </button>
        ) : null}
        {inRoom && roomHover && !coarsePointer && ROLE_LABELS[roomHover.role] && !crateTitles && !discPicker ? (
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
        {inRoom && crateTitles ? (
          <div className="room-panel" role="dialog" aria-label="Vinyl crate">
            <div className="room-panel-head">
              <strong>Vinyl crate</strong>
              <button type="button" onClick={() => setCrateTitles(null)}>
                Close
              </button>
            </div>
            <p>Dig the sleeves, then play an album from the shelf.</p>
            <div className="room-panel-list">
              {crateTitles.map((title) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => {
                    const match = vinylOnShelf.find((item) => item.title.toLowerCase() === title.toLowerCase());
                    if (match) {
                      loadVinyl(match).catch(() => undefined);
                      return;
                    }
                    setToast("That sleeve is in the crate. Choose an album from the shelf to play it.");
                  }}
                >
                  {title}
                </button>
              ))}
            </div>
            {vinylOnShelf.length > 0 ? (
              <>
                <p>On the shelf</p>
                <div className="room-panel-list">
                  {vinylOnShelf.map((item) => (
                    <button key={item.id} type="button" onClick={() => loadVinyl(item).catch(() => undefined)}>
                      {item.title}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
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
        {(inRoom || focused?.type === "vinyl" || focused?.type === "cd") && !cinema ? <MixerHud mixer={mixer} onLoad={(deck) => void loadDeck(deck)} /> : null}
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
