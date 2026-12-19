import { useEffect, useRef, type TouchEvent } from "react";
import type { DiscogsStatus, MediaItem } from "../../../shared/types";

interface CrateHudProps {
  vinyls: MediaItem[];
  totalVinyls: number;
  activeIndex: number;
  search: string;
  onSearchChange: (value: string) => void;
  onSelectIndex: (index: number) => void;
  onStep: (delta: number) => void;
  onPlay: (item: MediaItem) => void;
  playingId: string | null;
  isPlaying: boolean;
  discogsStatus: DiscogsStatus | null;
  syncing: boolean;
  onSyncDiscogs: () => void;
  onBackToRoom: () => void;
}

function formatSyncStamp(iso: string | null | undefined): string {
  if (!iso) return "Not synced yet";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Synced";
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function CrateHud({
  vinyls,
  totalVinyls,
  activeIndex,
  search,
  onSearchChange,
  onSelectIndex,
  onStep,
  onPlay,
  playingId,
  isPlaying,
  discogsStatus,
  syncing,
  onSyncDiscogs,
  onBackToRoom,
}: CrateHudProps) {
  const active = vinyls[activeIndex] ?? null;
  const listRef = useRef<HTMLDivElement>(null);
  const wheelLock = useRef(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const container = listRef.current;
    if (!container || !active) return;
    const btn = container.querySelector<HTMLButtonElement>(`button[data-vinyl-id="${active.id}"]`);
    btn?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active?.id]);

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".crate-list, input, textarea")) return;
      if (vinyls.length <= 1) return;
      const now = performance.now();
      if (now - wheelLock.current < 130) return;
      const dominant = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (Math.abs(dominant) < 12) return;
      wheelLock.current = now;
      onStep(dominant > 0 ? 1 : -1);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, [onStep, vinyls.length]);

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    if (!touch) return;
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      onStep(dx < 0 ? 1 : -1);
    }
  }

  const activeIsPlaying = Boolean(active && playingId === active.id && isPlaying);
  const labelLine = active
    ? [active.label || active.edition, active.catalogNumber && !active.edition.includes(active.catalogNumber) ? active.catalogNumber : ""]
        .filter(Boolean)
        .join(" / ")
    : "";

  return (
    <aside
      className="crate-hud"
      aria-label="Amoeba vinyl crate browser"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="crate-hud-head">
        <div>
          <span className="crate-kicker">Amoeba Music Crate</span>
          <strong>
            {vinyls.length > 0
              ? `${activeIndex + 1} of ${vinyls.length}${search.trim() ? ` (${totalVinyls} total)` : " vinyls"}`
              : "No matching vinyls"}
          </strong>
        </div>
        <div className="crate-head-actions">
          <button
            type="button"
            className="crate-btn"
            onClick={onSyncDiscogs}
            disabled={syncing}
            title={
              discogsStatus?.configured
                ? `Sync Discogs collection for ${discogsStatus.username}`
                : "Trigger Discogs sync (requires DISCOGS_TOKEN on server)"
            }
          >
            {syncing ? "Syncing..." : "Sync Discogs"}
          </button>
          <button type="button" className="crate-btn primary" onClick={onBackToRoom}>
            Back to Room
          </button>
        </div>
      </div>

      <div className="crate-search-row">
        <label className="sr" htmlFor="crate-search-input">
          Filter vinyls in crate
        </label>
        <input
          id="crate-search-input"
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter artist, album, label, genre..."
        />
        {search ? (
          <button type="button" className="crate-clear" onClick={() => onSearchChange("")}>
            Clear
          </button>
        ) : null}
      </div>

      {active ? (
        <div className="crate-active">
          <div className="crate-cover-wrap">
            {active.coverFront ? (
              <img src={active.coverFront} alt={`${active.title} cover`} className="crate-cover" />
            ) : (
              <div className="crate-cover placeholder" aria-hidden="true">
                LP
              </div>
            )}
          </div>
          <div className="crate-meta">
            <h2>{active.title}</h2>
            <p className="crate-artist">{active.creator || "Unknown Artist"}</p>
            <p className="crate-details">
              {[active.year ? String(active.year) : null, active.format || '12" LP'].filter(Boolean).join(" / ")}
            </p>
            {labelLine ? <p className="crate-label">{labelLine}</p> : null}
            {active.tags.length > 0 ? (
              <div className="crate-tags">
                {active.tags.slice(0, 4).map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="crate-empty">
          <p>
            {totalVinyls === 0
              ? "No vinyl records are synced yet. Add DISCOGS_TOKEN on your NAS or click Sync Discogs."
              : "No records match that filter."}
          </p>
        </div>
      )}

      <div className="crate-controls">
        <button
          type="button"
          className="crate-btn"
          onClick={() => onStep(-1)}
          disabled={vinyls.length <= 1}
          aria-label="Previous record"
        >
          Prev
        </button>
        <button
          type="button"
          className="crate-btn"
          onClick={() => onStep(1)}
          disabled={vinyls.length <= 1}
          aria-label="Next record"
        >
          Next
        </button>
        {active ? (
          <button
            type="button"
            className={activeIsPlaying ? "crate-btn primary" : "crate-btn"}
            onClick={() => onPlay(active)}
          >
            {activeIsPlaying ? "Pause" : "Play"}
          </button>
        ) : null}
        {active?.link ? (
          <a
            className="crate-btn crate-link"
            href={active.link}
            target="_blank"
            rel="noopener noreferrer"
          >
            Discogs
          </a>
        ) : null}
      </div>

      {vinyls.length > 0 ? (
        <div className="crate-list" ref={listRef} role="listbox" aria-label="Records in crate">
          {vinyls.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              data-vinyl-id={item.id}
              className={idx === activeIndex ? "on" : ""}
              onClick={() => onSelectIndex(idx)}
            >
              <span className="crate-list-num">{String(idx + 1).padStart(2, "0")}</span>
              <span className="crate-list-text">
                <strong>{item.title}</strong>
                <small>{item.creator || "Unknown Artist"}{item.year ? ` (${item.year})` : ""}</small>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="crate-foot">
        <span>
          {discogsStatus?.configured
            ? `Discogs (@${discogsStatus.username}): ${formatSyncStamp(discogsStatus.lastSyncedAt)}`
            : "Set DISCOGS_TOKEN on your NAS to auto-sync Discogs"}
        </span>
        <span className="crate-tip">Arrows, scroll, or tap a sleeve to flip</span>
      </div>
    </aside>
  );
}
