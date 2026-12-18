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
};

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

function resolveDir(input: string | null | undefined): string | null {
  const raw = (input || "").trim();
  if (!raw) return null;
  try {
    const abs = path.resolve(raw);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) return null;
    return fs.realpathSync(abs);
  } catch {
    return null;
  }
}

async function walk(dir: string, rootReal: string, allow: Set<string>, out: string[]) {
  let entries: fs.Dirent[] = [];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    let real: string;
    try {
      real = await fs.promises.realpath(full);
    } catch {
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
    if (stat.isDirectory()) await walk(real, rootReal, allow, out);
    else if (stat.isFile() && allow.has(path.extname(entry.name).toLowerCase())) out.push(real);
  }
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
    const common = meta.common;
    const year = typeof common.year === "number" && common.year >= 1850 && common.year <= 2100 ? common.year : null;
    const picture = common.picture?.[0]?.data;
    return {
      path: file,
      dir,
      title: clipText(common.title || fallback.title, 180),
      artist: clipText(common.artist || "", 180),
      albumArtist: clipText(common.albumartist || "", 180),
      album: clipText(common.album || "", 180),
      trackNumber: common.track?.no ?? null,
      discNumber: common.disk?.no ?? null,
      duration: typeof meta.format.duration === "number" ? Math.round(meta.format.duration * 10) / 10 : null,
      year,
      picture: picture ? Buffer.from(picture) : null,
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

async function planAlbums(root: string): Promise<Plan[]> {
  const files: string[] = [];
  await walk(root, root, AUDIO_EXT, files);
  const hits = await Promise.all(files.map((file) => readAudio(file)));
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
      title: clipText(album, 180) || "Untitled Album",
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
  return plans;
}

async function planMovies(root: string): Promise<Plan[]> {
  const files: string[] = [];
  await walk(root, root, VIDEO_EXT, files);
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
  return plans;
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

async function applyPlans(ctx: Ctx, plans: Plan[], kind: "album" | "movie"): Promise<Side> {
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
  for (const row of stale) {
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

export async function rescanLibrary(ctx: Ctx): Promise<LibraryScanResult> {
  const musicRoot = resolveDir(ctx.musicDir);
  const movieRoot = resolveDir(ctx.moviesDir);
  if (!musicRoot && !movieRoot) {
    throw new HttpError(400, "Set MUSIC_DIR or MOVIES_DIR to a folder before scanning.");
  }
  const musicPlans = musicRoot ? await planAlbums(musicRoot) : [];
  const moviePlans = movieRoot ? await planMovies(movieRoot) : [];
  const music = musicRoot
    ? await applyPlans(ctx, musicPlans, "album")
    : { configured: false, added: 0, updated: 0, removed: 0 };
  const movies = movieRoot
    ? await applyPlans(ctx, moviePlans, "movie")
    : { configured: false, added: 0, updated: 0, removed: 0 };
  const tracks = musicRoot
    ? ((ctx.db.prepare("SELECT COUNT(*) AS n FROM library_files WHERE kind = 'track'").get() as { n: number }).n)
    : 0;
  const movieCount = movieRoot
    ? ((ctx.db.prepare("SELECT COUNT(*) AS n FROM media WHERE library_kind = 'movie'").get() as { n: number }).n)
    : 0;
  return {
    ok: true,
    music: { ...music, albums: musicPlans.length, tracks },
    movies: { ...movies, movies: movieCount },
  };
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

function parseRange(header: string | undefined, size: number): { start: number; end: number } | "bad" | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return "bad";
  const startRaw = match[1] ?? "";
  const endRaw = match[2] ?? "";
  if (!startRaw && !endRaw) return "bad";
  let start: number;
  let end: number;
  if (!startRaw) {
    const suffix = Number(endRaw);
    if (!Number.isFinite(suffix) || suffix <= 0) return "bad";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(startRaw);
    end = endRaw ? Number(endRaw) : size - 1;
    if (end >= size) end = size - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= size || start > end) return "bad";
  return { start, end };
}

function sendFile(req: Request, res: Response, file: string, contentType: string) {
  const stat = fs.statSync(file);
  const size = stat.size;
  const range = parseRange(typeof req.headers.range === "string" ? req.headers.range : undefined, size);
  if (range === "bad") {
    res.status(416);
    res.setHeader("Content-Range", `bytes */${size}`);
    res.end();
    return;
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : size - 1;
  res.status(range ? 206 : 200);
  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Length", String(end - start + 1));
  res.setHeader("Cache-Control", "private, max-age=0");
  if (range) res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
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
