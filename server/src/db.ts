import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { MediaItem, MediaType } from "../../shared/types.ts";
import { isMediaType } from "../../shared/types.ts";

export type ShelfDb = Database.Database;

export type MediaRow = {
  id: string;
  type: string;
  format: string;
  title: string;
  creator: string;
  year: number | null;
  tags: string;
  edition: string;
  notes: string;
  link: string;
  cover_front: string | null;
  cover_back: string | null;
  front_generated: number;
  disc_color: string | null;
  custom_model_id: string | null;
  sample: number;
  library_key?: string | null;
  library_edited?: number;
  library_cover?: number;
  library_kind?: string | null;
  source?: string | null;
  discogs_release_id?: number | null;
  discogs_cover_url?: string | null;
  label?: string;
  catalog_number?: string;
  created_at: string;
  updated_at: string;
};

export type LibraryFileRow = {
  id: string;
  media_id: string;
  kind: string;
  path: string;
  title: string;
  artist: string;
  album: string;
  track_number: number | null;
  disc_number: number | null;
  duration: number | null;
  year: number | null;
};

export function openDatabase(file: string): ShelfDb {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let db: ShelfDb;
  try {
    db = new Database(file);
    // Wait briefly for a lock instead of failing at once, for example while a
    // previous container is still shutting down during a redeploy.
    db.pragma("busy_timeout = 5000");
    db.pragma("journal_mode = DELETE");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not open the shelf database at ${file}: ${detail}. Check that DATA_DIR is a writable folder and that shelf.sqlite is not damaged.`,
      { cause: error },
    );
  }
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      creator TEXT NOT NULL DEFAULT '',
      year INTEGER,
      tags TEXT NOT NULL DEFAULT '[]',
      edition TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      link TEXT NOT NULL DEFAULT '',
      cover_front TEXT,
      cover_back TEXT,
      front_generated INTEGER NOT NULL DEFAULT 0,
      disc_color TEXT,
      custom_model_id TEXT,
      sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wishlist_claims (
      item_id TEXT PRIMARY KEY,
      undo_token TEXT NOT NULL,
      claimed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wishlist_items (
      id TEXT PRIMARY KEY,
      tier TEXT NOT NULL,
      name TEXT NOT NULL,
      store TEXT NOT NULL,
      price TEXT,
      url TEXT,
      image_url TEXT,
      cat TEXT NOT NULL,
      why TEXT NOT NULL,
      note TEXT,
      idea INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
  const columns = db.prepare("PRAGMA table_info(media)").all() as { name: string }[];
  const names = new Set(columns.map((column) => column.name));
  if (!names.has("custom_model_id")) db.exec("ALTER TABLE media ADD COLUMN custom_model_id TEXT");
  if (!names.has("library_key")) db.exec("ALTER TABLE media ADD COLUMN library_key TEXT");
  if (!names.has("library_edited")) db.exec("ALTER TABLE media ADD COLUMN library_edited INTEGER NOT NULL DEFAULT 0");
  if (!names.has("library_cover")) db.exec("ALTER TABLE media ADD COLUMN library_cover INTEGER NOT NULL DEFAULT 0");
  if (!names.has("library_kind")) db.exec("ALTER TABLE media ADD COLUMN library_kind TEXT");
  if (!names.has("source")) db.exec("ALTER TABLE media ADD COLUMN source TEXT");
  if (!names.has("discogs_release_id")) db.exec("ALTER TABLE media ADD COLUMN discogs_release_id INTEGER");
  if (!names.has("discogs_cover_url")) db.exec("ALTER TABLE media ADD COLUMN discogs_cover_url TEXT");
  if (!names.has("label")) db.exec("ALTER TABLE media ADD COLUMN label TEXT NOT NULL DEFAULT ''");
  if (!names.has("catalog_number")) db.exec("ALTER TABLE media ADD COLUMN catalog_number TEXT NOT NULL DEFAULT ''");
  db.exec(`
    CREATE TABLE IF NOT EXISTS library_files (
      id TEXT PRIMARY KEY,
      media_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      artist TEXT NOT NULL DEFAULT '',
      album TEXT NOT NULL DEFAULT '',
      track_number INTEGER,
      disc_number INTEGER,
      duration REAL,
      year INTEGER,
      FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS library_files_media ON library_files(media_id);
    CREATE UNIQUE INDEX IF NOT EXISTS media_library_key ON media(library_key) WHERE library_key IS NOT NULL;
    CREATE INDEX IF NOT EXISTS media_source ON media(source);
    CREATE UNIQUE INDEX IF NOT EXISTS media_discogs_release ON media(discogs_release_id) WHERE discogs_release_id IS NOT NULL;
  `);
  db.prepare(
    `UPDATE media SET title = ?, format = ?, notes = ?
     WHERE custom_model_id = 'roland-tt-99' AND (title LIKE '%TT-99%' OR notes LIKE '%TT-99%' OR format LIKE '%TT-99%')`,
  ).run(
    "Roland 909",
    "Direct-Drive DJ Turntable",
    "Limited-edition 909 Celebration direct-drive DJ turntable with TR-909 styling and slipmat. Isaac owns two of these.",
  );
  db.prepare(
    `UPDATE media SET notes = REPLACE(notes, 'Roland TT-99', 'Roland 909') WHERE notes LIKE '%TT-99%'`,
  ).run();
  db.prepare(`UPDATE media SET title = REPLACE(title, 'TT-99', '909') WHERE title LIKE '%TT-99%'`).run();
  // NAS music scans used to shelve albums as vinyl, which mixed them into the
  // Discogs vinyl collection and the Amoeba crate. Move those scanned albums to
  // the Digital Audio type once. Discogs and hand-added vinyls have no library_key.
  if (getMeta(db, "migrated_nas_digital") !== "1") {
    db.prepare(
      `UPDATE media SET
         type = 'digital',
         format = CASE WHEN format = '12" LP' OR format = '' THEN 'Digital Album' ELSE format END,
         disc_color = NULL
       WHERE type = 'vinyl'
         AND library_key IS NOT NULL
         AND (library_kind IS NULL OR library_kind = 'album')
         AND (source IS NULL OR source <> 'discogs')`,
    ).run();
    setMeta(db, "migrated_nas_digital", "1");
  }
  return db;
}

export function rowToItem(row: MediaRow, trackCount = 0): MediaItem {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags);
    if (Array.isArray(parsed)) tags = parsed.map((tag) => String(tag));
  } catch {
    tags = [];
  }
  const type: MediaType = isMediaType(row.type) ? row.type : "other";
  return {
    id: row.id,
    type,
    format: row.format,
    title: row.title,
    creator: row.creator,
    year: row.year,
    tags,
    edition: row.edition,
    notes: row.notes,
    link: row.link,
    coverFront: row.cover_front ? `/media/files/${row.cover_front}` : null,
    coverBack: row.cover_back ? `/media/files/${row.cover_back}` : null,
    discColor: row.disc_color,
    customModelId: row.custom_model_id,
    sample: row.sample === 1,
    libraryKey: row.library_key ?? null,
    libraryKind: row.library_kind === "album" || row.library_kind === "movie" ? row.library_kind : null,
    trackCount,
    source: row.source ?? null,
    discogsReleaseId: row.discogs_release_id ?? null,
    label: row.label ?? "",
    catalogNumber: row.catalog_number ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listRows(db: ShelfDb): MediaRow[] {
  return db.prepare("SELECT * FROM media ORDER BY created_at ASC, title ASC").all() as MediaRow[];
}

export function getRow(db: ShelfDb, id: string): MediaRow | undefined {
  return db.prepare("SELECT * FROM media WHERE id = ?").get(id) as MediaRow | undefined;
}

export function countRows(db: ShelfDb): number {
  const row = db.prepare("SELECT COUNT(*) AS n FROM media").get() as { n: number };
  return row.n;
}

export function getMeta(db: ShelfDb, key: string): string | null {
  const row = db.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setMeta(db: ShelfDb, key: string, value: string) {
  db.prepare(
    "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, value);
}

export type NewMedia = {
  id: string;
  type: string;
  format: string;
  title: string;
  creator: string;
  year: number | null;
  tags: string;
  edition: string;
  notes: string;
  link: string;
  cover_front: string | null;
  cover_back: string | null;
  front_generated: number;
  disc_color: string | null;
  custom_model_id: string | null;
  sample: number;
  created_at: string;
  updated_at: string;
};

export function insertRow(db: ShelfDb, row: NewMedia) {
  db.prepare(
    `INSERT INTO media (
      id, type, format, title, creator, year, tags, edition, notes, link,
      cover_front, cover_back, front_generated, disc_color, custom_model_id, sample, created_at, updated_at
    ) VALUES (
      @id, @type, @format, @title, @creator, @year, @tags, @edition, @notes, @link,
      @cover_front, @cover_back, @front_generated, @disc_color, @custom_model_id, @sample, @created_at, @updated_at
    )`,
  ).run(row);
}

export function updateRow(db: ShelfDb, row: NewMedia) {
  db.prepare(
    `UPDATE media SET
      type = @type,
      format = @format,
      title = @title,
      creator = @creator,
      year = @year,
      tags = @tags,
      edition = @edition,
      notes = @notes,
      link = @link,
      cover_front = @cover_front,
      cover_back = @cover_back,
      front_generated = @front_generated,
      disc_color = @disc_color,
      custom_model_id = @custom_model_id,
      sample = @sample,
      updated_at = @updated_at
    WHERE id = @id`,
  ).run(row);
}

export function deleteRow(db: ShelfDb, id: string) {
  db.prepare("DELETE FROM media WHERE id = ?").run(id);
}

export function libraryCounts(db: ShelfDb): Map<string, number> {
  const rows = db.prepare("SELECT media_id, COUNT(*) AS n FROM library_files GROUP BY media_id").all() as {
    media_id: string;
    n: number;
  }[];
  return new Map(rows.map((row) => [row.media_id, row.n]));
}

export function markLibraryEdited(db: ShelfDb, id: string, coverCleared: boolean) {
  if (coverCleared) {
    db.prepare("UPDATE media SET library_edited = 1, library_cover = 0 WHERE id = ? AND library_key IS NOT NULL").run(id);
  } else {
    db.prepare("UPDATE media SET library_edited = 1 WHERE id = ? AND library_key IS NOT NULL").run(id);
  }
}

export function listSampleRows(db: ShelfDb): MediaRow[] {
  return db.prepare("SELECT * FROM media WHERE sample = 1").all() as MediaRow[];
}

export function deleteExpiredSessions(db: ShelfDb, now: number) {
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
}

export function insertSession(db: ShelfDb, tokenHash: string, expiresAt: number) {
  db.prepare("INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)").run(tokenHash, expiresAt);
}

export function hasSession(db: ShelfDb, tokenHash: string, now: number): boolean {
  const row = db
    .prepare("SELECT token_hash FROM sessions WHERE token_hash = ? AND expires_at > ?")
    .get(tokenHash, now) as { token_hash: string } | undefined;
  return Boolean(row);
}

export function deleteSession(db: ShelfDb, tokenHash: string) {
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}

export type WishlistClaimRow = {
  item_id: string;
  undo_token: string;
  claimed_at: string;
};

export function listWishlistClaims(db: ShelfDb): { item_id: string; claimed_at: string }[] {
  return db
    .prepare("SELECT item_id, claimed_at FROM wishlist_claims ORDER BY claimed_at, item_id")
    .all() as { item_id: string; claimed_at: string }[];
}

export function getWishlistClaim(db: ShelfDb, itemId: string): WishlistClaimRow | undefined {
  return db.prepare("SELECT item_id, undo_token, claimed_at FROM wishlist_claims WHERE item_id = ?").get(itemId) as
    | WishlistClaimRow
    | undefined;
}

// Inserts the claim unless the item is already claimed. Returns true when this call created it.
export function insertWishlistClaim(db: ShelfDb, itemId: string, undoToken: string, claimedAt: string): boolean {
  const result = db
    .prepare("INSERT OR IGNORE INTO wishlist_claims (item_id, undo_token, claimed_at) VALUES (?, ?, ?)")
    .run(itemId, undoToken, claimedAt);
  return result.changes > 0;
}

export function deleteWishlistClaim(db: ShelfDb, itemId: string) {
  db.prepare("DELETE FROM wishlist_claims WHERE item_id = ?").run(itemId);
}

export type WishlistItemRow = {
  id: string;
  tier: string;
  name: string;
  store: string;
  price: string | null;
  url: string | null;
  image_url: string | null;
  cat: string;
  why: string;
  note: string | null;
  idea: number;
  created_at: string;
};

export function listWishlistItems(db: ShelfDb): WishlistItemRow[] {
  return db
    .prepare(
      "SELECT id, tier, name, store, price, url, image_url, cat, why, note, idea, created_at FROM wishlist_items ORDER BY created_at DESC, rowid DESC",
    )
    .all() as WishlistItemRow[];
}

export function insertWishlistItem(db: ShelfDb, row: WishlistItemRow) {
  db.prepare(
    `INSERT INTO wishlist_items (id, tier, name, store, price, url, image_url, cat, why, note, idea, created_at)
     VALUES (@id, @tier, @name, @store, @price, @url, @image_url, @cat, @why, @note, @idea, @created_at)`,
  ).run(row);
}

// Deletes an admin-added wishlist item and any claim on it. Returns true when the item existed.
export function deleteWishlistItem(db: ShelfDb, id: string): boolean {
  const remove = db.transaction((itemId: string) => {
    const result = db.prepare("DELETE FROM wishlist_items WHERE id = ?").run(itemId);
    if (result.changes > 0) db.prepare("DELETE FROM wishlist_claims WHERE item_id = ?").run(itemId);
    return result.changes > 0;
  });
  return remove(id);
}
