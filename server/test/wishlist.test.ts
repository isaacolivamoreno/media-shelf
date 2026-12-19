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

test("wishlist admin endpoints stay locked when ADMIN_PASSCODE is unset", async () => {
  await withServer("", async (base) => {
    const calls: [string, string][] = [
      ["POST", "/api/wishlist/admin/verify"],
      ["POST", "/api/wishlist/preview"],
      ["POST", "/api/wishlist/items"],
      ["DELETE", "/api/wishlist/items/custom-abc"],
    ];
    for (const [method, route] of calls) {
      const headerSets: Record<string, string>[] = [{}, { "X-Passcode": "" }, { "X-Passcode": "anything" }];
      for (const headers of headerSets) {
        const res = await fetch(base + route, {
          method,
          headers: { "Content-Type": "application/json", ...headers },
          body: method === "POST" ? JSON.stringify({ url: "https://example.com" }) : undefined,
        });
        assert.equal(res.status, 503, `${method} ${route}`);
        assert.deepEqual(await json(res), {
          error: "Set ADMIN_PASSCODE in your NAS environment variables to enable wishlist admin mode.",
        });
      }
    }
    const list = await json<{ items: unknown[] }>(await fetch(`${base}/api/wishlist/items`));
    assert.deepEqual(list, { items: [] });
  });
});

test("wishlist admin verify needs the right passcode", async () => {
  await withServer("shelf-secret", async (base) => {
    const missing = await fetch(`${base}/api/wishlist/admin/verify`, { method: "POST" });
    assert.equal(missing.status, 401);
    assert.deepEqual(await json(missing), { error: "Incorrect admin passcode." });

    const wrong = await fetch(`${base}/api/wishlist/admin/verify`, { method: "POST", headers: { "X-Passcode": "nope" } });
    assert.equal(wrong.status, 401);

    const ok = await fetch(`${base}/api/wishlist/admin/verify`, {
      method: "POST",
      headers: { "X-Passcode": "shelf-secret", Origin: "https://isaacoliva.io" },
    });
    assert.equal(ok.status, 200);
    assert.deepEqual(await json(ok), { ok: true });
    assert.equal(ok.headers.get("access-control-allow-origin"), "https://isaacoliva.io");

    for (const [method, route] of [["POST", "/api/wishlist/items"], ["POST", "/api/wishlist/preview"], ["DELETE", "/api/wishlist/items/custom-abc"]] as const) {
      const res = await fetch(base + route, { method, headers: { "Content-Type": "application/json" }, body: method === "POST" ? "{}" : undefined });
      assert.equal(res.status, 401, `${method} ${route}`);
    }
  });
});

test("wishlist admin items: create, list newest first, delete with claim", async () => {
  await withServer("shelf-secret", async (base) => {
    const admin = { "Content-Type": "application/json", "X-Passcode": "shelf-secret" };
    const created = await fetch(`${base}/api/wishlist/items`, {
      method: "POST",
      headers: admin,
      body: JSON.stringify({
        tier: "u50",
        cat: "coffee",
        name: "Fellow mug",
        why: "For iced mochas.",
        store: "Fellow",
        price: "$30",
        url: "https://fellowproducts.com/products/carter-everywhere-mug",
        imageUrl: "https://fellowproducts.com/mug.jpg",
        note: "Oatmeal",
      }),
    });
    assert.equal(created.status, 201);
    const body = await json<{ ok: boolean; item: Record<string, unknown> }>(created);
    assert.equal(body.ok, true);
    const id = String(body.item.id);
    assert.match(id, /^custom-[a-z0-9]+-[0-9a-f]{8}$/);
    assert.equal(body.item.name, "Fellow mug");
    assert.equal(body.item.imageUrl, "https://fellowproducts.com/mug.jpg");
    assert.equal(body.item.idea, false);

    const idea = await fetch(`${base}/api/wishlist/items`, {
      method: "POST",
      headers: admin,
      body: JSON.stringify({ tier: "u25", cat: "home", name: "A candle", why: "Cozy.", idea: true }),
    });
    assert.equal(idea.status, 201);
    const ideaBody = await json<{ item: Record<string, unknown> }>(idea);
    assert.equal(ideaBody.item.store, "Idea");
    assert.equal(ideaBody.item.idea, true);
    assert.equal(ideaBody.item.url, null);

    const list = await json<{ items: Record<string, unknown>[] }>(await fetch(`${base}/api/wishlist/items`));
    assert.equal(list.items.length, 2);
    assert.equal(list.items[0]?.id, ideaBody.item.id);
    assert.equal(list.items[1]?.id, id);

    await fetch(`${base}/api/wishlist/claims/${id}`, { method: "POST" });
    const del = await fetch(`${base}/api/wishlist/items/${id}`, { method: "DELETE", headers: { "X-Passcode": "shelf-secret" } });
    assert.equal(del.status, 200);
    assert.deepEqual(await json(del), { ok: true, id });
    const after = await json<{ items: Record<string, unknown>[] }>(await fetch(`${base}/api/wishlist/items`));
    assert.deepEqual(after.items.map((x) => x.id), [ideaBody.item.id]);
    const claims = await json<{ claims: Record<string, unknown> }>(await fetch(`${base}/api/wishlist/claims`));
    assert.equal(claims.claims[id], undefined);
  });
});

test("wishlist admin rejects invalid tier, category, and links", async () => {
  await withServer("shelf-secret", async (base) => {
    const admin = { "Content-Type": "application/json", "X-Passcode": "shelf-secret" };
    const good = { tier: "u25", cat: "tech", name: "Cable", why: "For travel." };
    const bad = [
      { ...good, tier: "u10" },
      { ...good, tier: "" },
      { ...good, cat: "games" },
      { ...good, name: "" },
      { ...good, why: "" },
      { ...good, url: "javascript:alert(1)" },
      { ...good, url: "not a url" },
      { ...good, imageUrl: "data:image/png;base64,AAAA" },
      { ...good, imageUrl: "ftp://example.com/a.png" },
    ];
    for (const payload of bad) {
      const res = await fetch(`${base}/api/wishlist/items`, { method: "POST", headers: admin, body: JSON.stringify(payload) });
      assert.equal(res.status, 400, JSON.stringify(payload));
    }
    const list = await json<{ items: unknown[] }>(await fetch(`${base}/api/wishlist/items`));
    assert.deepEqual(list.items, []);
  });
});

test("wishlist preview refuses private and localhost links", async () => {
  await withServer("shelf-secret", async (base) => {
    for (const url of [
      "http://localhost:8080/admin",
      "http://127.0.0.1/",
      "http://192.168.1.1/",
      "http://10.0.0.5/",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "file:///etc/passwd",
      "http://user:pw@example.com/",
    ]) {
      const res = await fetch(`${base}/api/wishlist/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Passcode": "shelf-secret" },
        body: JSON.stringify({ url }),
      });
      assert.equal(res.status, 400, url);
    }
  });
});

test("wishlist preview parser reads OpenGraph, meta price, and JSON-LD", async () => {
  const { parseProductHtml } = await import("../src/wishlist-preview.ts");
  const og = parseProductHtml(
    `<html><head><title>Fallback</title>
     <meta property="og:title" content="Carter Mug &amp; Lid">
     <meta property="og:site_name" content="Fellow">
     <meta property="og:image" content="/img/mug.jpg">
     <meta property="product:price:amount" content="30.00">
     <meta property="product:price:currency" content="USD"></head></html>`,
    "https://fellowproducts.com/products/mug",
  );
  assert.deepEqual(og, {
    name: "Carter Mug & Lid",
    store: "Fellow",
    price: "$30",
    imageUrl: "https://fellowproducts.com/img/mug.jpg",
    url: "https://fellowproducts.com/products/mug",
  });
  const ld = parseProductHtml(
    `<html><head><title>Shop | Kettle</title><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"Kettle","image":["https://cdn.example.com/k.jpg"],"offers":{"@type":"Offer","price":"79.95","priceCurrency":"USD"}}]}</script></head></html>`,
    "https://www.example.com/kettle",
  );
  assert.equal(ld.name, "Kettle");
  assert.equal(ld.store, "Example");
  assert.equal(ld.price, "$79.95");
  assert.equal(ld.imageUrl, "https://cdn.example.com/k.jpg");
});
