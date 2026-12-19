import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import * as musicMetadata from "music-metadata";

type ParsedAudio = {
  common: {
    title?: string;
    artist?: string;
    albumartist?: string;
    album?: string;
    year?: number;
    track?: { no?: number | null };
    disk?: { no?: number | null };
    picture?: Array<{ data: Uint8Array }>;
  };
  format: { duration?: number };
};

const parseFile = (musicMetadata as unknown as { parseFile: (filePath: string, options?: { duration?: boolean }) => Promise<ParsedAudio> }).parseFile;
import type { LibraryScanResult } from "../../shared/types.ts";
import {
  getRow,
  type LibraryFileRow,
  type MediaRow,
  type ShelfDb,
} from "./db.ts";
import { HttpError } from "./http.ts";
import { cropCover, removeUpload, renderTypographic, writeUpload } from "./images.ts";
import type { Ctx } from "./service.ts";

const AUDIO_EXT = new Set([".mp3", ".flac", ".m4a", ".wav", ".ogg", ".aac", ".opus"]);
const VIDEO_EXT = new Set([".mp4", ".m4v", ".webm", ".mov", ".mkv"]);
const COVER_STEMS = ["cover", "folder", "front", "album", "poster"];
const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const AUDIO_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".flac": "audio/flac",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".aac": "audio/aac",
  ".opus": "audio/ogg",
};

const VIDEO_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
};

type Side = {
  configured: boolean;
  added: number;
  updated: number;
  removed: number;
  /** True when the folder is missing, unreadable, or looks unmounted, so the shelf was left as it was. */
  skipped?: boolean;
  warning?: string;
};

const MAX_PICTURE_BYTES = 25 * 1024 * 1024;
const MAX_WALK_DEPTH = 32;

export function parseMovieName(filename: string): { title: string; year: number | null } {
  const ext = path.extname(filename);
  let base = path.basename(filename, ext);
  let year: number | null = null;
  const wrapped = /^(.*?)[\s._-]*[([]((?:19|20)\d{2})[)\]]\s*$/.exec(base);
  if (wrapped?.[1]) {
    base = wrapped[1];
    year = Number(wrapped[2]);
  } else {
    const tail = /^(.*?)[\s._-]+((?:19|20)\d{2})(?:[\s._-]+.*)?$/.exec(base);
    if (tail?.[1] && tail[2]) {
      base = tail[1];
      year = Number(tail[2]);
    }
  }
  base = base.replace(/[._]+/g, " ");
  base = base.replace(/\b(1080p|720p|2160p|480p|4k|bluray|blu-ray|webrip|web-dl|webdl|hdr|x264|x265|h264|h265)\b/gi, " ");
  base = base.replace(/\s+/g, " ").trim().replace(/^[\s-]+|[\s-]+$/g, "");
  const title = base || path.basename(filename, ext);
  return { title, year: year && year >= 1850 && year <= 2100 ? year : null };
}

export function isInsideRoot(root: string, file: string): boolean {
  let rootReal: string;
  let fileReal: string;
  try {
    rootReal = fs.realpathSync(root);
    fileReal = fs.realpathSync(file);
  } catch {
    return false;
  }
  const rel = path.relative(rootReal, fileReal);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

function norm(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

function clipText(value: string, max: number): string {
  return value.replace(/\u0000/g, "").trim().slice(0, max);
}

type RootState =
  | { status: "unset" }
  | { status: "ok"; root: string }
  | { status: "missing"; path: string }
  | { status: "unreadable"; path: string };

/**
 * Look at a configured library folder without throwing. A folder that is not
 * configured, does not exist, is not a folder, or cannot be listed is reported
 * so the caller can leave the shelf alone instead of treating it as empty.
 */
export function inspectRoot(input: string | null | undefined): RootState {
  const raw = (input || "").trim();
  if (!raw) return { status: "unset" };
  const abs = path.resolve(raw);
  let stat: fs.Stats;
  try {
    stat = fs.statSync(abs);
  } catch {
    return { status: "missing", path: abs };
  }
  if (!stat.isDirectory()) return { status: "missing", path: abs };
  try {
    fs.accessSync(abs, fs.constants.R_OK | fs.constants.X_OK);
    fs.readdirSync(abs);
    return { status: "ok", root: fs.realpathSync(abs) };
  } catch {
    return { status: "unreadable", path: abs };
  }
}

function resolveDir(input: string | null | undefined): string | null {
  const state = inspectRoot(input);
  return state.status === "ok" ? state.root : null;
}

type WalkResult = { files: string[]; unreadableDirs: number };

async function walk(
  dir: string,
  rootReal: string,
  allow: Set<string>,
  result: WalkResult,
  seen: Set<string>,
  depth = 0,
) {
  if (depth > MAX_WALK_DEPTH) return;
  let dirReal: string;
  try {
    dirReal = await fs.promises.realpath(dir);
  } catch {
    result.unreadableDirs += 1;
    return;
  }
  // Folder symlinks can point back at a parent. Visit each real folder once.
  if (seen.has(dirReal)) return;
  seen.add(dirReal);
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dirReal, { withFileTypes: true });
  } catch {
    result.unreadableDirs += 1;
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dirReal, entry.name);
    let real: string;
    try {
      real = await fs.promises.realpath(full);
    } catch {
      // Broken symlink or a name the filesystem cannot resolve.
      continue;
    }
    const rel = path.relative(rootReal, real);
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) continue;
    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(real);
    } catch {
      continue;
    }
    if (stat.isDirectory()) {
      await walk(real, rootReal, allow, result, seen, depth + 1);
    } else if (stat.isFile() && allow.has(path.extname(entry.name).toLowerCase()) && !result.files.includes(real)) {
      result.files.push(real);
    }
  }
}

async function listLibraryFiles(root: string, allow: Set<string>): Promise<WalkResult> {
  const result: WalkResult = { files: [], unreadableDirs: 0 };
  await walk(root, root, allow, result, new Set());
  return result;
}

function titleFromFile(file: string): string {
  const base = path.basename(file, path.extname(file)).replace(/[._]+/g, " ");
  return clipText(base.replace(/^\d{1,3}[\s.-]+/, "").trim() || base, 180) || "Untitled";
}

function majority(values: string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = "";
  let score = 0;
  for (const [key, count] of counts) {
    if (count > score) {
      best = key;
      score = count;
    }
  }
  return best;
}

async function folderArt(dir: string, basename?: string): Promise<Buffer | null> {
  let names: string[] = [];
  try {
    names = await fs.promises.readdir(dir);
  } catch {
    return null;
  }
  const lower = new Map(names.map((name) => [name.toLowerCase(), name]));
  const stems = basename ? [basename, ...COVER_STEMS] : COVER_STEMS;
  for (const stem of stems) {
    for (const ext of IMAGE_EXT) {
      const found = lower.get(`${stem.toLowerCase()}${ext}`);
      if (!found) continue;
      try {
        return await fs.promises.readFile(path.join(dir, found));
      } catch {
        /* try the next candidate */
      }
    }
  }
  return null;
}

type AudioHit = {
  path: string;
  dir: string;
  title: string;
  artist: string;
  albumArtist: string;
  album: string;
  trackNumber: number | null;
  discNumber: number | null;
  duration: number | null;
  year: number | null;
  picture: Buffer | null;
};

function wholeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

async function readAudio(file: string): Promise<AudioHit> {
  const dir = path.dirname(file);
  const fallback: AudioHit = {
    path: file,
    dir,
    title: titleFromFile(file),
    artist: "",
    albumArtist: "",
    album: "",
    trackNumber: null,
    discNumber: null,
    duration: null,
    year: null,
    picture: null,
  };
  try {
    const meta = await parseFile(file, { duration: true });
    const common = meta?.common ?? {};
    const year = typeof common.year === "number" && common.year >= 1850 && common.year <= 2100 ? common.year : null;
    const picture = common.picture?.[0]?.data;
    const usablePicture = picture && picture.byteLength > 0 && picture.byteLength <= MAX_PICTURE_BYTES;
    const text = (value: unknown) => (typeof value === "string" ? value : "");
    return {
      path: file,
      dir,
      title: clipText(text(common.title), 180) || fallback.title,
      artist: clipText(text(common.artist), 180),
      albumArtist: clipText(text(common.albumartist), 180),
      album: clipText(text(common.album), 180),
      trackNumber: wholeNumber(common.track?.no),
      discNumber: wholeNumber(common.disk?.no),
      duration:
        typeof meta?.format?.duration === "number" && Number.isFinite(meta.format.duration)
          ? Math.round(meta.format.duration * 10) / 10
          : null,
      year,
      picture: usablePicture ? Buffer.from(picture) : null,
    };
  } catch {
    return fallback;
  }
}

type PlanFile = {
  path: string;
  title: string;
  artist: string;
  album: string;
  trackNumber: number | null;
  discNumber: number | null;
  duration: number | null;
  year: number | null;
};

type Plan = {
  key: string;
  kind: "album" | "movie";
  type: "vinyl" | "movie";
  title: string;
  creator: string;
  year: number | null;
  format: string;
  notes: string;
  art: Buffer | null;
  files: PlanFile[];
};

type PlanResult = { plans: Plan[]; files: number; unreadableDirs: number };

async function planAlbums(root: string): Promise<PlanResult> {
  const listing = await listLibraryFiles(root, AUDIO_EXT);
  const files = listing.files;
  // Read tags a few files at a time so a large library does not open every file at once.
  const hits: AudioHit[] = [];
  const queue = [...files];
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
    for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
      hits.push(await readAudio(file));
    }
  });
  await Promise.all(workers);
  const groups = new Map<string, AudioHit[]>();
  for (const hit of hits) {
    const album = hit.album.trim();
    const artist = (hit.albumArtist || hit.artist).trim();
    const key = album
      ? `album::${norm(artist)}::${norm(album)}`
      : `dir::${norm(path.relative(root, hit.dir) || path.basename(hit.dir))}`;
    const list = groups.get(key) ?? [];
    list.push(hit);
    groups.set(key, list);
  }
  const plans: Plan[] = [];
  for (const [key, tracks] of groups) {
    tracks.sort((a, b) => {
      const disc = (a.discNumber ?? 1) - (b.discNumber ?? 1);
      if (disc) return disc;
      const track = (a.trackNumber ?? 9999) - (b.trackNumber ?? 9999);
      if (track) return track;
      return a.path.localeCompare(b.path);
    });
    const album = majority(tracks.map((track) => track.album)) || path.basename(tracks[0]?.dir || root);
    const creator = majority(tracks.map((track) => track.albumArtist || track.artist));
    const year = tracks.find((track) => track.year)?.year ?? null;
    let art: Buffer | null = tracks.find((track) => track.picture)?.picture ?? null;
    if (!art && tracks[0]) art = await folderArt(tracks[0].dir);
    plans.push({
      key,
      kind: "album",
      type: "vinyl",
      title: clipText(album, 180) || clipText(path.basename(tracks[0]?.dir || root), 180) || "Untitled Album",
      creator: clipText(creator, 180),
      year,
      format: '12" LP',
      notes: `Scanned from the NAS music library. ${tracks.length} track${tracks.length === 1 ? "" : "s"}.`,
      art,
      files: tracks.map((track) => ({
        path: track.path,
        title: track.title,
        artist: track.artist || creator,
        album,
        trackNumber: track.trackNumber,
        discNumber: track.discNumber,
        duration: track.duration,
        year: track.year,
      })),
    });
  }
  return { plans, files: files.length, unreadableDirs: listing.unreadableDirs };
}

async function planMovies(root: string): Promise<PlanResult> {
  const listing = await listLibraryFiles(root, VIDEO_EXT);
  const files = listing.files;
  const used = new Set<string>();
  const plans: Plan[] = [];
  for (const file of files.sort()) {
    const parsed = parseMovieName(file);
    let key = `movie::${norm(parsed.title)}::${parsed.year ?? "na"}`;
    if (used.has(key)) key = `movie::${norm(path.relative(root, file))}`;
    used.add(key);
    const stem = path.basename(file, path.extname(file));
    const art = await folderArt(path.dirname(file), stem);
    const ext = path.extname(file).slice(1).toUpperCase();
    plans.push({
      key,
      kind: "movie",
      type: "movie",
      title: clipText(parsed.title, 180) || "Untitled",
      creator: "",
      year: parsed.year,
      format: ext || "Video",
      notes: "Scanned from the NAS movie library.",
      art,
      files: [
        {
          path: file,
          title: clipText(parsed.title, 180) || "Untitled",
          artist: "",
          album: "",
          trackNumber: null,
          discNumber: null,
          duration: null,
          year: parsed.year,
        },
      ],
    });
  }
  return { plans, files: files.length, unreadableDirs: listing.unreadableDirs };
}

async function coverFor(ctx: Ctx, plan: Plan): Promise<{ name: string; generated: boolean } | null> {
  try {
    if (plan.art) {
      const webp = await cropCover(plan.art, plan.type);
      return { name: writeUpload(ctx.uploads, "cov", webp), generated: false };
    }
    const webp = await renderTypographic({
      type: plan.type,
      title: plan.title,
      creator: plan.creator,
      year: plan.year,
      format: plan.format,
      sample: false,
    });
    return { name: writeUpload(ctx.uploads, "cov", webp), generated: true };
  } catch {
    return null;
  }
}

function replaceFiles(db: ShelfDb, mediaId: string, kind: string, files: PlanFile[]) {
  const keep = new Set(files.map((file) => file.path));
  const current = db.prepare("SELECT path FROM library_files WHERE media_id = ?").all(mediaId) as { path: string }[];
  const drop = db.prepare("DELETE FROM library_files WHERE media_id = ? AND path = ?");
  for (const row of current) {
    if (!keep.has(row.path)) drop.run(mediaId, row.path);
  }
  const upsert = db.prepare(
    `INSERT INTO library_files (
      id, media_id, kind, path, title, artist, album, track_number, disc_number, duration, year
    ) VALUES (
      @id, @media_id, @kind, @path, @title, @artist, @album, @track_number, @disc_number, @duration, @year
    )
    ON CONFLICT(path) DO UPDATE SET
      media_id = excluded.media_id,
      kind = excluded.kind,
      title = excluded.title,
      artist = excluded.artist,
      album = excluded.album,
      track_number = excluded.track_number,
      disc_number = excluded.disc_number,
      duration = excluded.duration,
      year = excluded.year`,
  );
  for (const file of files) {
    upsert.run({
      id: randomUUID(),
      media_id: mediaId,
      kind,
      path: file.path,
      title: file.title,
      artist: file.artist,
      album: file.album,
      track_number: file.trackNumber,
      disc_number: file.discNumber,
      duration: file.duration,
      year: file.year,
    });
  }
}

async function applyPlans(
  ctx: Ctx,
  plans: Plan[],
  kind: "album" | "movie",
  options: { keepMissing?: boolean } = {},
): Promise<Side> {
  const side: Side = { configured: true, added: 0, updated: 0, removed: 0 };
  const seen = new Set<string>();
  const find = ctx.db.prepare("SELECT * FROM media WHERE library_key = ?");
  for (const plan of plans) {
    seen.add(plan.key);
    const existing = find.get(plan.key) as MediaRow | undefined;
    if (!existing) {
      const cover = await coverFor(ctx, plan);
      const now = new Date().toISOString();
      const id = randomUUID();
      ctx.db
        .prepare(
          `INSERT INTO media (
            id, type, format, title, creator, year, tags, edition, notes, link,
            cover_front, cover_back, front_generated, disc_color, custom_model_id, sample,
            library_key, library_edited, library_cover, library_kind, created_at, updated_at
          ) VALUES (
            @id, @type, @format, @title, @creator, @year, @tags, @edition, @notes, '',
            @cover_front, NULL, @front_generated, @disc_color, NULL, 0,
            @library_key, 0, @library_cover, @library_kind, @created_at, @updated_at
          )`,
        )
        .run({
          id,
          type: plan.type,
          format: plan.format,
          title: plan.title,
          creator: plan.creator,
          year: plan.year,
          tags: JSON.stringify(kind === "album" ? ["NAS"] : ["NAS Movies"]),
          edition: kind === "album" ? "NAS Library" : "NAS Movies",
          notes: plan.notes,
          cover_front: cover?.name ?? null,
          front_generated: cover ? (cover.generated ? 1 : 0) : 0,
          disc_color: plan.type === "vinyl" ? "#161616" : null,
          library_key: plan.key,
          library_cover: cover && !cover.generated ? 1 : 0,
          library_kind: kind,
          created_at: now,
          updated_at: now,
        });
      replaceFiles(ctx.db, id, kind === "album" ? "track" : "movie", plan.files);
      side.added += 1;
      continue;
    }
    const edited = existing.library_edited === 1;
    if (!edited) {
      let coverName = existing.cover_front;
      let generated = existing.front_generated;
      let libraryCover = existing.library_cover ?? 0;
      const canReplaceCover = libraryCover === 1 || existing.front_generated === 1 || !existing.cover_front;
      if (canReplaceCover && (plan.art || existing.front_generated === 1 || !existing.cover_front)) {
        const cover = await coverFor(ctx, plan);
        if (cover && cover.name !== existing.cover_front) {
          if (existing.cover_front) removeUpload(ctx.uploads, existing.cover_front);
          coverName = cover.name;
          generated = cover.generated ? 1 : 0;
          libraryCover = cover.generated ? 0 : 1;
        }
      }
      ctx.db
        .prepare(
          `UPDATE media SET
            title = ?, creator = ?, year = ?, format = ?, notes = ?, tags = ?, edition = ?,
            cover_front = ?, front_generated = ?, library_cover = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(
          plan.title,
          plan.creator,
          plan.year,
          plan.format,
          plan.notes,
          existing.tags,
          existing.edition,
          coverName,
          generated,
          libraryCover,
          new Date().toISOString(),
          existing.id,
        );
    }
    replaceFiles(ctx.db, existing.id, kind === "album" ? "track" : "movie", plan.files);
    side.updated += 1;
  }
  const stale = ctx.db
    .prepare("SELECT id, library_key, library_edited, cover_front, cover_back FROM media WHERE library_kind = ? AND library_key IS NOT NULL")
    .all(kind) as MediaRow[];
  for (const row of options.keepMissing ? [] : stale) {
    if (!row.library_key || seen.has(row.library_key)) continue;
    ctx.db.prepare("DELETE FROM library_files WHERE media_id = ?").run(row.id);
    if (row.library_edited === 1) continue;
    ctx.db.prepare("DELETE FROM media WHERE id = ?").run(row.id);
    removeUpload(ctx.uploads, row.cover_front);
    removeUpload(ctx.uploads, row.cover_back);
    side.removed += 1;
  }
  return side;
}

type ScanSide = {
  state: RootState;
  label: "music" | "movies";
  kind: "album" | "movie";
};

function existingCount(db: ShelfDb, kind: "album" | "movie"): number {
  const row = db.prepare("SELECT COUNT(*) AS n FROM media WHERE library_kind = ?").get(kind) as { n: number };
  return row.n;
}

function keptSide(warning: string): Side {
  return { configured: true, added: 0, updated: 0, removed: 0, skipped: true, warning };
}

async function scanSide(ctx: Ctx, side: ScanSide): Promise<{ side: Side; found: number }> {
  const noun = side.kind === "album" ? "albums" : "movies";
  const folder = side.label === "music" ? "MUSIC_DIR" : "MOVIES_DIR";
  if (side.state.status === "unset") {
    return { side: { configured: false, added: 0, updated: 0, removed: 0 }, found: 0 };
  }
  if (side.state.status === "missing" || side.state.status === "unreadable") {
    const why = side.state.status === "missing" ? "was not found" : "could not be read";
    const warning = "The " + side.label + " folder " + side.state.path + " " + why + ". The " + noun +
      " already on the shelf were kept. Check that the NAS share is mounted at " + folder + ".";
    console.warn(warning);
    return { side: keptSide(warning), found: existingCount(ctx.db, side.kind) };
  }
  const root = side.state.root;
  const planned = side.kind === "album" ? await planAlbums(root) : await planMovies(root);
  const existing = existingCount(ctx.db, side.kind);
  // Docker creates an empty folder when a bind mount source is missing, so an
  // empty scan of a library that had items before usually means the share is
  // not mounted. Keep the shelf instead of deleting every scanned item.
  if (planned.files === 0 && planned.unreadableDirs === 0 && existing > 0) {
    const media = side.label === "music" ? "audio" : "video";
    const warning = "The " + side.label + " folder " + root + " has no " + media + " files, so the " + existing +
      (noun === "albums" && existing === 1 ? " album" : noun === "movies" && existing === 1 ? " movie" : " " + noun) + " already on the shelf " + (existing === 1 ? "was" : "were") + " kept. If the library really is empty now, remove those items by hand.";
    console.warn(warning);
    return { side: keptSide(warning), found: existing };
  }
  // A folder that could not be listed may still hold files, so do not delete
  // anything that is missing from this scan.
  const partial = planned.unreadableDirs > 0;
  const applied = await applyPlans(ctx, planned.plans, side.kind, { keepMissing: partial });
  if (partial) {
    const n = planned.unreadableDirs;
    applied.warning = n + " folder" + (n === 1 ? "" : "s") + " in the " + side.label + " library could not be read and " +
      (n === 1 ? "was" : "were") + " skipped.";
    console.warn(applied.warning);
  }
  return { side: applied, found: planned.plans.length };
}

let scanInFlight: Promise<LibraryScanResult> | null = null;

async function runRescan(ctx: Ctx): Promise<LibraryScanResult> {
  const musicState = inspectRoot(ctx.musicDir);
  const movieState = inspectRoot(ctx.moviesDir);
  if (musicState.status === "unset" && movieState.status === "unset") {
    throw new HttpError(400, "Set MUSIC_DIR or MOVIES_DIR to a folder before scanning.");
  }
  const bad = (state: RootState) => state.status === "missing" || state.status === "unreadable";
  const usable = (state: RootState) => state.status === "ok";
  if (!usable(musicState) && !usable(movieState) && (bad(musicState) || bad(movieState))) {
    throw new HttpError(400, "The NAS music and movie folders could not be found or read. Check that the shares are mounted.");
  }
  const music = await scanSide(ctx, { state: musicState, label: "music", kind: "album" });
  const movies = await scanSide(ctx, { state: movieState, label: "movies", kind: "movie" });
  const tracks = (ctx.db.prepare("SELECT COUNT(*) AS n FROM library_files WHERE kind = 'track'").get() as { n: number }).n;
  const movieCount = (ctx.db.prepare("SELECT COUNT(*) AS n FROM media WHERE library_kind = 'movie'").get() as { n: number }).n;
  return {
    ok: true,
    music: { ...music.side, albums: music.found, tracks },
    movies: { ...movies.side, movies: movieCount },
  };
}

/** Scan the NAS folders. Overlapping requests share one scan instead of racing. */
export function rescanLibrary(ctx: Ctx): Promise<LibraryScanResult> {
  if (scanInFlight) return scanInFlight;
  scanInFlight = runRescan(ctx).finally(() => {
    scanInFlight = null;
  });
  return scanInFlight;
}

export function listTracks(ctx: Ctx, mediaId: string) {
  const rows = ctx.db
    .prepare(
      "SELECT * FROM library_files WHERE media_id = ? AND kind = 'track' ORDER BY disc_number IS NULL, disc_number, track_number IS NULL, track_number, title",
    )
    .all(mediaId) as LibraryFileRow[];
  return rows.map((row) => ({
    id: row.id,
    mediaId: row.media_id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    trackNumber: row.track_number,
    discNumber: row.disc_number,
    duration: row.duration,
    streamUrl: `/api/music/stream/${row.id}`,
  }));
}

type RangeResult = { start: number; end: number } | "bad" | null;

/**
 * Parse a single HTTP byte range. Returns null when the header is absent or
 * should be ignored (unknown unit, multiple ranges, or invalid syntax), which
 * means the whole file is sent with 200. Returns "bad" only for a valid range
 * that cannot be satisfied, which means 416.
 */
export function parseRange(header: string | undefined, size: number): RangeResult {
  if (!header) return null;
  const trimmed = header.trim();
  const eq = trimmed.indexOf("=");
  if (eq === -1) return null;
  if (trimmed.slice(0, eq).trim().toLowerCase() !== "bytes") return null;
  const spec = trimmed.slice(eq + 1).trim();
  if (spec.includes(",")) return null;
  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match) return null;
  const startRaw = match[1] ?? "";
  const endRaw = match[2] ?? "";
  if (!startRaw && !endRaw) return null;
  let start: number;
  let end: number;
  if (!startRaw) {
    const suffix = Number(endRaw);
    if (suffix === 0) return "bad";
    if (size === 0) return "bad";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(startRaw);
    end = endRaw ? Number(endRaw) : size - 1;
    if (!startRaw || Number.isNaN(start)) return null;
    if (endRaw && start > end) return null;
    if (start >= size) return "bad";
    if (end >= size) end = size - 1;
  }
  if (start > end) return "bad";
  return { start, end };
}

function sendFile(req: Request, res: Response, file: string, contentType: string) {
  let size: number;
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) throw new Error("not a file");
    size = stat.size;
  } catch {
    throw new HttpError(404, "That file is no longer in the library.");
  }
  const range = parseRange(typeof req.headers.range === "string" ? req.headers.range : undefined, size);
  if (range === "bad") {
    res.status(416);
    res.setHeader("Content-Range", "bytes */" + size);
    res.setHeader("Accept-Ranges", "bytes");
    res.end();
    return;
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : size - 1;
  res.status(range ? 206 : 200);
  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Length", String(size === 0 ? 0 : end - start + 1));
  res.setHeader("Cache-Control", "private, max-age=0");
  if (range) res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
  if (req.method === "HEAD" || size === 0) {
    res.end();
    return;
  }
  const stream = fs.createReadStream(file, { start, end });
  const done = () => stream.destroy();
  res.on("close", done);
  stream.on("error", () => {
    if (!res.headersSent) res.status(500).end();
    else res.destroy();
  });
  stream.pipe(res);
}

export function streamTrack(req: Request, res: Response, ctx: Ctx, trackId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(trackId)) throw new HttpError(404, "That track is not in the library.");
  const row = ctx.db.prepare("SELECT * FROM library_files WHERE id = ? AND kind = 'track'").get(trackId) as
    | LibraryFileRow
    | undefined;
  const root = resolveDir(ctx.musicDir);
  if (!row || !root || !isInsideRoot(root, row.path)) throw new HttpError(404, "That track is not in the library.");
  const type = AUDIO_TYPES[path.extname(row.path).toLowerCase()] || "application/octet-stream";
  sendFile(req, res, fs.realpathSync(row.path), type);
}

export function streamMovie(req: Request, res: Response, ctx: Ctx, movieId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(movieId)) throw new HttpError(404, "That movie is not in the library.");
  const item = getRow(ctx.db, movieId);
  const row = ctx.db
    .prepare("SELECT * FROM library_files WHERE media_id = ? AND kind = 'movie' LIMIT 1")
    .get(movieId) as LibraryFileRow | undefined;
  const root = resolveDir(ctx.moviesDir);
  if (!item || item.library_kind !== "movie" || !row || !root || !isInsideRoot(root, row.path)) {
    throw new HttpError(404, "That movie is not in the library.");
  }
  const type = VIDEO_TYPES[path.extname(row.path).toLowerCase()] || "application/octet-stream";
  sendFile(req, res, fs.realpathSync(row.path), type);
}
