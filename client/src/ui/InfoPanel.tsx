import { useState } from "react";
import { TYPE_LABEL, type MediaItem } from "../../../shared/types";
import type { DeckId } from "../scene/vinylBooth";

export function InfoPanel({
  item,
  mobile,
  onClose,
  onEdit,
  onReplace,
  onDelete,
  playing,
  deck,
  onTogglePlay,
  onDeck,
  onInsert,
}: {
  item: MediaItem;
  mobile: boolean;
  onClose: () => void;
  onEdit: () => void;
  onReplace: () => void;
  onDelete: () => void;
  playing?: boolean;
  deck?: DeckId;
  onTogglePlay?: () => void;
  onDeck?: (deck: DeckId) => void;
  onInsert?: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const bits = [item.format, item.edition].filter(Boolean);
  return (
    <aside className={`panel${mobile ? " is-sheet" : ""}`}>
      <div className="panel-top">
        <p className="kicker">{item.customModelId ? item.edition || "Audio Gear" : TYPE_LABEL[item.type]}</p>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
          Close
        </button>
      </div>
      {item.coverFront ? <img className="panel-cover" src={item.coverFront} alt="" /> : null}
      <h2>{item.title}</h2>
      <p className="panel-creator">
        {item.creator || "Unknown"}
        {item.year ? <span> · {item.year}</span> : null}
      </p>
      {bits.length ? <p className="panel-meta">{bits.join(" · ")}</p> : null}
      {item.tags.length ? (
        <ul className="tag-list">
          {item.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      ) : null}
      {onInsert ? (
        <div className="transport">
          <button type="button" className="primary" onClick={onInsert}>
            Insert & Play
          </button>
        </div>
      ) : null}
      {onTogglePlay ? (
        <div className="transport">
          <button type="button" className="primary" onClick={onTogglePlay}>
            {playing ? "Pause" : "Play"}
          </button>
          <div className="deck-switch" role="group" aria-label="Turntable">
            <button type="button" className={deck === "a" ? "on" : ""} aria-pressed={deck === "a"} onClick={() => onDeck?.("a")}>
              Deck A
            </button>
            <button type="button" className={deck === "b" ? "on" : ""} aria-pressed={deck === "b"} onClick={() => onDeck?.("b")}>
              Deck B
            </button>
          </div>
        </div>
      ) : null}
      {item.notes ? <p className="panel-notes">{item.notes}</p> : null}
      {item.link ? (
        <a className="text-link" href={item.link} target="_blank" rel="noreferrer">
          Open link
        </a>
      ) : null}
      <div className="panel-actions">
        <button type="button" className="primary" onClick={onEdit}>
          Edit
        </button>
        <button type="button" onClick={onReplace}>
          Replace cover
        </button>
        <button
          type="button"
          className="danger"
          onClick={() => {
            if (!confirm) {
              setConfirm(true);
              return;
            }
            onDelete();
          }}
        >
          {confirm ? "Delete this item?" : "Delete"}
        </button>
      </div>
    </aside>
  );
}
