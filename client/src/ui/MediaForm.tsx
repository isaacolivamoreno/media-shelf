import { useEffect, useState, type ClipboardEvent } from "react";
import {
  FORMAT_PRESETS,
  MEDIA_TYPES,
  TYPE_LABEL,
  coverAspect,
  creatorLabel,
  editionLabel,
  type MediaItem,
  type MediaType,
} from "../../../shared/types";
import { ApiError, api } from "../api";
import { CoverPicker } from "./CoverPicker";
import { type CoverDraft, coverFromUrl, emptyCover, isImageFile } from "./covers";

const DISC_COLORS = ["#161616", "#e4572e", "#1f4b99", "#e2b340", "#f4f1ea", "#2f6b4f"];

function replaceDraft(current: CoverDraft, next: CoverDraft): CoverDraft {
  if (current.preview.startsWith("blob:") && current.preview !== next.preview) URL.revokeObjectURL(current.preview);
  return next;
}

export function MediaForm({
  item,
  authRequired,
  onClose,
  onSaved,
}: {
  item: MediaItem | null;
  authRequired: boolean;
  onClose: () => void;
  onSaved: (saved: MediaItem, another: boolean) => void;
}) {
  const editing = Boolean(item);
  const [type, setType] = useState<MediaType>(item?.type ?? "vinyl");
  const [format, setFormat] = useState(item?.format ?? FORMAT_PRESETS.vinyl[0] ?? "");
  const [title, setTitle] = useState(item?.title ?? "");
  const [creator, setCreator] = useState(item?.creator ?? "");
  const [year, setYear] = useState(item?.year ? String(item.year) : "");
  const [tags, setTags] = useState(item?.tags.join(", ") ?? "");
  const [edition, setEdition] = useState(item?.edition ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [link, setLink] = useState(item?.link ?? "");
  const [discColor, setDiscColor] = useState(item?.discColor || "#161616");
  const [front, setFront] = useState<CoverDraft>(coverFromUrl(item?.coverFront));
  const [back, setBack] = useState<CoverDraft>(coverFromUrl(item?.coverBack));
  const [slot, setSlot] = useState<"front" | "back">("front");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    return () => {
      if (front.preview.startsWith("blob:")) URL.revokeObjectURL(front.preview);
      if (back.preview.startsWith("blob:")) URL.revokeObjectURL(back.preview);
    };
  }, [front.preview, back.preview]);

  function chooseType(next: MediaType) {
    setType(next);
    if (!FORMAT_PRESETS[next].includes(format)) setFormat(FORMAT_PRESETS[next][0] ?? "");
    if (next !== "vinyl") setDiscColor("#161616");
  }

  async function attachFile(file: File) {
    const next = { file, ref: "", preview: URL.createObjectURL(file), clear: false };
    if (slot === "front") setFront((current) => replaceDraft(current, next));
    else setBack((current) => replaceDraft(current, next));
  }

  async function attachUrl(url: string) {
    setBusy(true);
    setError("");
    try {
      const saved = await api.importUrl(url);
      const next = { file: null, ref: saved.ref, preview: saved.url, clear: false };
      if (slot === "front") setFront((current) => replaceDraft(current, next));
      else setBack((current) => replaceDraft(current, next));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not fetch that image.");
    } finally {
      setBusy(false);
    }
  }

  function onPaste(event: ClipboardEvent) {
    const files = Array.from(event.clipboardData.files);
    const image = files.find((file) => isImageFile(file));
    if (!image) {
      for (const entry of event.clipboardData.items) {
        if (entry.type.startsWith("image/")) {
          const file = entry.getAsFile();
          if (file) {
            event.preventDefault();
            void attachFile(file);
            return;
          }
        }
      }
    }
    if (image) {
      event.preventDefault();
      void attachFile(image);
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea")) return;
    const text = event.clipboardData.getData("text").trim();
    if (/^https?:\/\//i.test(text)) {
      event.preventDefault();
      void attachUrl(text);
    }
  }

  function fillFromHit(hit: { title: string; creator: string; year: number | null }) {
    setTitle((current) => current || hit.title);
    setCreator((current) => current || hit.creator);
    setYear((current) => current || (hit.year ? String(hit.year) : ""));
  }

  async function submit(another: boolean) {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Title is required.");
      return;
    }
    if (year.trim() && !/^\d{4}$/.test(year.trim())) {
      setError("Year must be a four digit year.");
      return;
    }
    if (link.trim() && !/^https?:\/\//i.test(link.trim())) {
      setError("Link must be a full http or https URL.");
      return;
    }
    const body = new FormData();
    body.set("type", type);
    body.set("format", format.trim());
    body.set("title", cleanTitle);
    body.set("creator", creator.trim());
    body.set("year", year.trim());
    body.set("tags", tags);
    body.set("edition", edition.trim());
    body.set("notes", notes.trim());
    body.set("link", link.trim());
    if (type === "vinyl") body.set("discColor", discColor);
    if (item?.customModelId) body.set("customModelId", item.customModelId);
    if (front.file) body.append("coverFront", front.file);
    if (front.ref) body.set("coverFrontRef", front.ref);
    if (front.clear) body.set("coverFrontClear", "1");
    if (back.file) body.append("coverBack", back.file);
    if (back.ref) body.set("coverBackRef", back.ref);
    if (back.clear) body.set("coverBackClear", "1");
    setBusy(true);
    setError("");
    try {
      const result = item ? await api.update(item.id, body) : await api.create(body);
      onSaved(result.item, another);
      if (another) {
        setTitle("");
        setCreator("");
        setYear("");
        setTags("");
        setEdition("");
        setNotes("");
        setLink("");
        setFront(emptyCover());
        setBack(emptyCover());
        setNotice("Saved. Add another.");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save that item.");
    } finally {
      setBusy(false);
    }
  }

  const suggest = [title, creator].filter(Boolean).join(" ");

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="media-form-title" onPaste={onPaste}>
      <button className="modal-backdrop" type="button" aria-label="Close" onClick={onClose} />
      <form
        className="sheet"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(false);
        }}
      >
        <header className="sheet-head">
          <div>
            <p className="kicker">{editing ? "Edit" : "Add to the shelf"}</p>
            <h2 id="media-form-title">{editing ? "Edit media" : "New media"}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            Close
          </button>
        </header>
        <div className="type-row" role="radiogroup" aria-label="Media type">
          {MEDIA_TYPES.map((entry) => (
            <button key={entry} type="button" className={type === entry ? "on" : ""} onClick={() => chooseType(entry)} aria-pressed={type === entry}>
              {TYPE_LABEL[entry]}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Format</span>
          <input list="format-presets" value={format} onChange={(event) => setFormat(event.target.value)} />
          <datalist id="format-presets">
            {FORMAT_PRESETS[type].map((preset) => (
              <option key={preset} value={preset} />
            ))}
          </datalist>
        </label>
        <div className="preset-row">
          {FORMAT_PRESETS[type].map((preset) => (
            <button key={preset} type="button" className={format === preset ? "on" : ""} onClick={() => setFormat(preset)}>
              {preset}
            </button>
          ))}
        </div>
        <div className="split">
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} required />
          </label>
          <label className="field">
            <span>{creatorLabel(type)}</span>
            <input value={creator} onChange={(event) => setCreator(event.target.value)} />
          </label>
        </div>
        <div className="split">
          <label className="field">
            <span>Year</span>
            <input inputMode="numeric" maxLength={4} value={year} onChange={(event) => setYear(event.target.value)} />
          </label>
          <label className="field">
            <span>Genre / tags</span>
            <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Jazz, Live" />
          </label>
        </div>
        <label className="field">
          <span>{editionLabel(type)}</span>
          <input value={edition} onChange={(event) => setEdition(event.target.value)} />
        </label>
        <label className="field">
          <span>Notes</span>
          <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <label className="field">
          <span>Link</span>
          <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" />
        </label>
        {type === "vinyl" ? (
          <div className="field">
            <span>Disc color</span>
            <div className="swatches">
              {DISC_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={discColor === color ? "on" : ""}
                  style={{ background: color }}
                  aria-label={color}
                  onClick={() => setDiscColor(color)}
                />
              ))}
            </div>
          </div>
        ) : null}
        <div className="cover-grid" style={{ ["--front-aspect" as string]: String(coverAspect(type)) }}>
          <CoverPicker
            label="Front cover"
            type={type}
            draft={front}
            active={slot === "front"}
            onActivate={() => setSlot("front")}
            suggest={suggest}
            onHit={fillFromHit}
            onChange={(next) => setFront((current) => replaceDraft(current, next))}
          />
          <CoverPicker
            label="Back cover"
            type={type}
            draft={back}
            active={slot === "back"}
            onActivate={() => setSlot("back")}
            suggest={suggest}
            onChange={(next) => setBack((current) => replaceDraft(current, next))}
          />
        </div>
        {!authRequired ? (
          <p className="lock-note">Editing is open on this shelf. Set ADMIN_PASSCODE before you share it.</p>
        ) : null}
        {error ? <p className="form-error">{error}</p> : null}
        {notice ? <p className="form-note">{notice}</p> : null}
        <div className="sheet-actions">
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Saving" : editing ? "Save changes" : "Save"}
          </button>
          {editing ? null : (
            <button type="button" disabled={busy} onClick={() => void submit(true)}>
              Save and add another
            </button>
          )}
          <button type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
