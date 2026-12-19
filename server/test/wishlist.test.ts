import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createApp } from "../src/app.ts";

async function withServer(passcode: string, fn: (base: string) => Promise<void>) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "media-shelf-wishlist-"));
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

function noTokenLeak(body: unknown) {
  const text = JSON.stringify(body);
  assert.equal(/undo/i.test(text), false, `response leaked an undo token: ${text}`);
}

test("wishlist CORS allows isaacoliva.io and answers preflight", async () => {
  await withServer("", async (base) => {
    for (const origin of ["https://isaacoliva.io", "https://www.isaacoliva.io", "http://localhost:4321", "http://127.0.0.1:8080"]) {
      const pre = await fetch(`${base}/api/wishlist/claims`, {
        method: "OPTIONS",
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "DELETE",
          "Access-Control-Request-Headers": "x-undo-token",
        },
      });
      assert.equal(pre.status, 204, origin);
      assert.equal(pre.headers.get("access-control-allow-origin"), origin);
      assert.match(pre.headers.get("access-control-allow-methods") || "", /DELETE/);
      assert.match(pre.headers.get("access-control-allow-headers") || "", /X-Undo-Token/i);
      assert.equal(pre.headers.get("cache-control"), "no-store");
    }
    const get = await fetch(`${base}/api/wishlist/claims`, { headers: { Origin: "https://isaacoliva.io" } });
    assert.equal(get.status, 200);
    assert.equal(get.headers.get("access-control-allow-origin"), "https://isaacoliva.io");
    assert.equal(get.headers.get("cache-control"), "no-store");

    const other = await fetch(`${base}/api/wishlist/claims`, { headers: { Origin: "https://evil.example" } });
    assert.equal(other.headers.get("access-control-allow-origin"), null);

    const shelf = await fetch(`${base}/api/media`, { headers: { Origin: "https://isaacoliva.io" } });
    assert.equal(shelf.headers.get("access-control-allow-origin"), null);
  });
});

test("wishlist claim flow: empty, claim, list without token, duplicate", async () => {
  await withServer("", async (base) => {
    const empty = await json<{ claims: Record<string, unknown> }>(await fetch(`${base}/api/wishlist/claims`));
    assert.deepEqual(empty, { claims: {} });

    const claimRes = await fetch(`${base}/api/wishlist/claims/fellow-carter-infuser`, { method: "POST" });
    assert.equal(claimRes.status, 200);
    const claim = await json<{ ok: boolean; alreadyClaimed: boolean; id: string; claimedAt: string; undoToken: string }>(claimRes);
    assert.equal(claim.ok, true);
    assert.equal(claim.alreadyClaimed, false);
    assert.equal(claim.id, "fellow-carter-infuser");
    assert.ok(!Number.isNaN(Date.parse(claim.claimedAt)));
    assert.match(claim.undoToken, /^[0-9a-f]{48}$/);

    const list = await json<{ claims: Record<string, { claimedAt: string }> }>(await fetch(`${base}/api/wishlist/claims`));
    assert.deepEqual(Object.keys(list.claims), ["fellow-carter-infuser"]);
    assert.equal(list.claims["fellow-carter-infuser"]?.claimedAt, claim.claimedAt);
    noTokenLeak(list);

    const dupRes = await fetch(`${base}/api/wishlist/claims/fellow-carter-infuser`, { method: "POST" });
    assert.equal(dupRes.status, 200);
    const dup = await json<{ alreadyClaimed: boolean; claimedAt: string }>(dupRes);
    assert.equal(dup.alreadyClaimed, true);
    assert.equal(dup.claimedAt, claim.claimedAt);
    noTokenLeak(dup);
  });
});

test("wishlist unclaim needs the undo token or admin passcode", async () => {
  await withServer("shelf-secret", async (base) => {
    const claim = await json<{ undoToken: string }>(
      await fetch(`${base}/api/wishlist/claims/hario`, { method: "POST" }),
    );

    const missing = await fetch(`${base}/api/wishlist/claims/hario`, { method: "DELETE" });
    assert.equal(missing.status, 403);
    assert.deepEqual(await json(missing), { error: "Only the person who claimed this item can unclaim it." });

    const wrong = await fetch(`${base}/api/wishlist/claims/hario`, {
      method: "DELETE",
      headers: { "X-Undo-Token": "0".repeat(48) },
    });
    assert.equal(wrong.status, 403);

    const wrongBody = await fetch(`${base}/api/wishlist/claims/hario`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ undoToken: "nope" }),
    });
    assert.equal(wrongBody.status, 403);

    const wrongPass = await fetch(`${base}/api/wishlist/claims/hario`, {
      method: "DELETE",
      headers: { "X-Passcode": "wrong" },
    });
    assert.equal(wrongPass.status, 403);

    const still = await json<{ claims: Record<string, unknown> }>(await fetch(`${base}/api/wishlist/claims`));
    assert.ok(still.claims.hario);

    const ok = await fetch(`${base}/api/wishlist/claims/hario`, {
      method: "DELETE",
      headers: { "X-Undo-Token": claim.undoToken },
    });
    assert.equal(ok.status, 200);
    assert.deepEqual(await json(ok), { ok: true, id: "hario", claimed: false });
    const after = await json<{ claims: Record<string, unknown> }>(await fetch(`${base}/api/wishlist/claims`));
    assert.deepEqual(after.claims, {});

    // Unclaiming something that is not claimed is a quiet success.
    const again = await fetch(`${base}/api/wishlist/claims/hario`, { method: "DELETE" });
    assert.equal(again.status, 200);
    assert.deepEqual(await json(again), { ok: true, id: "hario", claimed: false });

    // Body token also works.
    const second = await json<{ undoToken: string }>(await fetch(`${base}/api/wishlist/claims/chalk`, { method: "POST" }));
    const bodyOk = await fetch(`${base}/api/wishlist/claims/chalk`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ undoToken: second.undoToken }),
    });
    assert.equal(bodyOk.status, 200);

    // Admin passcode works.
    await fetch(`${base}/api/wishlist/claims/bottle`, { method: "POST" });
    const admin = await fetch(`${base}/api/wishlist/claims/bottle`, {
      method: "DELETE",
      headers: { "X-Passcode": "shelf-secret" },
    });
    assert.equal(admin.status, 200);
    assert.deepEqual(await json(admin), { ok: true, id: "bottle", claimed: false });
  });
});

test("wishlist admin passcode does nothing when no passcode is configured", async () => {
  await withServer("", async (base) => {
    await fetch(`${base}/api/wishlist/claims/bottle`, { method: "POST" });
    const res = await fetch(`${base}/api/wishlist/claims/bottle`, { method: "DELETE", headers: { "X-Passcode": "" } });
    assert.equal(res.status, 403);
  });
});

test("wishlist rejects invalid item ids", async () => {
  await withServer("", async (base) => {
    for (const id of ["-bad", "has.dot", "a".repeat(65), "sp%20ace", "%C3%A9"]) {
      const post = await fetch(`${base}/api/wishlist/claims/${id}`, { method: "POST" });
      assert.equal(post.status, 400, id);
      const del = await fetch(`${base}/api/wishlist/claims/${id}`, { method: "DELETE" });
      assert.equal(del.status, 400, id);
    }
    const list = await json<{ claims: Record<string, unknown> }>(await fetch(`${base}/api/wishlist/claims`));
    assert.deepEqual(list.claims, {});
  });
});
