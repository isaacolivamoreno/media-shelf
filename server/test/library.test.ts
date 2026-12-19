import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { createApp } from "../src/app.ts";
import { isInsideRoot, parseMovieName } from "../src/library.ts";

function syncsafe(size: number) {
  return Buffer.from([(size >> 21) & 0x7f, (size >> 14) & 0x7f, (size >> 7) & 0x7f, size & 0x7f]);
}

function id3(frames: Record<string, string>) {
  const chunks: Buffer[] = [];
  for (const [id, text] of Object.entries(frames)) {
    const body = Buffer.concat([Buffer.from([0]), Buffer.from(text, "latin1")]);
    const size = Buffer.alloc(4);
    size.writeUInt32BE(body.length);
    chunks.push(Buffer.concat([Buffer.from(id, "ascii"), size, Buffer.from([0, 0]), body]));
  }
  const body = Buffer.concat(chunks);
  return Buffer.concat([
    Buffer.from("ID3"),
    Buffer.from([3, 0, 0]),
    syncsafe(body.length),
    body,
    Buffer.from([0xff, 0xfb, 0x90, 0x00, 0x00, 0x00, 0x00, 0x00]),
  ]);
}

test("movie filenames become a title and year", () => {
  assert.deepEqual(parseMovieName("Blade Runner (1982).mp4"), { title: "Blade Runner", year: 1982 });
  assert.deepEqual(parseMovieName("The.Matrix.1999.1080p.BluRay.mkv"), { title: "The Matrix", year: 1999 });
  assert.deepEqual(parseMovieName("Arrival [2016].webm"), { title: "Arrival", year: 2016 });
});

test("stream paths must stay inside the library root", () => {
  const root = mkdtempSync(path.join(tmpdir(), "shelf-root-"));
  const outside = mkdtempSync(path.join(tmpdir(), "shelf-out-"));
  try {
    const inside = path.join(root, "inside.mp4");
    const external = path.join(outside, "secret.mp4");
    writeFileSync(inside, "inside");
    writeFileSync(external, "secret");
    const link = path.join(root, "escape.mp4");
    symlinkSync(external, link);
    assert.equal(isInsideRoot(root, inside), true);
    assert.equal(isInsideRoot(root, link), false);
    assert.equal(isInsideRoot(root, external), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("rescan groups albums, shelves movies, and streams with range", async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "shelf-data-"));
  const music = mkdtempSync(path.join(tmpdir(), "shelf-music-"));
  const movies = mkdtempSync(path.join(tmpdir(), "shelf-movies-"));
  const outside = mkdtempSync(path.join(tmpdir(), "shelf-secret-"));
  const albumDir = path.join(music, "misc");
  const looseDir = path.join(music, "Loose Cuts");
  mkdirSync(albumDir, { recursive: true });
  mkdirSync(looseDir, { recursive: true });
  writeFileSync(
    path.join(albumDir, "a.mp3"),
    id3({ TIT2: "Night One", TALB: "Night Drive", TPE2: "Ada Lane", TRCK: "1" }),
  );
  writeFileSync(
    path.join(albumDir, "b.mp3"),
    id3({ TIT2: "Night Two", TALB: "Night Drive", TPE2: "Ada Lane", TRCK: "2" }),
  );
  writeFileSync(path.join(looseDir, "03 Side Street.mp3"), Buffer.from("not-audio"));
  const cover = await sharp({
    create: { width: 40, height: 40, channels: 3, background: { r: 20, g: 90, b: 140 } },
  })
    .jpeg()
    .toBuffer();
  writeFileSync(path.join(albumDir, "cover.jpg"), cover);
  const poster = await sharp({
    create: { width: 30, height: 50, channels: 3, background: { r: 180, g: 40, b: 30 } },
  })
    .png()
    .toBuffer();
  const movieFile = path.join(movies, "Blade Runner (1982).mp4");
  writeFileSync(movieFile, Buffer.from("0123456789abcdefghijklmnopqrstuvwxyz"));
  writeFileSync(path.join(movies, "poster.png"), poster);
  const secret = path.join(outside, "secret.mp4");
  writeFileSync(secret, "secret-bytes");
  symlinkSync(secret, path.join(movies, "escape.mp4"));

  const { app, close } = await createApp({ dataDir, passcode: "", clientDist: null, musicDir: music, moviesDir: movies });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const missing = await fetch(`${base}/api/music/rescan`, { method: "POST" });
    assert.equal(missing.status, 200);

    const scanned = await missing.json();
    assert.equal(scanned.music.albums, 2);
    assert.equal(scanned.music.tracks, 3);
    assert.equal(scanned.movies.movies, 1);
    assert.equal(scanned.music.added, 2);
    assert.equal(scanned.movies.added, 1);

    const listed = await (await fetch(`${base}/api/media`)).json();
    const night = listed.items.find((item: { title: string }) => item.title === "Night Drive");
    const loose = listed.items.find((item: { title: string }) => item.title === "Loose Cuts");
    const movie = listed.items.find((item: { title: string }) => item.title === "Blade Runner");
    assert.equal(night.libraryKind, "album");
    assert.equal(night.creator, "Ada Lane");
    assert.equal(night.trackCount, 2);
    assert.equal(loose.libraryKind, "album");
    assert.equal(loose.trackCount, 1);
    assert.equal(movie.libraryKind, "movie");
    assert.equal(movie.year, 1982);
    assert.equal(movie.type, "movie");

    const vinylCover = await fetch(`${base}${night.coverFront}`);
    const vinylMeta = await sharp(Buffer.from(await vinylCover.arrayBuffer())).metadata();
    assert.equal(vinylCover.headers.get("content-type"), "image/webp");
    assert.deepEqual([vinylMeta.width, vinylMeta.height], [1024, 1024]);
    const movieCover = await fetch(`${base}${movie.coverFront}`);
    const movieMeta = await sharp(Buffer.from(await movieCover.arrayBuffer())).metadata();
    assert.deepEqual([movieMeta.width, movieMeta.height], [800, 1200]);

    const tracks = await (await fetch(`${base}/api/music/tracks?mediaId=${night.id}`)).json();
    assert.deepEqual(
      tracks.tracks.map((track: { title: string; trackNumber: number }) => [track.trackNumber, track.title]),
      [
        [1, "Night One"],
        [2, "Night Two"],
      ],
    );

    const again = await (await fetch(`${base}/api/nas/rescan`, { method: "POST" })).json();
    assert.equal(again.music.added, 0);
    assert.equal(again.movies.added, 0);
    const after = await (await fetch(`${base}/api/media`)).json();
    assert.equal(after.items.filter((item: { title: string }) => item.title === "Night Drive").length, 1);
    assert.equal(after.items.filter((item: { title: string }) => item.title === "Blade Runner").length, 1);

    const form = new FormData();
    form.set("type", "movie");
    form.set("title", "Kept By Hand");
    form.set("year", "1982");
    const patched = await fetch(`${base}/api/media/${movie.id}`, { method: "PATCH", body: form });
    assert.equal(patched.status, 200);
    await fetch(`${base}/api/nas/rescan`, { method: "POST" });
    const kept = await (await fetch(`${base}/api/media`)).json();
    assert.equal(kept.items.filter((item: { title: string }) => item.title === "Kept By Hand").length, 1);
    assert.equal(kept.items.some((item: { title: string }) => item.title === "Blade Runner"), false);

    const stream = tracks.tracks[0].streamUrl as string;
    const partial = await fetch(`${base}${stream}`, { headers: { Range: "bytes=0-7" } });
    assert.equal(partial.status, 206);
    assert.equal(partial.headers.get("accept-ranges"), "bytes");
    assert.match(partial.headers.get("content-range") || "", /^bytes 0-7\//);
    assert.equal(partial.headers.get("content-length"), "8");
    assert.match(partial.headers.get("content-type") || "", /^audio\//);
    assert.equal(Buffer.from(await partial.arrayBuffer()).length, 8);
    const moviePartial = await fetch(`${base}/api/movies/stream/${movie.id}`, { headers: { Range: "bytes=-4" } });
    assert.equal(moviePartial.status, 206);
    assert.equal(Buffer.from(await moviePartial.arrayBuffer()).toString(), "wxyz");
    const bad = await fetch(`${base}/api/movies/stream/${movie.id}`, { headers: { Range: "bytes=999-1000" } });
    assert.equal(bad.status, 416);

    const Database = (await import("better-sqlite3")).default;
    const db = new Database(path.join(dataDir, "shelf.sqlite"));
    db.prepare("UPDATE library_files SET path = ? WHERE kind = 'movie'").run(secret);
    db.close();
    const escaped = await fetch(`${base}/api/movies/stream/${movie.id}`);
    assert.equal(escaped.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    close();
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(music, { recursive: true, force: true });
    rmSync(movies, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test("rescan without a library folder is rejected", async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "shelf-empty-"));
  const { app, close } = await createApp({ dataDir, passcode: "", clientDist: null });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${base}/api/nas/rescan`, { method: "POST" });
    assert.equal(res.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test("NAS scanned albums are Digital Audio, separate from vinyl", async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "shelf-digital-"));
  const music = mkdtempSync(path.join(tmpdir(), "shelf-digital-music-"));
  mkdirSync(path.join(music, "album"), { recursive: true });
  writeFileSync(
    path.join(music, "album", "a.mp3"),
    id3({ TIT2: "Glory Box", TALB: "Dummy Files", TPE2: "Portishead", TRCK: "1" }),
  );
  const { app, close } = await createApp({ dataDir, passcode: "", clientDist: null, musicDir: music });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const scanned = await fetch(`${base}/api/nas/rescan`, { method: "POST" });
    assert.equal(scanned.status, 200);
    const form = new FormData();
    form.set("type", "vinyl");
    form.set("title", "Hand Added LP");
    const added = await fetch(`${base}/api/media`, { method: "POST", body: form });
    assert.equal(added.status, 201);

    const listed = await (await fetch(`${base}/api/media`)).json();
    const album = listed.items.find((item: { title: string }) => item.title === "Dummy Files");
    assert.equal(album.libraryKind, "album");
    assert.equal(album.type, "digital");
    assert.equal(album.format, "Digital Album");
    assert.equal(album.trackCount, 1);

    const digital = await (await fetch(`${base}/api/media?type=digital`)).json();
    assert.ok(digital.items.some((item: { id: string }) => item.id === album.id));
    assert.ok(digital.items.every((item: { type: string }) => item.type === "digital"));

    const vinyl = await (await fetch(`${base}/api/media?type=vinyl`)).json();
    assert.ok(vinyl.items.some((item: { title: string }) => item.title === "Hand Added LP"));
    assert.equal(vinyl.items.some((item: { libraryKind: string | null }) => item.libraryKind === "album"), false);

    const tracks = await (await fetch(`${base}/api/music/tracks?mediaId=${album.id}`)).json();
    assert.equal(tracks.tracks.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    close();
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(music, { recursive: true, force: true });
  }
});

test("opening an older database moves scanned NAS vinyl rows to Digital Audio once", async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "shelf-migrate-"));
  const music = mkdtempSync(path.join(tmpdir(), "shelf-migrate-music-"));
  writeFileSync(
    path.join(music, "a.mp3"),
    id3({ TIT2: "Roads", TALB: "Dummy Files", TPE2: "Portishead", TRCK: "1" }),
  );
  const first = await createApp({ dataDir, passcode: "", clientDist: null, musicDir: music });
  const server = first.app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await fetch(`${base}/api/nas/rescan`, { method: "POST" });
  const form = new FormData();
  form.set("type", "vinyl");
  form.set("title", "Hand Added LP");
  await fetch(`${base}/api/media`, { method: "POST", body: form });
  await new Promise((resolve) => server.close(resolve));
  first.close();

  const Database = (await import("better-sqlite3")).default;
  const file = path.join(dataDir, "shelf.sqlite");
  const legacy = new Database(file);
  // Simulate a database written before Digital Audio existed.
  legacy.prepare("UPDATE media SET type = 'vinyl', format = '12\" LP' WHERE library_kind = 'album'").run();
  legacy.prepare("DELETE FROM meta WHERE key = 'migrated_nas_digital'").run();
  legacy.close();

  const second = await createApp({ dataDir, passcode: "", clientDist: null, musicDir: music });
  second.close();
  const check = new Database(file);
  const album = check.prepare("SELECT type, format FROM media WHERE library_kind = 'album'").get() as {
    type: string;
    format: string;
  };
  assert.equal(album.type, "digital");
  assert.equal(album.format, "Digital Album");
  const manual = check.prepare("SELECT type FROM media WHERE title = 'Hand Added LP'").get() as { type: string };
  assert.equal(manual.type, "vinyl");
  const samples = check.prepare("SELECT COUNT(*) AS n FROM media WHERE sample = 1 AND type = 'vinyl'").get() as { n: number };
  assert.equal(samples.n, 1);

  // Runs once: a NAS album that is later changed to vinyl by hand stays vinyl.
  check.prepare("UPDATE media SET type = 'vinyl' WHERE library_kind = 'album'").run();
  check.close();
  const third = await createApp({ dataDir, passcode: "", clientDist: null, musicDir: music });
  third.close();
  const again = new Database(file);
  const kept = again.prepare("SELECT type FROM media WHERE library_kind = 'album'").get() as { type: string };
  assert.equal(kept.type, "vinyl");
  again.close();
  rmSync(dataDir, { recursive: true, force: true });
  rmSync(music, { recursive: true, force: true });
});
