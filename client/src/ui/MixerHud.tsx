import { useSyncExternalStore } from "react";
import type { BoothMixer, DeckId } from "../audio/mixer";

function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function MixerHud({ mixer, onLoad }: { mixer: BoothMixer; onLoad: (deck: DeckId) => void }) {
  const snap = useSyncExternalStore(mixer.subscribe, mixer.snapshot, mixer.snapshot);
  const deck = snap.focus;
  const state = snap.decks[deck];
  const ratio = state.duration > 0 ? Math.min(1, state.current / state.duration) : 0;
  return (
    <section className="mixer" aria-label="DJ mixer">
      <div className="mixer-row">
        <button type="button" onClick={() => void mixer.prev(deck)} aria-label="Previous track">
          Prev
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            mixer.unlock();
            void mixer.toggle(deck);
          }}
        >
          {state.playing ? "Pause" : "Play"}
        </button>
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
        <label className="mixer-slider">
          A
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(snap.crossfade * 1000)}
            aria-label="Crossfader"
            onChange={(event) => mixer.setCrossfade(Number(event.target.value) / 1000)}
          />
          B
        </label>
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
        <button type="button" onClick={() => mixer.toggleLamp()}>
          {snap.lampOn ? "Lamp on" : "Lamp off"}
        </button>
      </div>
      {state.tracks.length ? (
        <ol className="tracklist">
          {state.tracks.map((track, index) => (
            <li key={track.id}>
              <button
                type="button"
                className={index === state.index ? "on" : ""}
                onClick={() => void mixer.playIndex(deck, index)}
              >
                <span>{track.trackNumber ?? index + 1}</span>
                {track.title}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mixer-note">
          {state.source === "preview" ? "Preview" : state.source === "demo" ? "Demo loop" : state.itemId ? state.title : "Load a record onto this deck."}
        </p>
      )}
    </section>
  );
}
