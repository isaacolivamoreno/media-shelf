import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { createApp } from "../src/app.ts";
import { isPrivateAddress } from "../src/remote.ts";

async function withServer(passcode: string, fn: (base: string) => Promise<void>) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "media-shelf-"));
  const { app, close } = await createApp({ dataDir, passcode, clientDist: null });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    close();
    rmSync(dataDir, { recursive: true, force: true });
  }
}

async function json<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

test("private addresses are refused", () => {
  for (const host of ["127.0.0.1", "10.1.2.3", "192.168.1.9", "172.16.0.4", "169.254.169.254", "localhost", "::1"]) {
    assert.equal(isPrivateAddress(host), true, host);
  }
  assert.equal(isPrivateAddress("coverartarchive.org"), false);
});

test("empty database seeds sample media and owned audio gear", async () => {
  await withServer("", async (base) => {
    const first = await json<{
      items: {
        type: string;
        title: string;
        sample: boolean;
        coverFront: string;
        notes: string;
        format: string;
        customModelId: string | null;
        edition: string;
      }[];
    }>(await fetch(`${base}/api/media`));
    const items = first.items;
    const samples = items.filter((item) => item.sample);
    const gear = items.filter((item) => item.type === "gear");
    assert.equal(items.length, 14);
    assert.equal(samples.length, 4);
    assert.deepEqual(
      samples.map((item) => item.type),
      ["vinyl", "cd", "cassette", "movie"],
    );
    assert.ok(samples.every((item) => item.notes.includes("Sample item") && !item.customModelId));
    assert.equal(gear.length, 10);
    assert.ok(gear.every((item) => item.customModelId && (item.edition === "DJ Setup" || item.edition === "Audio Devices")));
    const booth = gear.find((item) => item.customModelId === "dj-setup-booth");
    assert.equal(booth?.title, "DJ Setup (Full Booth)");
    assert.equal(gear.filter((item) => item.customModelId === "roland-tt-99").length, 1);
    assert.equal(
      items.some((item) => /TT-99/i.test(`${item.title}\n${item.notes}\n${item.format}`)),
      false,
    );
    const expected: Record<string, [number, number]> = {
      vinyl: [1024, 1024],
      cd: [1024, 1024],
      cassette: [1024, 640],
      movie: [800, 1200],
      gear: [1024, 640],
    };
    for (const item of items) {
      const image = await fetch(`${base}${item.coverFront}`);
      assert.equal(image.status, 200);
      assert.match(image.headers.get("content-type") || "", /webp/);
      const meta = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
      assert.deepEqual([meta.width, meta.height], expected[item.type]);
    }
  });
});

test("second boot does not duplicate samples", async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "media-shelf-"));
  try {
    const first = await createApp({ dataDir, passcode: "", clientDist: null });
    first.close();
    const second = await createApp({ dataDir, passcode: "", clientDist: null });
    const server = second.app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const port = (server.address() as AddressInfo).port;
    const body = await json<{ items: unknown[] }>(await fetch(`http://127.0.0.1:${port}/api/media`));
    assert.equal(body.items.length, 14);
    await new Promise((resolve) => server.close(resolve));
    second.close();
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test("create, persist, edit, replace cover, and delete", async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "media-shelf-"));
  const png = await sharp({
    create: { width: 120, height: 80, channels: 3, background: { r: 220, g: 20, b: 40 } },
  })
    .png()
    .toBuffer();
  const blue = await sharp({
    create: { width: 90, height: 140, channels: 3, background: { r: 20, g: 60, b: 200 } },
  })
    .png()
    .toBuffer();
  try {
    const open = async () => {
      const created = await createApp({ dataDir, passcode: "", clientDist: null });
      const server = created.app.listen(0, "127.0.0.1");
      await once(server, "listening");
      const port = (server.address() as AddressInfo).port;
      return {
        base: `http://127.0.0.1:${port}`,
        close: async () => {
          await new Promise((resolve) => server.close(resolve));
          created.close();
        },
      };
    };

    const first = await open();
    try {
    const form = new FormData();
    form.set("type", "movie");
    form.set("format", "DVD");
    form.set("title", "Red Window");
    form.set("creator", "Sam Reel");
    form.set("year", "1999");
    form.set("tags", "Drama, Test");
    form.set("edition", "Widescreen");
    form.set("notes", "Kept on the top shelf.");
    form.set("link", "https://example.com/red-window");
    form.append("coverFront", new File([new Uint8Array(png)], "cover.png", { type: "image/png" }));
    const createdRes = await fetch(`${first.base}/api/media`, { method: "POST", body: form });
    const created = await json<{ item?: { id: string; title: string; coverFront: string | null } }>(createdRes);
    assert.equal(createdRes.status, 201);
    assert.equal(created.item?.title, "Red Window");
    const cover = await fetch(`${first.base}${created.item?.coverFront}`);
    const coverBytes = Buffer.from(await cover.arrayBuffer());
    const meta = await sharp(coverBytes).metadata();
    assert.deepEqual([meta.width, meta.height], [800, 1200]);
    const raw = await sharp(coverBytes).raw().toBuffer();
    assert.ok(raw[0]! > 150 && raw[2]! < 80);
    } finally {
      await first.close();
    }

    const second = await open();
    try {
    const listed = await json<{ items: { id: string; title: string }[] }>(await fetch(`${second.base}/api/media`));
    const found = listed.items.find((item) => item.title === "Red Window");
    assert.ok(found);
    const patch = new FormData();
    patch.set("type", "movie");
    patch.set("format", "4K Blu-ray");
    patch.set("title", "Red Window Restored");
    patch.set("creator", "Sam Reel");
    patch.set("year", "1999");
    patch.set("tags", "Drama");
    patch.set("edition", "Widescreen");
    patch.set("notes", "Kept on the top shelf.");
    patch.set("link", "https://example.com/red-window");
    const patched = await json<{ item?: { title: string } }>(
      await fetch(`${second.base}/api/media/${found!.id}`, { method: "PATCH", body: patch }),
    );
    assert.equal(patched.item?.title, "Red Window Restored");

    const replace = new FormData();
    replace.set("slot", "front");
    replace.append("file", new File([new Uint8Array(blue)], "blue.png", { type: "image/png" }));
    const replaced = await json<{ item?: { coverFront: string | null } }>(
      await fetch(`${second.base}/api/media/${found!.id}/cover`, { method: "POST", body: replace }),
    );
    const nextCover = await fetch(`${second.base}${replaced.item?.coverFront}`);
    const nextRaw = await sharp(Buffer.from(await nextCover.arrayBuffer())).raw().toBuffer();
    assert.ok(nextRaw[2]! > 150 && nextRaw[0]! < 80);

    const removed = await fetch(`${second.base}/api/media/${found!.id}`, { method: "DELETE" });
    assert.equal(removed.status, 200);
    const after = await json<{ items: { title: string }[] }>(await fetch(`${second.base}/api/media`));
    assert.equal(
      after.items.some((item) => item.title === "Red Window Restored"),
      false,
    );
    } finally {
      await second.close();
    }
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test("passcode protects writes and leaves browsing open", async () => {
  await withServer("shelf-secret", async (base) => {
    const openRead = await fetch(`${base}/api/media`);
    assert.equal(openRead.status, 200);
    const blocked = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "cd", title: "Nope" }),
    });
    assert.equal(blocked.status, 401);

    const wrong = await fetch(`${base}/api/auth/unlock`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode: "nope" }),
    });
    assert.equal(wrong.status, 401);

    const unlocked = await fetch(`${base}/api/auth/unlock`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode: "shelf-secret" }),
    });
    assert.equal(unlocked.status, 200);
    const cookie = unlocked.headers.getSetCookie()[0]?.split(";")[0] || "";
    assert.match(cookie, /media_shelf_session=/);
    const created = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ type: "cd", title: "Unlocked Disc" }),
    });
    assert.equal(created.status, 201);

    const locked = await fetch(`${base}/api/auth/lock`, { method: "POST", headers: { cookie } });
    assert.equal(locked.status, 200);
    const after = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ type: "cd", title: "Too Late" }),
    });
    assert.equal(after.status, 401);
  });
});

test("rejects bad images, private urls, and empty titles", async () => {
  await withServer("", async (base) => {
    const missing = await fetch(`${base}/api/media`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "vinyl", title: "   " }),
    });
    assert.equal(missing.status, 400);

    const bad = new FormData();
    bad.set("type", "vinyl");
    bad.set("title", "Not An Image");
    bad.append("coverFront", new File([new Uint8Array(Buffer.from("hello"))], "notes.jpg", { type: "image/jpeg" }));
    const rejected = await fetch(`${base}/api/media`, { method: "POST", body: bad });
    assert.equal(rejected.status, 400);

    const sneak = await fetch(`${base}/api/covers/import`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "http://127.0.0.1/secret.jpg" }),
    });
    assert.equal(sneak.status, 400);
    const metadata = await fetch(`${base}/api/covers/import`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "http://169.254.169.254/latest" }),
    });
    assert.equal(metadata.status, 400);

    const search = await fetch(`${base}/api/covers/search?q=`);
    assert.equal(search.status, 400);
  });
});

test("preview search rejects an empty query", async () => {
  await withServer("", async (base) => {
    const missing = await fetch(`${base}/api/music/preview`);
    assert.equal(missing.status, 400);
    const unmatched = await fetch(`${base}/api/music/preview?q=${encodeURIComponent("zzzz-no-such-record-xyz-123")}`);
    assert.equal(unmatched.status, 200);
    const body = (await unmatched.json()) as { available?: boolean; streamUrl?: string };
    if (!body.streamUrl) assert.equal(body.available, false);
    const blocked = await fetch(`${base}/api/music/preview-audio?url=${encodeURIComponent("https://example.com/song.m4a")}`);
    assert.equal(blocked.status, 400);
  });
});

test("sample items can be cleared and restored", async () => {
  await withServer("", async (base) => {
    const removed = await json<{ deleted: number }>(await fetch(`${base}/api/media/samples`, { method: "DELETE" }));
    assert.equal(removed.deleted, 4);
    const empty = await json<{ items: { type: string; customModelId: string | null }[] }>(await fetch(`${base}/api/media`));
    assert.equal(empty.items.length, 10);
    assert.ok(empty.items.every((item) => item.type === "gear" && item.customModelId));
    const restored = await json<{ items: unknown[] }>(await fetch(`${base}/api/media/samples/restore`, { method: "POST" }));
    assert.equal(restored.items.length, 4);
  });
});
