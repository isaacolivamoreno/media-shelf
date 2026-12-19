import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { DiscogsStatus, DiscogsSyncResult } from "../../shared/types.ts";
import { getMeta, setMeta, type MediaRow } from "./db.ts";
import { HttpError } from "./http.ts";
import { cropCover, removeUpload, renderTypographic, writeUpload } from "./images.ts";
import type { Ctx } from "./service.ts";

export const DISCOGS_USER_AGENT = "MediaShelf/1.0 (+https://shelf.isaacoliva.io)";
const DISCOGS_API_BASE = "https://api.discogs.com";
const MAX_PAGES = 50;
const PAGE_DELAY_MS = 1050;

export interface DiscogsConfig {
  username: string;
  token: string;
  intervalMinutes?: number;
  fetchImpl?: typeof fetch;
  pageDelayMs?: number;
}

interface DiscogsFormat {
  name?: string;
  qty?: string;
  text?: string;
  descriptions?: string[];
}

interface DiscogsArtist {
  name?: string;
  join?: string;
}

interface DiscogsLabel {
  name?: string;
  catno?: string;
}

interface DiscogsBasicInfo {
  id?: number;
  title?: string;
  year?: number;
  thumb?: string;
  cover_image?: string;
  resource_url?: string;
  formats?: DiscogsFormat[];
  labels?: DiscogsLabel[];
  artists?: DiscogsArtist[];
  genres?: string[];
  styles?: string[];
}

interface DiscogsReleaseEntry {
  id?: number;
  instance_id?: number;
  date_added?: string;
  basic_information?: DiscogsBasicInfo;
}

interface DiscogsPageResponse {
  pagination?: {
    page?: number;
    pages?: number;
    per_page?: number;
    items?: number;
  };
  releases?: DiscogsReleaseEntry[];
}

export interface ParsedDiscogsVinyl {
  releaseId: number;
  title: string;
  artist: string;
  year: number | null;
  label: string;
  catalogNumber: string;
  format: string;
  edition: string;
  notes: string;
  tags: string[];
  link: string;
  coverUrl: string | null;
  dateAdded: string | null;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanArtistName(raw: string): string {
  return raw.replace(/\s+\(\d+\)$/, "").trim();
}

function formatArtists(artists: DiscogsArtist[] | undefined): string {
  if (!Array.isArray(artists) || artists.length === 0) return "Unknown Artist";
  let out = "";
  for (let i = 0; i < artists.length; i += 1) {
    const name = cleanArtistName(String(artists[i]?.name || ""));
    if (!name) continue;
    if (out) {
      const prevJoin = String(artists[i - 1]?.join || "").trim();
      out += prevJoin ? ` ${prevJoin} ` : ", ";
    }
    out += name;
  }
  return out.trim() || "Unknown Artist";
}

export function isVinylFormat(formats: DiscogsFormat[] | undefined): boolean {
  if (!Array.isArray(formats) || formats.length === 0) return false;
  return formats.some((fmt) => {
    const name = String(fmt?.name || "").toLowerCase();
    if (name.includes("vinyl") || name.includes("flexi") || name.includes("lathe") || name.includes("shellac")) {
      return true;
    }
    const desc = Array.isArray(fmt?.descriptions) ? fmt.descriptions.map((d) => String(d).toLowerCase()) : [];
    return desc.some((d) => d === "lp" || d === '12"' || d === '7"' || d === '10"' || d.includes("vinyl"));
  });
}

function describeFormat(formats: DiscogsFormat[] | undefined): string {
  if (!Array.isArray(formats) || formats.length === 0) return '12" LP';
  const parts: string[] = [];
  for (const fmt of formats) {
    const qty = Number(fmt?.qty || 1);
    const prefix = Number.isFinite(qty) && qty > 1 ? `${qty}x` : "";
    const name = String(fmt?.name || "").trim();
    const descs = Array.isArray(fmt?.descriptions)
      ? fmt.descriptions.map((d) => String(d).trim()).filter(Boolean)
      : [];
    const text = String(fmt?.text || "").trim();
    const pieces = [prefix + name, ...descs, text].filter(Boolean);
    if (pieces.length > 0) parts.push(pieces.join(", "));
  }
  const joined = parts.join(" + ").trim();
  return (joined || '12" LP').slice(0, 120);
}

function pickCoverUrl(info: DiscogsBasicInfo): string | null {
  const candidates = [info.cover_image, info.thumb];
  for (const raw of candidates) {
    const url = String(raw || "").trim();
    if (!url || !url.startsWith("http")) continue;
    if (url.includes("spacer.gif")) continue;
    return url;
  }
  return null;
}

export function parseDiscogsRelease(entry: DiscogsReleaseEntry): ParsedDiscogsVinyl | null {
  const info = entry.basic_information;
  if (!info || !isVinylFormat(info.formats)) return null;
  const releaseId = Number(info.id ?? entry.id);
  if (!Number.isInteger(releaseId) || releaseId <= 0) return null;

  const title = String(info.title || "").trim().slice(0, 180);
  if (!title) return null;
  const artist = formatArtists(info.artists).slice(0, 180);
  const rawYear = Number(info.year);
  const year = Number.isInteger(rawYear) && rawYear >= 1850 && rawYear <= 2100 ? rawYear : null;

  const firstLabel = Array.isArray(info.labels) && info.labels.length > 0 ? info.labels[0] : null;
  const label = cleanArtistName(String(firstLabel?.name || "")).slice(0, 120);
  const rawCat = String(firstLabel?.catno || "").trim();
  const catalogNumber = rawCat && rawCat.toLowerCase() !== "none" ? rawCat.slice(0, 80) : "";

  const format = describeFormat(info.formats);
  const edition = label ? (catalogNumber ? `${label} (${catalogNumber})` : label) : catalogNumber;

  const tagSet = new Set<string>();
  for (const g of Array.isArray(info.genres) ? info.genres : []) {
    const clean = String(g).trim();
    if (clean) tagSet.add(clean);
  }
  for (const s of Array.isArray(info.styles) ? info.styles : []) {
    const clean = String(s).trim();
    if (clean) tagSet.add(clean);
  }
  const tags = Array.from(tagSet).slice(0, 12);

  const noteBits = [format];
  if (edition) noteBits.push(edition);
  const notes = noteBits.filter(Boolean).join(" | ").slice(0, 500);

  return {
    releaseId,
    title,
    artist,
    year,
    label,
    catalogNumber,
    format,
    edition: edition.slice(0, 140),
    notes,
    tags,
    link: `https://www.discogs.com/release/${releaseId}`,
    coverUrl: pickCoverUrl(info),
    dateAdded: typeof entry.date_added === "string" && entry.date_added ? entry.date_added : null,
  };
}

async function fetchDiscogsJson(
  url: string,
  token: string,
  fetchImpl: typeof fetch,
): Promise<{ data: DiscogsPageResponse; remaining: number | null }> {
  const headers: Record<string, string> = {
    "User-Agent": DISCOGS_USER_AGENT,
    Accept: "application/vnd.discogs.v2.discogs+json",
  };
  if (token) {
    headers.Authorization = `Discogs token=${token}`;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetchImpl(url, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 429 && attempt < 2) {
      await sleep(2500 * (attempt + 1));
      continue;
    }
    if (response.status === 401 || response.status === 403) {
      throw new HttpError(
        502,
        "Discogs rejected the request. Check DISCOGS_TOKEN and that the collection is accessible.",
      );
    }
    if (response.status === 404) {
      throw new HttpError(404, "Discogs user or collection was not found.");
    }
    if (!response.ok) {
      throw new HttpError(502, `Discogs API returned HTTP ${response.status}.`);
    }
    const remainingHeader = response.headers.get("x-discogs-ratelimit-remaining");
    const remaining = remainingHeader !== null ? Number(remainingHeader) : null;
    const data = (await response.json()) as DiscogsPageResponse;
    return { data, remaining: Number.isFinite(remaining) ? remaining : null };
  }
  throw new HttpError(502, "Discogs API rate limit exceeded. Try again in a minute.");
}

async function downloadDiscogsCover(
  url: string,
  token: string,
  fetchImpl: typeof fetch,
): Promise<Buffer | null> {
  try {
    const headers: Record<string, string> = {
      "User-Agent": DISCOGS_USER_AGENT,
      Accept: "image/*",
    };
    const parsed = new URL(url);
    if (token && parsed.hostname.endsWith("discogs.com") && !parsed.hostname.startsWith("i.")) {
      headers.Authorization = `Discogs token=${token}`;
    }
    const response = await fetchImpl(url, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > 15 * 1024 * 1024) return null;
    return await cropCover(Buffer.from(arrayBuffer), "vinyl");
  } catch {
    return null;
  }
}

export class DiscogsSyncManager {
  private readonly ctx: Ctx;
  private readonly username: string;
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;
  private readonly pageDelayMs: number;
  private inflight: Promise<DiscogsSyncResult> | null = null;

  constructor(ctx: Ctx, config: DiscogsConfig) {
    this.ctx = ctx;
    this.username = (config.username || "isaacoliva").trim() || "isaacoliva";
    this.token = (config.token || "").trim();
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.pageDelayMs = config.pageDelayMs ?? PAGE_DELAY_MS;
  }

  isConfigured(): boolean {
    return Boolean(this.token);
  }

  getStatus(): DiscogsStatus {
    const countRow = this.ctx.db
      .prepare("SELECT COUNT(*) AS n FROM media WHERE source = 'discogs' AND type = 'vinyl'")
      .get() as { n: number };
    return {
      configured: this.isConfigured(),
      username: this.username,
      lastSyncedAt: getMeta(this.ctx.db, "discogs_last_synced_at"),
      vinylCount: countRow?.n ?? 0,
      lastError: getMeta(this.ctx.db, "discogs_last_error") || null,
      syncing: Boolean(this.inflight),
    };
  }

  async sync(): Promise<DiscogsSyncResult> {
    if (this.inflight) return this.inflight;
    this.inflight = this.runSync().finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  private async runSync(): Promise<DiscogsSyncResult> {
    try {
      const releases = new Map<number, ParsedDiscogsVinyl>();
      let skippedNonVinyl = 0;
      let page = 1;
      let totalPages = 1;

      while (page <= totalPages && page <= MAX_PAGES) {
        const url = `${DISCOGS_API_BASE}/users/${encodeURIComponent(this.username)}/collection/folders/0/releases?per_page=100&page=${page}`;
        const { data, remaining } = await fetchDiscogsJson(url, this.token, this.fetchImpl);
        const items = Array.isArray(data.releases) ? data.releases : [];
        totalPages = Math.max(1, Number(data.pagination?.pages || 1));

        for (const entry of items) {
          const parsed = parseDiscogsRelease(entry);
          if (!parsed) {
            skippedNonVinyl += 1;
            continue;
          }
          if (!releases.has(parsed.releaseId)) {
            releases.set(parsed.releaseId, parsed);
          }
        }

        page += 1;
        if (page <= totalPages && page <= MAX_PAGES) {
          const delay = remaining !== null && remaining < 5 ? Math.max(this.pageDelayMs, 2500) : this.pageDelayMs;
          await sleep(delay);
        }
      }

      const existingRows = this.ctx.db
        .prepare("SELECT * FROM media WHERE source = 'discogs'")
        .all() as MediaRow[];
      const byReleaseId = new Map<number, MediaRow>();
      for (const row of existingRows) {
        if (typeof row.discogs_release_id === "number") {
          byReleaseId.set(row.discogs_release_id, row);
        }
      }

      const now = new Date().toISOString();
      let added = 0;
      let updated = 0;
      let coversDownloaded = 0;

      const insertStmt = this.ctx.db.prepare(
        `INSERT INTO media (
          id, type, format, title, creator, year, tags, edition, notes, link,
          cover_front, cover_back, front_generated, disc_color, custom_model_id, sample,
          source, discogs_release_id, discogs_cover_url, label, catalog_number, created_at, updated_at
        ) VALUES (
          @id, 'vinyl', @format, @title, @creator, @year, @tags, @edition, @notes, @link,
          @cover_front, NULL, @front_generated, NULL, NULL, 0,
          'discogs', @discogs_release_id, @discogs_cover_url, @label, @catalog_number, @created_at, @updated_at
        )`,
      );

      const updateStmt = this.ctx.db.prepare(
        `UPDATE media SET
          format = @format,
          title = @title,
          creator = @creator,
          year = @year,
          tags = @tags,
          edition = @edition,
          notes = @notes,
          link = @link,
          cover_front = @cover_front,
          front_generated = @front_generated,
          discogs_cover_url = @discogs_cover_url,
          label = @label,
          catalog_number = @catalog_number,
          updated_at = @updated_at
        WHERE id = @id`,
      );

      for (const vinyl of releases.values()) {
        const existing = byReleaseId.get(vinyl.releaseId);
        const existingFile = existing?.cover_front
          ? path.join(this.ctx.uploads, path.basename(existing.cover_front))
          : null;
        const hasValidCoverOnDisk = Boolean(existingFile && fs.existsSync(existingFile));
        const coverUrlChanged = (existing?.discogs_cover_url || null) !== vinyl.coverUrl;

        let coverFile = existing?.cover_front ?? null;
        let frontGenerated = existing?.front_generated ?? 0;

        if (!hasValidCoverOnDisk || coverUrlChanged || (frontGenerated === 1 && vinyl.coverUrl)) {
          let downloaded: Buffer | null = null;
          if (vinyl.coverUrl) {
            downloaded = await downloadDiscogsCover(vinyl.coverUrl, this.token, this.fetchImpl);
          }
          if (downloaded) {
            const nextFile = writeUpload(this.ctx.uploads, "cov", downloaded);
            if (existing?.cover_front && existing.cover_front !== nextFile) {
              removeUpload(this.ctx.uploads, existing.cover_front);
            }
            coverFile = nextFile;
            frontGenerated = 0;
            coversDownloaded += 1;
          } else if (!hasValidCoverOnDisk) {
            const fallback = await renderTypographic({
              type: "vinyl",
              title: vinyl.title,
              creator: vinyl.artist,
              year: vinyl.year,
              format: vinyl.format,
              sample: false,
            });
            coverFile = writeUpload(this.ctx.uploads, "cov", fallback);
            frontGenerated = 1;
          }
        }

        if (existing) {
          updateStmt.run({
            id: existing.id,
            format: vinyl.format,
            title: vinyl.title,
            creator: vinyl.artist,
            year: vinyl.year,
            tags: JSON.stringify(vinyl.tags),
            edition: vinyl.edition,
            notes: vinyl.notes,
            link: vinyl.link,
            cover_front: coverFile,
            front_generated: frontGenerated,
            discogs_cover_url: vinyl.coverUrl,
            label: vinyl.label,
            catalog_number: vinyl.catalogNumber,
            updated_at: now,
          });
          updated += 1;
        } else {
          insertStmt.run({
            id: randomUUID(),
            format: vinyl.format,
            title: vinyl.title,
            creator: vinyl.artist,
            year: vinyl.year,
            tags: JSON.stringify(vinyl.tags),
            edition: vinyl.edition,
            notes: vinyl.notes,
            link: vinyl.link,
            cover_front: coverFile,
            front_generated: frontGenerated,
            discogs_release_id: vinyl.releaseId,
            discogs_cover_url: vinyl.coverUrl,
            label: vinyl.label,
            catalog_number: vinyl.catalogNumber,
            created_at: vinyl.dateAdded || now,
            updated_at: now,
          });
          added += 1;
        }
      }

      let removed = 0;
      const deleteStmt = this.ctx.db.prepare("DELETE FROM media WHERE id = ?");
      for (const row of existingRows) {
        if (typeof row.discogs_release_id === "number" && releases.has(row.discogs_release_id)) {
          continue;
        }
        deleteStmt.run(row.id);
        removeUpload(this.ctx.uploads, row.cover_front);
        removeUpload(this.ctx.uploads, row.cover_back);
        removed += 1;
      }

      setMeta(this.ctx.db, "discogs_last_synced_at", now);
      setMeta(this.ctx.db, "discogs_last_error", "");

      return {
        ok: true,
        username: this.username,
        added,
        updated,
        removed,
        total: releases.size,
        skippedNonVinyl,
        coversDownloaded,
        lastSyncedAt: now,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Discogs sync failed.";
      setMeta(this.ctx.db, "discogs_last_error", message);
      throw error;
    }
  }
}
