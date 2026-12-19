import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { createApp } from "../src/app.ts";
import { parseDiscogsRelease } from "../src/discogs.ts";

async function makePng(color: { r: number; g: number; b: number }): Promise<Buffer> {
  return sharp({
    create: { width: 200, height: 200, channels: 3, background: color },
  })
    .png()
    .toBuffer();
}

test("parseDiscogsRelease extracts vinyl metadata and ignores non-vinyl", () => {
  const vinyl = parseDiscogsRelease({
    id: 101,
    date_added: "2026-12-01T00:00:00Z",
    basic_information: {
      id: 101,
      title: "Dummy",
      year: 1994,
      cover_image: "https://i.discogs.com/dummy.jpg",
      artists: [{ name: "Portishead (2)" }],
      labels: [{ name: "Go! Beat (3)", catno: "828 522-1" }],
      formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album"] }],
      genres: ["Electronic"],
      styles: ["Trip Hop"],
    },
  });
  assert.ok(vinyl);
  assert.equal(vinyl.artist, "Portishead");
  assert.equal(vinyl.label, "Go! Beat");
  assert.equal(vinyl.catalogNumber, "828 522-1");
  assert.equal(vinyl.year, 1994);
  assert.equal(vinyl.link, "https://www.discogs.com/release/101");
  assert.deepEqual(vinyl.tags, ["Electronic", "Trip Hop"]);

  const cd = parseDiscogsRelease({
    id: 202,
    basic_information: {
      id: 202,
      title: "Some CD",
      year: 2001,
      artists: [{ name: "Underworld" }],
      formats: [{ name: "CD", qty: "1", descriptions: ["Album"] }],
    },
  });
  assert.equal(cd, null);
});

test("Discogs sync caches covers locally, upserts, removes deleted vinyls, and serves /vinyls SPA", async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "media-shelf-discogs-"));
  const clientDist = mkdtempSync(path.join(tmpdir(), "media-shelf-dist-"));
  writeFileSync(path.join(clientDist, "index.html"), "<!doctype html><html><body>MEDIA_SHELF_SPA</body></html>");

  const imgA = await makePng({ r: 220, g: 80, b: 40 });
  const imgB = await makePng({ r: 40, g: 120, b: 220 });
  let round = 1;

  const mockFetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("api.discogs.com/users/isaacoliva/collection/folders/0/releases")) {
      const releases =
        round === 1
          ? [
              {
                id: 5001,
                date_added: "2026-12-10T00:00:00Z",
                basic_information: {
                  id: 5001,
                  title: "Dummy",
                  year: 1994,
                  cover_image: "https://i.discogs.com/cover-a.png",
                  artists: [{ name: "Portishead" }],
                  labels: [{ name: "Go! Beat", catno: "828 522-1" }],
                  formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Album"] }],
                  genres: ["Electronic"],
                  styles: ["Trip Hop"],
                },
              },
              {
                id: 5002,
                date_added: "2026-12-11T00:00:00Z",
                basic_information: {
                  id: 5002,
                  title: "Dubnobasswithmyheadman",
                  year: 1994,
                  cover_image: "https://i.discogs.com/cover-b.png",
                  artists: [{ name: "Underworld" }],
                  labels: [{ name: "Junior Boy's Own", catno: "JBO 1001" }],
                  formats: [{ name: "Vinyl", qty: "2", descriptions: ["LP", "Album"] }],
                  genres: ["Electronic"],
                  styles: ["Techno"],
                },
              },
              {
                id: 5003,
                basic_information: {
                  id: 5003,
                  title: "CD Only",
                  year: 1999,
                  artists: [{ name: "Test" }],
                  formats: [{ name: "CD", qty: "1", descriptions: ["Album"] }],
                },
              },
            ]
          : [
              {
                id: 5001,
                date_added: "2026-12-10T00:00:00Z",
                basic_information: {
                  id: 5001,
                  title: "Dummy (Reissue)",
                  year: 1994,
                  cover_image: "https://i.discogs.com/cover-a.png",
                  artists: [{ name: "Portishead" }],
                  labels: [{ name: "Go! Beat", catno: "828 522-1" }],
                  formats: [{ name: "Vinyl", qty: "1", descriptions: ["LP", "Reissue"] }],
                  genres: ["Electronic"],
                  styles: ["Trip Hop"],
                },
              },
            ];
      return new Response(
        JSON.stringify({
          pagination: { page: 1, pages: 1, per_page: 100, items: releases.length },
          releases,
        }),
        { status: 200, headers: { "content-type": "application/json", "x-discogs-ratelimit-remaining": "50" } },
      );
    }
    if (url === "https://i.discogs.com/cover-a.png") {
      return new Response(new Uint8Array(imgA), { status: 200, headers: { "content-type": "image/png" } });
    }
    if (url === "https://i.discogs.com/cover-b.png") {
      return new Response(new Uint8Array(imgB), { status: 200, headers: { "content-type": "image/png" } });
    }
    return new Response("Not found", { status: 404 });
  }) as typeof fetch;

  const { app, close } = await createApp({
    dataDir,
    passcode: "secret-pass",
    clientDist,
    discogsUsername: "isaacoliva",
    discogsToken: "test-token",
    discogsFetch: mockFetch,
    discogsAutoSync: false,
  });

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    // /vinyls and /vinyls/ serve the SPA cleanly
    for (const route of ["/vinyls", "/vinyls/"]) {
      const spaRes = await fetch(`${base}${route}`);
      assert.equal(spaRes.status, 200);
      assert.ok((await spaRes.text()).includes("MEDIA_SHELF_SPA"));
    }

    // Status works without auth
    const status0 = (await (await fetch(`${base}/api/discogs/status`)).json()) as {
      configured: boolean;
      username: string;
      vinylCount: number;
    };
    assert.equal(status0.configured, true);
    assert.equal(status0.username, "isaacoliva");
    assert.equal(status0.vinylCount, 0);

    // Sync requires passcode
    const lockedRes = await fetch(`${base}/api/discogs/sync`, { method: "POST" });
    assert.equal(lockedRes.status, 401);

    // Unlock
    const unlockRes = await fetch(`${base}/api/auth/unlock`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode: "secret-pass" }),
    });
    assert.equal(unlockRes.status, 200);
    const cookie = unlockRes.headers.get("set-cookie")?.split(";")[0] || "";
    assert.ok(cookie);

    // Round 1 sync: adds 2 vinyls, skips 1 CD, caches 2 covers locally
    const sync1 = (await (
      await fetch(`${base}/api/discogs/sync`, { method: "POST", headers: { cookie } })
    ).json()) as { added: number; updated: number; removed: number; skippedNonVinyl: number; coversDownloaded: number };
    assert.equal(sync1.added, 2);
    assert.equal(sync1.skippedNonVinyl, 1);
    assert.equal(sync1.coversDownloaded, 2);

    const media1 = (await (await fetch(`${base}/api/media`)).json()) as {
      items: { title: string; source?: string | null; coverFront: string | null }[];
    };
    const discogsItems1 = media1.items.filter((i) => i.source === "discogs");
    assert.equal(discogsItems1.length, 2);
    assert.ok(discogsItems1[0]?.coverFront?.startsWith("/media/files/"));
    const coverRes = await fetch(`${base}${discogsItems1[0]!.coverFront}`);
    assert.equal(coverRes.status, 200);

    // Round 2 sync: updates Dummy, removes Underworld, keeps gear/samples intact
    round = 2;
    const sync2 = (await (
      await fetch(`${base}/api/discogs/sync`, { method: "POST", headers: { cookie } })
    ).json()) as { added: number; updated: number; removed: number; coversDownloaded: number };
    assert.equal(sync2.added, 0);
    assert.equal(sync2.updated, 1);
    assert.equal(sync2.removed, 1);
    assert.equal(sync2.coversDownloaded, 0);

    const status2 = (await (await fetch(`${base}/api/discogs/status`)).json()) as {
      vinylCount: number;
      lastSyncedAt: string | null;
      lastError: string | null;
    };
    assert.equal(status2.vinylCount, 1);
    assert.ok(status2.lastSyncedAt);
    assert.equal(status2.lastError, null);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    close();
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(clientDist, { recursive: true, force: true });
  }
});
