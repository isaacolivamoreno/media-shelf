import { useEffect, useState, useSyncExternalStore } from "react";
import type { BoothMixer, DeckId } from "../audio/mixer";

function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function crossfadeText(value: number) {
  if (value <= 0.001) return "Deck A only";
  if (value >= 0.999) return "Deck B only";
  if (Math.abs(value - 0.5) < 0.001) return "Center, both decks";
  return value < 0.5 ? `Toward Deck A, ${Math.round((1 - value) * 100)} percent` : `Toward Deck B, ${Math.round(value * 100)} percent`;
}

function useIsPhone() {
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const apply = () => setPhone(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return phone;
}

function PlayIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
    </svg>
  );
}

export function MixerHud({ mixer, onLoad }: { mixer: BoothMixer; onLoad: (deck: DeckId) => void }) {
  const snap = useSyncExternalStore(mixer.subscribe, mixer.snapshot, mixer.snapshot);
  const phone = useIsPhone();
  const [expanded, setExpanded] = useState(false);
  const deck = snap.focus;
  const state = snap.decks[deck];
  const ratio = state.duration > 0 ? Math.min(1, state.current / state.duration) : 0;
  const collapsed = phone && !expanded;
  const track = state.tracks[state.index];
  const title = track?.title || state.title || "Nothing loaded";
  const subtitle = state.itemId
    ? [state.artist, `Deck ${deck.toUpperCase()}`, state.source === "preview" ? "Preview" : state.source === "demo" ? "Demo loop" : ""]
        .filter(Boolean)
        .join(" · ")
    : "Load a record onto this deck";

  const togglePlay = () => {
    mixer.unlock();
    void mixer.toggle(deck);
  };

  return (
    <section className={`mixer${collapsed ? " is-collapsed" : ""}${phone ? " is-phone" : ""}`} aria-label="DJ mixer">
      <div className="mixer-now">
        <button
          type="button"
          className="mixer-play"
          onClick={togglePlay}
          aria-label={state.playing ? "Pause" : "Play"}
          disabled={!state.itemId}
        >
          <PlayIcon playing={state.playing} />
        </button>
        <div className="mixer-now-text">
          <strong title={title}>{title}</strong>
          <span>{subtitle}</span>
        </div>
        {phone ? (
          <button
            type="button"
            className="mixer-expand"
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse mixer controls" : "Expand mixer controls"}
            onClick={() => setExpanded((value) => !value)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={expanded ? "is-down" : ""}>
              <path d="M6 14.5l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : null}
      </div>
      {collapsed ? (
        <div className="mixer-progress" aria-hidden="true">
          <span style={{ width: `${Math.round(ratio * 100)}%` }} />
        </div>
      ) : (
        <div className="mixer-body">
          <div className="mixer-row">
            <button type="button" onClick={() => void mixer.prev(deck)} aria-label="Previous track">
              Prev
            </button>
            {phone ? null : (
              <button type="button" className="primary" onClick={togglePlay}>
                {state.playing ? "Pause" : "Play"}
              </button>
            )}
            <button type="button" onClick={() => void mixer.next(deck)} aria-label="Next track">
              Next
            </button>
            <div className="deck-switch" role="group" aria-label="Deck">
              <button type="button" className={deck === "a" ? "on" : ""} aria-pressed={deck === "a"} onClick={() => mixer.setFocus("a")}>
                Deck A
              </button>
              <button type="button" className={deck === "b" ? "on" : ""} aria-pressed={deck === "b"} onClick={() => mixer.setFocus("b")}>
                Deck B
              </button>
            </div>
            <button type="button" onClick={() => onLoad("a")}>
              Load Deck A
            </button>
            <button type="button" onClick={() => onLoad("b")}>
              Load Deck B
            </button>
          </div>
          <label className="mixer-seek">
            <span>{clock(state.current)}</span>
            <input
              type="range"
              min={0}
              max={1000}
              value={Math.round(ratio * 1000)}
              aria-label="Track position"
              onChange={(event) => mixer.seek(deck, Number(event.target.value) / 1000)}
            />
            <span>{clock(state.duration)}</span>
          </label>
          <div className="mixer-row">
            <div className="crossfader" role="group" aria-label="Crossfader">
              <span className="crossfader-label">Crossfader</span>
              <label className="mixer-slider">
                A
                <input
                  type="range"
                  min={0}
                  max={1000}
                  value={Math.round(snap.crossfade * 1000)}
                  aria-label="Crossfader, Deck A to Deck B"
                  aria-valuetext={crossfadeText(snap.crossfade)}
                  onChange={(event) => mixer.setCrossfade(Number(event.target.value) / 1000)}
                  onDoubleClick={() => mixer.setCrossfade(0.5)}
                />
                B
              </label>
              <div className="crossfader-snaps">
                <button type="button" className={snap.crossfade <= 0.001 ? "on" : ""} onClick={() => mixer.setCrossfade(0)} aria-label="Crossfade fully to Deck A">
                  A
                </button>
                <button
                  type="button"
                  className={Math.abs(snap.crossfade - 0.5) < 0.001 ? "on" : ""}
                  onClick={() => mixer.setCrossfade(0.5)}
                  aria-label="Center the crossfader"
                >
                  Center
                </button>
                <button type="button" className={snap.crossfade >= 0.999 ? "on" : ""} onClick={() => mixer.setCrossfade(1)} aria-label="Crossfade fully to Deck B">
                  B
                </button>
              </div>
            </div>
            <label className="mixer-slider">
              Vol
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(snap.volume * 1000)}
                aria-label="Volume"
                onChange={(event) => mixer.setVolume(Number(event.target.value) / 1000)}
              />
            </label>
            <button type="button" aria-pressed={snap.lampOn} onClick={() => mixer.toggleLamp()}>
              {snap.lampOn ? "Lamp on" : "Lamp off"}
            </button>
          </div>
          {state.tracks.length ? (
            <ol className="tracklist">
              {state.tracks.map((entry, index) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={index === state.index ? "on" : ""}
                    onClick={() => void mixer.playIndex(deck, index)}
                  >
                    <span>{entry.trackNumber ?? index + 1}</span>
                    {entry.title}
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      )}
    </section>
  );
}
