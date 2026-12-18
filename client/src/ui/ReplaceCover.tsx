import { useState } from "react";
import type { MediaItem } from "../../../shared/types";
import { ApiError, api } from "../api";
import { CoverPicker } from "./CoverPicker";
import { type CoverDraft, emptyCover } from "./covers";

export function ReplaceCover({
  item,
  onClose,
  onSaved,
}: {
  item: MediaItem;
  onClose: () => void;
  onSaved: (item: MediaItem) => void;
}) {
  const [draft, setDraft] = useState<CoverDraft>(emptyCover());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function commit(next: CoverDraft) {
    if (draft.preview.startsWith("blob:") && draft.preview !== next.preview) URL.revokeObjectURL(draft.preview);
    setDraft(next);
    if (!next.file && !next.ref) return;
    const body = new FormData();
    body.set("slot", "front");
    if (next.file) body.append("file", next.file);
    if (next.ref) body.set("ref", next.ref);
    setBusy(true);
    setError("");
    try {
      const result = await api.replaceCover(item.id, body);
      onSaved(result.item);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not replace that cover.");
      setBusy(false);
    }
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="replace-title">
      <button className="modal-backdrop" type="button" aria-label="Close" onClick={onClose} />
      <div className="sheet sheet-narrow">
        <header className="sheet-head">
          <div>
            <p className="kicker">Cover</p>
            <h2 id="replace-title">Replace cover</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            Close
          </button>
        </header>
        <p className="lock-note">Pick a photo, paste one, or search. It saves as soon as you choose it.</p>
        <CoverPicker
          label={item.title}
          type={item.type}
          draft={draft}
          active
          onActivate={() => undefined}
          suggest={[item.title, item.creator].filter(Boolean).join(" ")}
          onChange={(next) => void commit(next)}
        />
        {busy ? <p className="form-note">Saving cover</p> : null}
        {error ? <p className="form-error">{error}</p> : null}
      </div>
    </div>
  );
}
