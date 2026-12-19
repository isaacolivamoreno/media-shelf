import assert from "node:assert/strict";
import { once } from "node:events";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { inspectRoot, parseRange } from "../src/library.ts";

type ScanSide = { configured: boolean; skipped?: boolean; warning?: string; added: number; removed: number; albums?: number };
type Scan = { ok: boolean; music: ScanSide; movies: ScanSide };
type Item = { id: string; title: string; libraryKind: string | null };

async function withShelf(
  options: { musicDir?: string | null; moviesDir?: string | null; clientDist?: string | null },
  fn: (base: string, dataDir: string) => Promise<void>,
) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "shelf-hard-"));
  const { app, close } = await createApp({ dataDir, passcode: "", clientDist: options.clientDist ?? null, musicDir: options.musicDir, moviesDir: options.moviesDir });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  try {
    await fn(base, dataDir);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    close();
    rmSync(dataDir, { recursive: true, force: true });
  }
}

async function libraryItems(base: string): Promise<Item[]> {
  const body = (await (await fetch(base + "/api/media")).json()) as { items: Item[] };
  return body.items.filter((item) => item.libraryKind);
}

function fakeDist(): string {
  const dist = mkdtempSync(path.join(tmpdir(), "shelf-dist-"));
  mkdirSync(path.join(dist, "assets"));
  writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>shelf</title>");
  writeFileSync(path.join(dist, "assets", "index-abc123.js"), "console.log(1)");
  writeFileSync(path.join(dist, "assets", "index-abc123.css"), "body{}");
  return dist;
}

test("health check reports the database and library folders without caching", async () => {
  const music = mkdtempSync(path.join(tmpdir(), "shelf-music-"));
  try {
    await withShelf({ musicDir: music, moviesDir: path.join(music, "does-not-exist") }, async (base) => {
      const res = await fetch(base + "/api/health");
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      const body = (await res.json()) as { ok: boolean; database: string; library: { music: string; movies: string } };
      assert.equal(body.ok, true);
      assert.equal(body.database, "ok");
      assert.deepEqual(body.library, { music: "ok", movies: "missing" });
    });
    await withShelf({}, async (base) => {
      const body = (await (await fetch(base + "/api/health")).json()) as { library: unknown };
      assert.deepEqual(body.library, { music: "unset", movies: "unset" });
      const media = await fetch(base + "/api/media");
      assert.equal(media.headers.get("cache-control"), "no-store");
    });
  } finally {
    rmSync(music, { recursive: true, force: true });
  }
});

test("index.html is revalidated while hashed assets are cached for a year", async () => {
  const dist = fakeDist();
  try {
    await withShelf({ clientDist: dist }, async (base) => {
      for (const route of ["/", "/index.html", "/vinyls", "/shelf/anything"]) {
        const res = await fetch(base + route);
        assert.equal(res.status, 200, route);
        assert.equal(res.headers.get("cache-control"), "no-cache", route);
        assert.match(res.headers.get("content-type") || "", /text\/html/, route);
        assert.match(await res.text(), /shelf/, route);
      }
      for (const asset of ["/assets/index-abc123.js", "/assets/index-abc123.css"]) {
        const res = await fetch(base + asset);
        assert.equal(res.status, 200, asset);
        assert.equal(res.headers.get("cache-control"), "public, max-age=31536000, immutable", asset);
      }
      const head = await fetch(base + "/vinyls", { method: "HEAD" });
      assert.equal(head.status, 200);
      assert.equal(head.headers.get("cache-control"), "no-cache");
      // An old hashed file from a previous build must be a real 404, not the HTML page.
      const stale = await fetch(base + "/assets/index-oldbuild.js");
      assert.equal(stale.status, 404);
      assert.equal(stale.headers.get("cache-control"), "no-store");
      assert.doesNotMatch(await stale.text(), /<title>/);
      const missingFile = await fetch(base + "/favicon.ico");
      assert.equal(missingFile.status, 404);
      const traversal = await fetch(base + "/assets/..%2f..%2fpackage.json");
      assert.notEqual(traversal.status, 200);
    });
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});

test("a redeployed index.html points at the new hashed bundle", async () => {
  const dist = fakeDist();
  try {
    await withShelf({ clientDist: dist }, async (base) => {
      writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>shelf</title><script src=/assets/index-new999.js><\/script>");
      writeFileSync(path.join(dist, "assets", "index-new999.js"), "console.log(2)");
      const res = await fetch(base + "/");
      assert.equal(res.headers.get("cache-control"), "no-cache");
      assert.match(await res.text(), /index-new999\.js/);
      assert.equal((await fetch(base + "/assets/index-new999.js")).status, 200);
    });
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});

test("byte ranges follow the HTTP rules", () => {
  assert.equal(parseRange(undefined, 10), null);
  assert.deepEqual(parseRange("bytes=0-3", 10), { start: 0, end: 3 });
  assert.deepEqual(parseRange("bytes=4-", 10), { start: 4, end: 9 });
  assert.deepEqual(parseRange("bytes=-3", 10), { start: 7, end: 9 });
  assert.deepEqual(parseRange("bytes=-30", 10), { start: 0, end: 9 });
  assert.deepEqual(parseRange("bytes=2-100", 10), { start: 2, end: 9 });
  assert.deepEqual(parseRange("BYTES=0-1", 10), { start: 0, end: 1 });
  assert.equal(parseRange("bytes=10-", 10), "bad");
  assert.equal(parseRange("bytes=-0", 10), "bad");
  assert.equal(parseRange("bytes=0-1", 0), "bad");
  // Ranges that should be ignored so the whole file is sent.
  assert.equal(parseRange("bytes=0-1,4-5", 10), null);
  assert.equal(parseRange("items=0-1", 10), null);
  assert.equal(parseRange("bytes=abc", 10), null);
  assert.equal(parseRange("bytes=5-2", 10), null);
  assert.equal(parseRange("bytes=-", 10), null);
});

test("inspectRoot tells unset, missing, and readable folders apart", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "shelf-inspect-"));
  try {
    assert.equal(inspectRoot("").status, "unset");
    assert.equal(inspectRoot(null).status, "unset");
    assert.equal(inspectRoot(path.join(dir, "nope")).status, "missing");
    const file = path.join(dir, "file");
    writeFileSync(file, "x");
    assert.equal(inspectRoot(file).status, "missing");
    assert.equal(inspectRoot(dir).status, "ok");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("streaming handles empty files, odd range headers, HEAD, and traversal ids", async () => {
  const music = mkdtempSync(path.join(tmpdir(), "shelf-music-"));
  const movies = mkdtempSync(path.join(tmpdir(), "shelf-movies-"));
  mkdirSync(path.join(music, "Empty"));
  writeFileSync(path.join(music, "Empty", "zero.mp3"), "");
  writeFileSync(path.join(movies, "Odd name #1 (2001).mp4"), "0123456789");
  try {
    await withShelf({ musicDir: music, moviesDir: movies }, async (base) => {
      const scan = (await (await fetch(base + "/api/nas/rescan", { method: "POST" })).json()) as Scan;
      assert.equal(scan.music.added, 1);
      assert.equal(scan.movies.added, 1);
      const items = await libraryItems(base);
      const album = items.find((item) => item.libraryKind === "album");
      const movie = items.find((item) => item.libraryKind === "movie");
      assert.ok(album && movie);
      const tracks = (await (await fetch(base + "/api/music/tracks?mediaId=" + album.id)).json()) as { tracks: { streamUrl: string }[] };
      const zero = tracks.tracks[0]?.streamUrl || "";
      const full = await fetch(base + zero);
      assert.equal(full.status, 200);
      assert.equal(full.headers.get("content-length"), "0");
      assert.equal((await full.arrayBuffer()).byteLength, 0);
      const zeroRange = await fetch(base + zero, { headers: { Range: "bytes=0-1" } });
      assert.equal(zeroRange.status, 416);

      const url = base + "/api/movies/stream/" + movie.id;
      const multi = await fetch(url, { headers: { Range: "bytes=0-1,4-5" } });
      assert.equal(multi.status, 200);
      assert.equal(await multi.text(), "0123456789");
      const unknown = await fetch(url, { headers: { Range: "items=0-1" } });
      assert.equal(unknown.status, 200);
      const open = await fetch(url, { headers: { Range: "bytes=7-" } });
      assert.equal(open.status, 206);
      assert.equal(open.headers.get("content-range"), "bytes 7-9/10");
      assert.equal(await open.text(), "789");
      const head = await fetch(url, { method: "HEAD" });
      assert.equal(head.status, 200);
      assert.equal(head.headers.get("content-length"), "10");
      assert.equal(head.headers.get("accept-ranges"), "bytes");

      for (const id of ["..%2F..%2Fetc%2Fpasswd", "%2e%2e", "not-a-uuid", "00000000-0000-0000-0000-000000000000"]) {
        assert.equal((await fetch(base + "/api/music/stream/" + id)).status, 404, id);
        assert.equal((await fetch(base + "/api/movies/stream/" + id)).status, 404, id);
      }
      assert.equal((await fetch(base + "/media/files/..%2F..%2Fshelf.sqlite")).status, 404);
    });
  } finally {
    rmSync(music, { recursive: true, force: true });
    rmSync(movies, { recursive: true, force: true });
  }
});

test("a stream whose stored path was swapped for an outside symlink is refused", async () => {
  const music = mkdtempSync(path.join(tmpdir(), "shelf-music-"));
  const outside = mkdtempSync(path.join(tmpdir(), "shelf-outside-"));
  writeFileSync(path.join(music, "song.mp3"), "audio-bytes");
  writeFileSync(path.join(outside, "secret.mp3"), "secret");
  try {
    await withShelf({ musicDir: music }, async (base, dataDir) => {
      await fetch(base + "/api/nas/rescan", { method: "POST" });
      const album = (await libraryItems(base))[0];
      assert.ok(album);
      const tracks = (await (await fetch(base + "/api/music/tracks?mediaId=" + album.id)).json()) as { tracks: { id: string; streamUrl: string }[] };
      const track = tracks.tracks[0];
      assert.ok(track);
      assert.equal((await fetch(base + track.streamUrl)).status, 200);
      const Database = (await import("better-sqlite3")).default;
      const db = new Database(path.join(dataDir, "shelf.sqlite"));
      db.prepare("UPDATE library_files SET path = ? WHERE id = ?").run(path.join(outside, "secret.mp3"), track.id);
      db.close();
      assert.equal((await fetch(base + track.streamUrl)).status, 404);
      const link = path.join(music, "link.mp3");
      symlinkSync(path.join(outside, "secret.mp3"), link);
      const db2 = new Database(path.join(dataDir, "shelf.sqlite"));
      db2.prepare("UPDATE library_files SET path = ? WHERE id = ?").run(link, track.id);
      db2.close();
      assert.equal((await fetch(base + track.streamUrl)).status, 404);
      // A file deleted from the NAS after the scan is a clean 404.
      rmSync(path.join(music, "song.mp3"));
      const db3 = new Database(path.join(dataDir, "shelf.sqlite"));
      db3.prepare("UPDATE library_files SET path = ? WHERE id = ?").run(path.join(music, "song.mp3"), track.id);
      db3.close();
      assert.equal((await fetch(base + track.streamUrl)).status, 404);
    });
  } finally {
    rmSync(music, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("rescan survives odd filenames, folder loops, and unreadable metadata", async () => {
  const music = mkdtempSync(path.join(tmpdir(), "shelf-music-"));
  const movies = mkdtempSync(path.join(tmpdir(), "shelf-movies-"));
  const weird = path.join(music, "Wéird [dir] #1 & 'quotes'");
  mkdirSync(weird);
  writeFileSync(path.join(weird, "01 ünïcödé %20 ?.mp3"), "not really audio");
  writeFileSync(path.join(weird, "truncated.flac"), Buffer.from([0x66, 0x4c, 0x61]));
  writeFileSync(path.join(weird, ".hidden.mp3"), "hidden");
  symlinkSync(".", path.join(weird, "self"));
  symlinkSync(music, path.join(weird, "up"));
  symlinkSync(path.join(music, "nowhere"), path.join(music, "broken.mp3"));
  mkdirSync(path.join(music, ".Trashes"));
  writeFileSync(path.join(music, ".Trashes", "deleted.mp3"), "x");
  writeFileSync(path.join(movies, "Odd...mp4"), "v");
  writeFileSync(path.join(movies, "(1999).mkv"), "v");
  writeFileSync(path.join(movies, "Film  ünïcödé [2016].webm"), "v");
  try {
    await withShelf({ musicDir: music, moviesDir: movies }, async (base) => {
      const res = await fetch(base + "/api/nas/rescan", { method: "POST" });
      assert.equal(res.status, 200);
      const scan = (await res.json()) as Scan;
      assert.equal(scan.ok, true);
      const items = await libraryItems(base);
      const albums = items.filter((item) => item.libraryKind === "album");
      const films = items.filter((item) => item.libraryKind === "movie");
      assert.equal(albums.length, 1);
      assert.equal(albums[0]?.title, "Wéird [dir] #1 & 'quotes'");
      assert.equal(films.length, 3);
      assert.ok(films.every((film) => film.title.trim().length > 0));
      assert.ok(films.some((film) => film.title === "Film ünïcödé" || film.title.includes("ünïcödé")));
      // Scanning again is stable.
      const again = (await (await fetch(base + "/api/nas/rescan", { method: "POST" })).json()) as Scan;
      assert.equal(again.music.added, 0);
      assert.equal(again.movies.added, 0);
      // Overlapping rescans share one run and do not duplicate.
      const both = await Promise.all([
        fetch(base + "/api/nas/rescan", { method: "POST" }),
        fetch(base + "/api/music/rescan", { method: "POST" }),
      ]);
      assert.deepEqual(both.map((r) => r.status), [200, 200]);
      assert.equal((await libraryItems(base)).length, 4);
    });
  } finally {
    rmSync(music, { recursive: true, force: true });
    rmSync(movies, { recursive: true, force: true });
  }
});

test("missing, unmounted, or empty NAS folders never wipe the scanned shelf", async () => {
  const music = mkdtempSync(path.join(tmpdir(), "shelf-music-"));
  const movies = mkdtempSync(path.join(tmpdir(), "shelf-movies-"));
  mkdirSync(path.join(music, "Album"));
  writeFileSync(path.join(music, "Album", "a.mp3"), "x");
  writeFileSync(path.join(movies, "Movie (2000).mp4"), "x");
  const dataDir = mkdtempSync(path.join(tmpdir(), "shelf-hard-"));
  const boot = async (musicDir: string | null, moviesDir: string | null) => {
    const { app, close } = await createApp({ dataDir, passcode: "", clientDist: null, musicDir, moviesDir });
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    return {
      base,
      stop: async () => {
        await new Promise((resolve) => server.close(resolve));
        close();
      },
    };
  };
  try {
    let shelf = await boot(music, movies);
    await fetch(shelf.base + "/api/nas/rescan", { method: "POST" });
    assert.equal((await libraryItems(shelf.base)).length, 2);
    await shelf.stop();

    // Simulate Docker creating empty mount points for shares that did not mount.
    rmSync(path.join(music, "Album"), { recursive: true });
    rmSync(path.join(movies, "Movie (2000).mp4"));
    shelf = await boot(music, movies);
    let scan = (await (await fetch(shelf.base + "/api/nas/rescan", { method: "POST" })).json()) as Scan;
    assert.equal(scan.music.skipped, true);
    assert.equal(scan.movies.skipped, true);
    assert.match(scan.music.warning || "", /kept/);
    assert.equal((await libraryItems(shelf.base)).length, 2);
    await shelf.stop();

    // Music folder missing entirely, movies not configured: still keeps everything.
    const gone = path.join(music, "missing-share");
    shelf = await boot(gone, null);
    // With no readable library folder at all, the rescan reports a clear error and changes nothing.
    const missingOnly = await fetch(shelf.base + "/api/nas/rescan", { method: "POST" });
    assert.equal(missingOnly.status, 400);
    assert.match(((await missingOnly.json()) as { error: string }).error, /could not be found or read/);
    assert.equal((await libraryItems(shelf.base)).length, 2);
    const health = (await (await fetch(shelf.base + "/api/health")).json()) as { library: { music: string } };
    assert.equal(health.library.music, "missing");
    await shelf.stop();

    // Both configured folders missing: a clear error, nothing deleted.
    shelf = await boot(gone, path.join(movies, "missing-share"));
    const failed = await fetch(shelf.base + "/api/nas/rescan", { method: "POST" });
    assert.equal(failed.status, 400);
    assert.equal((await libraryItems(shelf.base)).length, 2);
    const tracks = (await libraryItems(shelf.base)).find((item) => item.libraryKind === "album");
    assert.ok(tracks);
    const list = (await (await fetch(shelf.base + "/api/music/tracks?mediaId=" + tracks.id)).json()) as { tracks: { streamUrl: string }[] };
    // Streaming while the music folder is missing is a 404, not a crash.
    assert.equal((await fetch(shelf.base + (list.tracks[0]?.streamUrl || ""))).status, 404);
    await shelf.stop();
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(music, { recursive: true, force: true });
    rmSync(movies, { recursive: true, force: true });
  }
});

test("an unreadable subfolder does not delete the albums inside it", { skip: process.getuid?.() === 0 }, async () => {
  const music = mkdtempSync(path.join(tmpdir(), "shelf-music-"));
  const locked = path.join(music, "Locked");
  mkdirSync(locked);
  mkdirSync(path.join(music, "Open"));
  writeFileSync(path.join(locked, "a.mp3"), "x");
  writeFileSync(path.join(music, "Open", "b.mp3"), "x");
  try {
    await withShelf({ musicDir: music }, async (base) => {
      await fetch(base + "/api/nas/rescan", { method: "POST" });
      assert.equal((await libraryItems(base)).length, 2);
      chmodSync(locked, 0o000);
      try {
        const scan = (await (await fetch(base + "/api/nas/rescan", { method: "POST" })).json()) as Scan;
        assert.equal(scan.music.removed, 0);
        assert.match(scan.music.warning || "", /could not be read/);
        assert.equal((await libraryItems(base)).length, 2);
      } finally {
        chmodSync(locked, 0o755);
      }
    });
  } finally {
    rmSync(music, { recursive: true, force: true });
  }
});

test("database open failures explain what to check", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "shelf-db-"));
  try {
    const bad = path.join(dir, "shelf.sqlite");
    writeFileSync(bad, "this is not a sqlite database at all, just text");
    assert.throws(() => openDatabase(bad), /Could not open the shelf database/);
    const db = openDatabase(path.join(dir, "nested", "shelf.sqlite"));
    assert.equal(db.pragma("busy_timeout", { simple: true }), 5000);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
