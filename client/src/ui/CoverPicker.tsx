import { useEffect, useId, useState } from "react";
import type { CoverHit, MediaType } from "../../../shared/types";
import { coverAspect } from "../../../shared/types";
import { ApiError, api, proxyThumb } from "../api";
import { type CoverDraft, isImageFile } from "./covers";

export function CoverPicker({
  label,
  type,
  draft,
  onChange,
  active,
  onActivate,
  onHit,
  suggest,
}: {
  label: string;
  type: MediaType;
  draft: CoverDraft;
  onChange: (next: CoverDraft) => void;
  active: boolean;
  onActivate: () => void;
  onHit?: (hit: CoverHit) => void;
  suggest: string;
}) {
  const inputId = useId();
  const cameraId = useId();
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState(suggest);
  const [hits, setHits] = useState<CoverHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (searchOpen) setQ(suggest);
  }, [searchOpen, suggest]);

  function takeFile(file: File | undefined) {
    if (!isImageFile(file)) {
      setError("Choose an image file.");
      return;
    }
    setError("");
    onChange({ file, ref: "", preview: URL.createObjectURL(file), clear: false });
  }

  async function search() {
    const query = q.trim();
    if (!query) {
      setError("Type a title or artist to search.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.searchCovers(query, type);
      setHits(result.results);
      if (result.results.length === 0) setError("No covers found. Try another search, or upload one.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Cover search failed.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(hit: CoverHit) {
    setBusy(true);
    setError("");
    try {
      const saved = await api.importUrl(hit.imageUrl);
      onChange({ file: null, ref: saved.ref, preview: saved.url, clear: false });
      onHit?.(hit);
      setSearchOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save that cover.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`cover-picker${active ? " is-active" : ""}`} onPointerDown={onActivate}>
      <div className="cover-label">
        <span>{label}</span>
        {active ? <em>Paste lands here</em> : null}
      </div>
      <label
        className="cover-frame"
        style={{ aspectRatio: String(coverAspect(type)) }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          takeFile(event.dataTransfer.files[0]);
        }}
      >
        {draft.preview ? <img src={draft.preview} alt="" /> : <span className="cover-empty">Drop, paste, or choose a photo</span>}
        <input id={inputId} type="file" accept="image/*,.heic,.heif,.avif" onChange={(event) => takeFile(event.target.files?.[0])} />
      </label>
      <div className="cover-actions">
        <label htmlFor={inputId}>Choose file</label>
        <label htmlFor={cameraId}>Use camera</label>
        <input id={cameraId} type="file" accept="image/*" capture="environment" onChange={(event) => takeFile(event.target.files?.[0])} />
        <button type="button" onClick={() => setSearchOpen((open) => !open)}>
          Find cover art
        </button>
        {draft.preview ? (
          <button type="button" onClick={() => onChange({ file: null, ref: "", preview: "", clear: true })}>
            Remove
          </button>
        ) : null}
      </div>
      {searchOpen ? (
        <div className="cover-search">
          <div className="search-row">
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Title or artist"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void search();
                }
              }}
            />
            <button type="button" onClick={() => void search()} disabled={busy}>
              {busy ? "Searching" : "Search"}
            </button>
          </div>
          <div className="hit-grid">
            {hits.map((hit) => (
              <button type="button" key={hit.id} className="hit" onClick={() => void choose(hit)} disabled={busy}>
                <img src={proxyThumb(hit.thumbUrl)} alt="" />
                <span>
                  <strong>{hit.title}</strong>
                  <small>
                    {hit.creator}
                    {hit.year ? ` · ${hit.year}` : ""}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
