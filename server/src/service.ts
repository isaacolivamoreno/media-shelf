import { randomUUID } from "node:crypto";
import { BOOTH_ID, GEAR_SEED } from "../../shared/gear.ts";
import { FORMAT_PRESETS, isMediaType, type MediaItem, type MediaType } from "../../shared/types.ts";
import {
  deleteRow,
  getRow,
  insertRow,
  libraryCounts,
  listRows,
  listSampleRows,
  markLibraryEdited,
  rowToItem,
  updateRow,
  countRows,
  getMeta,
  setMeta,
  type MediaRow,
  type NewMedia,
  type ShelfDb,
} from "./db.ts";
import { HttpError, clip } from "./http.ts";
import {
  cropCover,
  readUpload,
  removeUpload,
  renderTypographic,
  storeOriginal,
  writeUpload,
  type CoverCopy,
} from "./images.ts";
import { downloadPublic } from "./remote.ts";

export type Ctx = {
  db: ShelfDb;
  uploads: string;
  musicDir: string | null;
  moviesDir: string | null;
};

export type UploadFile = {
  buffer: Buffer;
};

export type CoverSource = {
  file?: UploadFile | null;
  ref?: string;
  url?: string;
  clear?: boolean;
};

export type Fields = {
  type: MediaType;
  format: string;
  title: string;
  creator: string;
  year: number | null;
  tags: string[];
  edition: string;
  notes: string;
  link: string;
  discColor: string | null;
  customModelId?: string | null;
};

const SAMPLES: (CoverCopy & { tags: string[]; notes: string; edition: string; discColor: string | null })[] = [
  {
    type: "vinyl",
    format: '12" LP',
    title: "Night Orchard",
    creator: "The Marlowe Quartet",
    year: 1976,
    tags: ["Jazz"],
    edition: "Gatefold, first pressing",
    notes: "Sample item. Edit or delete it anytime.",
    discColor: "#e4572e",
    sample: true,
    palette: 0,
  },
  {
    type: "cd",
    format: "CD",
    title: "Glass Telephone",
    creator: "Ada North",
    year: 2001,
    tags: ["Electronic"],
    edition: "Original pressing",
    notes: "Sample item. Edit or delete it anytime.",
    discColor: null,
    sample: true,
    palette: 1,
  },
  {
    type: "cassette",
    format: "Cassette",
    title: "Motor Hotel",
    creator: "Kid Halogen",
    year: 1992,
    tags: ["Indie"],
    edition: "90 minutes, Dolby B",
    notes: "Sample item. Edit or delete it anytime.",
    discColor: null,
    sample: true,
    palette: 2,
  },
  {
    type: "movie",
    format: "Blu-ray",
    title: "Slow Lightning",
    creator: "Elena Voss",
    year: 1987,
    tags: ["Drama"],
    edition: "Director's cut",
    notes: "Sample item. Edit or delete it anytime.",
    discColor: null,
    sample: true,
    palette: 3,
  },
];

function parseYear(value: unknown): number | null {
  const raw = clip(value, 8);
  if (!raw) return null;
  if (!/^\d{4}$/.test(raw)) throw new HttpError(400, "Year must be a four digit year.");
  const year = Number(raw);
  if (year < 1850 || year > 2100) throw new HttpError(400, "Year must be between 1850 and 2100.");
  return year;
}

function parseLink(value: unknown): string {
  const raw = clip(value, 500);
  if (!raw) return "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, "Link must be a full http or https URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new HttpError(400, "Link must be a full http or https URL.");
  }
  return url.href;
}

function parseTags(value: unknown): string[] {
  let parts: string[] = [];
  if (Array.isArray(value)) {
    parts = value.map((part) => String(part));
  } else {
    const raw = clip(value, 600);
    if (!raw) return [];
    if (raw.startsWith("[")) {
      try {
        const parsed = JSON.parse(raw) as unknown;
        parts = Array.isArray(parsed) ? parsed.map((part) => String(part)) : raw.split(",");
      } catch {
        parts = raw.split(",");
      }
    } else {
      parts = raw.split(",");
    }
  }
  const tags: string[] = [];
  for (const part of parts) {
    const tag = part.replace(/\s+/g, " ").trim().slice(0, 40);
    if (!tag) continue;
    if (tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) continue;
    tags.push(tag);
    if (tags.length >= 16) break;
  }
  return tags;
}

function parseColor(value: unknown): string | null {
  const raw = clip(value, 7);
  if (!raw) return null;
  if (!/^#[0-9a-fA-F]{6}$/.test(raw)) return null;
  return raw.toLowerCase();
}

export function parseFields(body: Record<string, unknown>): Fields {
  const typeRaw = clip(body.type, 32);
  if (!isMediaType(typeRaw)) throw new HttpError(400, "Choose a media type.");
  const title = clip(body.title, 180);
  if (!title) throw new HttpError(400, "Title is required.");
  const preset = FORMAT_PRESETS[typeRaw][0] ?? "";
  return {
    type: typeRaw,
    format: clip(body.format, 80) || preset,
    title,
    creator: clip(body.creator, 180),
    year: parseYear(body.year),
    tags: parseTags(body.tags),
    edition: clip(body.edition, 200),
    notes: clip(body.notes, 4000),
    link: parseLink(body.link),
    discColor: typeRaw === "vinyl" ? parseColor(body.discColor) || "#161616" : null,
    customModelId: Object.prototype.hasOwnProperty.call(body, "customModelId")
      ? clip(body.customModelId, 80) || null
      : undefined,
  };
}

export function listItems(ctx: Ctx, query: { q?: string; type?: string }): MediaItem[] {
  const q = (query.q || "").trim().toLowerCase();
  const type = query.type && isMediaType(query.type) ? query.type : "";
  const counts = libraryCounts(ctx.db);
  return listRows(ctx.db)
    .map((row) => rowToItem(row, counts.get(row.id) ?? 0))
    .filter((item) => (type ? item.type === type : true))
    .filter((item) => {
      if (!q) return true;
      const haystack = [item.title, item.creator, item.edition, item.format, item.notes, item.tags.join(" "), item.year ? String(item.year) : ""]
        .join("\n")
        .toLowerCase();
      return haystack.includes(q);
    });
}

export function getItem(ctx: Ctx, id: string): MediaItem {
  const row = getRow(ctx.db, id);
  if (!row) throw new HttpError(404, "That item is not on the shelf.");
  return rowToItem(row, libraryCounts(ctx.db).get(row.id) ?? 0);
}

function copyFrom(fields: Fields, sample: boolean, palette?: number): CoverCopy {
  return {
    type: fields.type,
    title: fields.title,
    creator: fields.creator,
    year: fields.year,
    format: fields.format,
    sample,
    palette,
  };
}

async function bytesFromSource(ctx: Ctx, source: CoverSource): Promise<Buffer | null> {
  if (source.file) return source.file.buffer;
  if (source.url) {
    const downloaded = await downloadPublic(source.url);
    return downloaded.buffer;
  }
  if (source.ref) return readUpload(ctx.uploads, source.ref);
  return null;
}

async function produceCover(
  ctx: Ctx,
  source: CoverSource,
  copy: CoverCopy,
  generate: boolean,
): Promise<{ name: string | null; generated: boolean; created: string[] }> {
  const created: string[] = [];
  const raw = await bytesFromSource(ctx, source);
  if (raw) {
    const cropped = await cropCover(raw, copy.type);
    const name = writeUpload(ctx.uploads, "cov", cropped);
    created.push(name);
    if (source.ref?.startsWith("imp-")) removeUpload(ctx.uploads, source.ref);
    return { name, generated: false, created };
  }
  if (source.clear || generate) {
    const image = await renderTypographic({ ...copy, sample: source.clear ? false : copy.sample });
    const name = writeUpload(ctx.uploads, "cov", image);
    created.push(name);
    return { name, generated: true, created };
  }
  return { name: null, generated: false, created };
}

function toRow(id: string, fields: Fields, extra: {
  cover_front: string | null;
  cover_back: string | null;
  front_generated: number;
  custom_model_id: string | null;
  sample: number;
  created_at: string;
  updated_at: string;
}): NewMedia {
  return {
    id,
    type: fields.type,
    format: fields.format,
    title: fields.title,
    creator: fields.creator,
    year: fields.year,
    tags: JSON.stringify(fields.tags),
    edition: fields.edition,
    notes: fields.notes,
    link: fields.link,
    cover_front: extra.cover_front,
    cover_back: extra.cover_back,
    front_generated: extra.front_generated,
    disc_color: fields.discColor,
    custom_model_id: extra.custom_model_id,
    sample: extra.sample,
    created_at: extra.created_at,
    updated_at: extra.updated_at,
  };
}

export async function createItem(ctx: Ctx, fields: Fields, covers: { front: CoverSource; back: CoverSource }): Promise<MediaItem> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const copy = copyFrom(fields, false);
  const made: string[] = [];
  try {
    const front = await produceCover(ctx, covers.front, copy, true);
    made.push(...front.created);
    const back = await produceCover(ctx, covers.back, copy, false);
    made.push(...back.created);
    insertRow(
      ctx.db,
      toRow(id, fields, {
        cover_front: front.name,
        cover_back: back.name,
        front_generated: front.generated ? 1 : 0,
        custom_model_id: fields.customModelId ?? null,
        sample: 0,
        created_at: now,
        updated_at: now,
      }),
    );
  } catch (error) {
    for (const name of made) removeUpload(ctx.uploads, name);
    throw error;
  }
  return getItem(ctx, id);
}

function textChanged(row: MediaRow, fields: Fields): boolean {
  const tags = JSON.stringify(fields.tags);
  return (
    row.type !== fields.type ||
    row.format !== fields.format ||
    row.title !== fields.title ||
    row.creator !== fields.creator ||
    row.year !== fields.year ||
    row.tags !== tags
  );
}

async function resolveKeptCover(
  ctx: Ctx,
  row: MediaRow,
  fields: Fields,
  source: CoverSource,
  slot: "front" | "back",
): Promise<{ name: string | null; generated: number; created: string[]; retire: string[] }> {
  const previous = slot === "front" ? row.cover_front : row.cover_back;
  const wasGenerated = slot === "front" && row.front_generated === 1;
  const copy = copyFrom(fields, false);
  const hasNew = Boolean(source.file || source.url || source.ref || source.clear);
  const retire = (name: string | null) => (previous && name !== previous ? [previous] : []);
  if (hasNew) {
    const made = await produceCover(ctx, source, copy, slot === "front");
    return { name: made.name, generated: made.generated ? 1 : 0, created: made.created, retire: retire(made.name) };
  }
  if (slot === "front" && wasGenerated && textChanged(row, fields)) {
    const image = await renderTypographic(copy);
    const name = writeUpload(ctx.uploads, "cov", image);
    return { name, generated: 1, created: [name], retire: retire(name) };
  }
  if (previous && row.type !== fields.type) {
    const cropped = await cropCover(readUpload(ctx.uploads, previous), fields.type);
    const name = writeUpload(ctx.uploads, "cov", cropped);
    return { name, generated: wasGenerated ? 1 : 0, created: [name], retire: retire(name) };
  }
  return { name: previous, generated: wasGenerated ? 1 : 0, created: [], retire: [] };
}

export async function updateItem(
  ctx: Ctx,
  id: string,
  fields: Fields,
  covers: { front: CoverSource; back: CoverSource },
): Promise<MediaItem> {
  const row = getRow(ctx.db, id);
  if (!row) throw new HttpError(404, "That item is not on the shelf.");
  const created: string[] = [];
  try {
    const front = await resolveKeptCover(ctx, row, fields, covers.front, "front");
    created.push(...front.created);
    const back = await resolveKeptCover(ctx, row, fields, covers.back, "back");
    created.push(...back.created);
    updateRow(
      ctx.db,
      toRow(id, fields, {
        cover_front: front.name,
        cover_back: back.name,
        front_generated: front.generated,
        custom_model_id: fields.customModelId === undefined ? row.custom_model_id : fields.customModelId,
        sample: 0,
        created_at: row.created_at,
        updated_at: new Date().toISOString(),
      }),
    );
    for (const name of [...front.retire, ...back.retire]) removeUpload(ctx.uploads, name);
    markLibraryEdited(ctx.db, id, front.name !== row.cover_front);
  } catch (error) {
    for (const name of created) removeUpload(ctx.uploads, name);
    throw error;
  }
  return getItem(ctx, id);
}

export async function replaceCover(ctx: Ctx, id: string, slot: "front" | "back", source: CoverSource): Promise<MediaItem> {
  const row = getRow(ctx.db, id);
  if (!row) throw new HttpError(404, "That item is not on the shelf.");
  if (!isMediaType(row.type)) throw new HttpError(500, "Stored media type is invalid.");
  if (!source.file && !source.url && !source.ref) throw new HttpError(400, "Choose an image to use as the cover.");
  const fields = fieldsFromRow(row);
  return updateItem(ctx, id, fields, {
    front: slot === "front" ? source : {},
    back: slot === "back" ? source : {},
  });
}

function fieldsFromRow(row: MediaRow): Fields {
  const item = rowToItem(row);
  return {
    type: item.type,
    format: item.format,
    title: item.title,
    creator: item.creator,
    year: item.year,
    tags: item.tags,
    edition: item.edition,
    notes: item.notes,
    link: item.link,
    discColor: item.discColor,
    customModelId: item.customModelId,
  };
}

export function deleteItem(ctx: Ctx, id: string) {
  const row = getRow(ctx.db, id);
  if (!row) throw new HttpError(404, "That item is not on the shelf.");
  deleteRow(ctx.db, id);
  removeUpload(ctx.uploads, row.cover_front);
  removeUpload(ctx.uploads, row.cover_back);
}

export function deleteSamples(ctx: Ctx): number {
  const rows = listSampleRows(ctx.db);
  const tx = ctx.db.transaction(() => {
    for (const row of rows) deleteRow(ctx.db, row.id);
  });
  tx();
  for (const row of rows) {
    removeUpload(ctx.uploads, row.cover_front);
    removeUpload(ctx.uploads, row.cover_back);
  }
  return rows.length;
}

async function insertSamples(ctx: Ctx): Promise<MediaItem[]> {
  const base = Date.now();
  const files: string[] = [];
  const rows: NewMedia[] = [];
  try {
    for (let index = 0; index < SAMPLES.length; index += 1) {
      const sample = SAMPLES[index]!;
      const image = await renderTypographic(sample);
      const name = writeUpload(ctx.uploads, "cov", image);
      files.push(name);
      const stamp = new Date(base + index * 1000).toISOString();
      rows.push({
        id: randomUUID(),
        type: sample.type,
        format: sample.format,
        title: sample.title,
        creator: sample.creator,
        year: sample.year,
        tags: JSON.stringify(sample.tags),
        edition: sample.edition,
        notes: sample.notes,
        link: "",
        cover_front: name,
        cover_back: null,
        front_generated: 1,
        disc_color: sample.discColor,
        custom_model_id: null,
        sample: 1,
        created_at: stamp,
        updated_at: stamp,
      });
    }
    const tx = ctx.db.transaction(() => {
      for (const row of rows) insertRow(ctx.db, row);
    });
    tx();
  } catch (error) {
    for (const file of files) removeUpload(ctx.uploads, file);
    throw error;
  }
  return rows.map((row) => rowToItem(row as unknown as MediaRow));
}

async function insertGear(ctx: Ctx, base: number, list: typeof GEAR_SEED = GEAR_SEED): Promise<MediaItem[]> {
  const files: string[] = [];
  const rows: NewMedia[] = [];
  try {
    for (let index = 0; index < list.length; index += 1) {
      const gear = list[index]!;
      const image = await renderTypographic({
        type: "gear",
        title: gear.title,
        creator: gear.creator,
        year: gear.year,
        format: gear.format,
        sample: false,
        palette: index,
      });
      const name = writeUpload(ctx.uploads, "cov", image);
      files.push(name);
      const stamp = new Date(base + index * 1000).toISOString();
      rows.push({
        id: randomUUID(),
        type: "gear",
        format: gear.format,
        title: gear.title,
        creator: gear.creator,
        year: gear.year,
        tags: JSON.stringify(gear.tags),
        edition: gear.edition,
        notes: gear.notes,
        link: "",
        cover_front: name,
        cover_back: null,
        front_generated: 1,
        disc_color: null,
        custom_model_id: gear.customModelId,
        sample: 0,
        created_at: stamp,
        updated_at: stamp,
      });
    }
    const tx = ctx.db.transaction(() => {
      for (const row of rows) insertRow(ctx.db, row);
    });
    tx();
  } catch (error) {
    for (const file of files) removeUpload(ctx.uploads, file);
    throw error;
  }
  return rows.map((row) => rowToItem(row as unknown as MediaRow));
}

export async function ensureGearCatalog(ctx: Ctx): Promise<number> {
  const rows = ctx.db.prepare("SELECT custom_model_id FROM media WHERE custom_model_id IS NOT NULL").all() as {
    custom_model_id: string | null;
  }[];
  const have = new Set(rows.map((row) => row.custom_model_id).filter((id): id is string => Boolean(id)));
  const missing = GEAR_SEED.filter((gear) => !have.has(gear.customModelId));
  const booth = GEAR_SEED.find((gear) => gear.customModelId === BOOTH_ID);
  if (booth) {
    ctx.db
      .prepare("UPDATE media SET notes = ? WHERE custom_model_id = ? AND notes LIKE 'Isaac''s booth:%'")
      .run(booth.notes, BOOTH_ID);
  }
  if (missing.length === 0) return 0;
  await insertGear(ctx, Date.now(), missing);
  return missing.length;
}

export async function seedIfEmpty(ctx: Ctx): Promise<number> {
  if (countRows(ctx.db) > 0 || getMeta(ctx.db, "seeded") === "1") return 0;
  const base = Date.now();
  const samples = await insertSamples(ctx);
  const gear = await insertGear(ctx, base + (samples.length + 1) * 1000);
  setMeta(ctx.db, "seeded", "1");
  return samples.length + gear.length;
}

export async function restoreSamples(ctx: Ctx): Promise<MediaItem[]> {
  if (listSampleRows(ctx.db).length > 0) {
    return listSampleRows(ctx.db).map(rowToItem);
  }
  return insertSamples(ctx);
}

export async function importCover(ctx: Ctx, buffer: Buffer): Promise<{ ref: string; url: string }> {
  const stored = await storeOriginal(buffer);
  const ref = writeUpload(ctx.uploads, "imp", stored);
  return { ref, url: `/media/files/${ref}` };
}
