import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import sharp from "sharp";
import {
  SESSION_MS,
  clearSessionCookie,
  hashToken,
  isSecureRequest,
  readCookie,
  safeEqual,
  sessionCookie,
  SESSION_COOKIE,
} from "./auth.ts";
import { allowRate, PROXY_HOSTS, searchCovers } from "./covers.ts";
import {
  deleteExpiredSessions,
  deleteSession,
  deleteWishlistClaim,
  getWishlistClaim,
  hasSession,
  insertSession,
  insertWishlistClaim,
  insertWishlistItem,
  deleteWishlistItem,
  listWishlistItems,
  listWishlistClaims,
  type WishlistItemRow,
  openDatabase,
} from "./db.ts";
import { HttpError, asyncRoute, clip } from "./http.ts";
import { cleanupStaleImports, ensureUploads, safeStoredName } from "./images.ts";
import { downloadPublic } from "./remote.ts";
import { previewWishlistUrl } from "./wishlist-preview.ts";
import { DiscogsSyncManager } from "./discogs.ts";
import { inspectRoot, listTracks, rescanLibrary, streamMovie, streamTrack } from "./library.ts";
import { findPreview, streamPreview } from "./preview.ts";
import {
  createItem,
  deleteItem,
  deleteSamples,
  getItem,
  importCover,
  listItems,
  parseFields,
  replaceCover,
  ensureGearCatalog,
  restoreSamples,
  seedIfEmpty,
  updateItem,
  type CoverSource,
  type Ctx,
} from "./service.ts";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 4 },
});

function clientAddress(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0]?.trim() || "local";
  return req.ip || "local";
}

function coverSource(body: Record<string, unknown>, file: Express.Multer.File | undefined, prefix: string): CoverSource {
  return {
    file: file ? { buffer: file.buffer } : null,
    ref: clip(body[`${prefix}Ref`], 80),
    url: clip(body[`${prefix}Url`], 2000),
    clear: body[`${prefix}Clear`] === "1" || body[`${prefix}Clear`] === "true",
  };
}

function bodyOf(req: Request): Record<string, unknown> {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  return {};
}

export async function createApp(options: {
  dataDir: string;
  passcode?: string;
  clientDist?: string | null;
  musicDir?: string | null;
  moviesDir?: string | null;
  discogsUsername?: string;
  discogsToken?: string;
  discogsSyncIntervalMinutes?: number;
  discogsFetch?: typeof fetch;
  discogsAutoSync?: boolean;
}): Promise<{ app: express.Express; close: () => void }> {
  const passcode = (options.passcode || "").trim();
  const uploads = ensureUploads(options.dataDir);
  const db = openDatabase(path.join(options.dataDir, "shelf.sqlite"));
  const ctx: Ctx = {
    db,
    uploads,
    musicDir: options.musicDir ?? null,
    moviesDir: options.moviesDir ?? null,
  };
  cleanupStaleImports(uploads);
  const seeded = await seedIfEmpty(ctx);
  await ensureGearCatalog(ctx);

  const discogs = new DiscogsSyncManager(ctx, {
    username: options.discogsUsername || "isaacoliva",
    token: options.discogsToken || "",
    intervalMinutes: options.discogsSyncIntervalMinutes ?? 360,
    fetchImpl: options.discogsFetch,
  });

  const timers: ReturnType<typeof setTimeout>[] = [];
  if (discogs.isConfigured() && options.discogsAutoSync !== false) {
    const intervalMinutes = Math.max(5, Number(options.discogsSyncIntervalMinutes || 360));
    const startupTimer = setTimeout(() => {
      discogs.sync().catch((err) => {
        console.error("Discogs startup sync failed:", err instanceof Error ? err.message : err);
      });
    }, 1500);
    startupTimer.unref();
    timers.push(startupTimer);

    const periodicTimer = setInterval(() => {
      discogs.sync().catch((err) => {
        console.error("Discogs scheduled sync failed:", err instanceof Error ? err.message : err);
      });
    }, intervalMinutes * 60_000);
    periodicTimer.unref();
    timers.push(periodicTimer);
  }

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    next();
  });
  app.use(express.json({ limit: "1mb" }));
  // API answers describe the live catalog, so never let a browser or proxy reuse an old one.
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  function unlocked(req: Request): boolean {
    if (!passcode) return true;
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    if (!token) return false;
    deleteExpiredSessions(db, Date.now());
    return hasSession(db, hashToken(token), Date.now());
  }

  function requireWriter(req: Request, res: Response, next: NextFunction) {
    if (unlocked(req)) return next();
    res.status(401).json({ error: "Unlock the shelf to change your collection." });
  }

  // The wishlist on isaacoliva.io claims gifts through this API. Only the
  // wishlist routes answer cross-origin requests, and only from Isaac's site
  // (plus local dev servers).
  function wishlistOriginAllowed(origin: string): boolean {
    if (origin === "https://isaacoliva.io" || origin === "https://www.isaacoliva.io") return true;
    return /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin);
  }
  app.use("/api/wishlist", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    res.vary("Origin");
    const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
    if (origin && wishlistOriginAllowed(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Passcode, X-Undo-Token");
      res.setHeader("Access-Control-Max-Age", "600");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  const WISHLIST_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

  function wishlistId(req: Request): string {
    const id = String(req.params.id || "");
    if (!WISHLIST_ID.test(id)) throw new HttpError(400, "That item id is not valid.");
    return id;
  }

  app.get("/api/wishlist/claims", (_req, res) => {
    const claims: Record<string, { claimedAt: string }> = {};
    for (const row of listWishlistClaims(db)) claims[row.item_id] = { claimedAt: row.claimed_at };
    res.json({ claims });
  });

  app.post("/api/wishlist/claims/:id", (req, res) => {
    const id = wishlistId(req);
    const undoToken = randomBytes(24).toString("hex");
    const now = new Date().toISOString();
    if (insertWishlistClaim(db, id, undoToken, now)) {
      res.json({ ok: true, alreadyClaimed: false, id, claimedAt: now, undoToken });
      return;
    }
    const existing = getWishlistClaim(db, id);
    res.json({ ok: true, alreadyClaimed: true, id, claimedAt: existing?.claimed_at ?? now });
  });

  app.delete("/api/wishlist/claims/:id", (req, res) => {
    const id = wishlistId(req);
    const existing = getWishlistClaim(db, id);
    if (!existing) {
      res.json({ ok: true, id, claimed: false });
      return;
    }
    const headerToken = req.headers["x-undo-token"];
    const bodyToken = bodyOf(req).undoToken;
    const givenToken =
      typeof headerToken === "string" && headerToken
        ? headerToken
        : typeof bodyToken === "string"
          ? bodyToken
          : "";
    const givenPasscode = typeof req.headers["x-passcode"] === "string" ? (req.headers["x-passcode"] as string) : "";
    const tokenOk = Boolean(givenToken) && safeEqual(givenToken, existing.undo_token);
    const passcodeOk = Boolean(passcode) && Boolean(givenPasscode) && safeEqual(givenPasscode, passcode);
    if (!tokenOk && !passcodeOk) {
      res.status(403).json({ error: "Only the person who claimed this item can unclaim it." });
      return;
    }
    deleteWishlistClaim(db, id);
    res.json({ ok: true, id, claimed: false });
  });

  // Wishlist admin mode for isaacoliva.io/wishlist. Admin writes always need
  // ADMIN_PASSCODE; when it is not configured, admin mode stays off.
  function requireWishlistAdmin(req: Request, res: Response): boolean {
    if (!passcode) {
      res.status(503).json({ error: "Set ADMIN_PASSCODE in your NAS environment variables to enable wishlist admin mode." });
      return false;
    }
    const given = typeof req.headers["x-passcode"] === "string" ? (req.headers["x-passcode"] as string) : "";
    if (!given || !safeEqual(given, passcode)) {
      res.status(401).json({ error: "Incorrect admin passcode." });
      return false;
    }
    return true;
  }

  const WISHLIST_TIERS = new Set(["u25", "u50", "u100", "o100"]);
  const WISHLIST_CATS = new Set(["clothes", "tech", "coffee", "home", "exp", "books", "outdoors"]);

  function wishlistItemJson(row: WishlistItemRow) {
    return {
      id: row.id,
      tier: row.tier,
      name: row.name,
      store: row.store,
      price: row.price,
      url: row.url,
      imageUrl: row.image_url,
      cat: row.cat,
      why: row.why,
      note: row.note,
      idea: Boolean(row.idea),
      createdAt: row.created_at,
    };
  }

  function optionalHttpUrl(value: unknown, label: string, max: number): string | null {
    const text = clip(value, max);
    if (!text) return null;
    let parsed: URL;
    try {
      parsed = new URL(text);
    } catch {
      throw new HttpError(400, `That ${label} is not a valid link.`);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new HttpError(400, `That ${label} must start with http:// or https://.`);
    }
    return parsed.href.length <= max ? parsed.href : text;
  }

  app.get("/api/wishlist/items", (_req, res) => {
    res.json({ items: listWishlistItems(db).map(wishlistItemJson) });
  });

  app.post("/api/wishlist/admin/verify", (req, res) => {
    if (!requireWishlistAdmin(req, res)) return;
    res.json({ ok: true });
  });

  app.post(
    "/api/wishlist/preview",
    asyncRoute(async (req, res) => {
      if (!requireWishlistAdmin(req, res)) return;
      if (!allowRate("wishlist-preview:" + clientAddress(req), 30, 60_000)) {
        throw new HttpError(429, "Too many link previews. Wait a moment and try again.");
      }
      res.json(await previewWishlistUrl(bodyOf(req).url));
    }),
  );

  app.post("/api/wishlist/items", (req, res) => {
    if (!requireWishlistAdmin(req, res)) return;
    const body = bodyOf(req);
    const tier = clip(body.tier, 10);
    if (!WISHLIST_TIERS.has(tier)) throw new HttpError(400, "Pick a price tier.");
    const cat = clip(body.cat, 20);
    if (!WISHLIST_CATS.has(cat)) throw new HttpError(400, "Pick a category.");
    const name = clip(body.name, 200);
    if (!name) throw new HttpError(400, "Give the item a name.");
    const why = clip(body.why, 600);
    if (!why) throw new HttpError(400, "Add a short note about why you want it.");
    const idea = body.idea === true || body.idea === 1 || body.idea === "1" || body.idea === "true";
    const url = optionalHttpUrl(body.url, "product link", 2000);
    const imageUrl = optionalHttpUrl(body.imageUrl ?? body.image_url, "photo link", 2000);
    const store = clip(body.store, 80) || (idea || !url ? "Idea" : "");
    const price = clip(body.price, 40) || null;
    const note = clip(body.note, 200) || null;
    const row: WishlistItemRow = {
      id: `custom-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`,
      tier,
      name,
      store: store || "Store",
      price,
      url,
      image_url: imageUrl,
      cat,
      why,
      note,
      idea: idea ? 1 : 0,
      created_at: new Date().toISOString(),
    };
    insertWishlistItem(db, row);
    res.status(201).json({ ok: true, item: wishlistItemJson(row) });
  });

  app.delete("/api/wishlist/items/:id", (req, res) => {
    if (!requireWishlistAdmin(req, res)) return;
    const id = wishlistId(req);
    deleteWishlistItem(db, id);
    res.json({ ok: true, id });
  });

  app.get("/api/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    let database = true;
    try {
      db.prepare("SELECT 1").get();
    } catch {
      database = false;
    }
    const library = {
      music: inspectRoot(ctx.musicDir).status,
      movies: inspectRoot(ctx.moviesDir).status,
    };
    res.status(database ? 200 : 503).json({ ok: database, seeded, database: database ? "ok" : "error", library });
  });

  app.get("/api/auth/status", (req, res) => {
    res.json({ authRequired: Boolean(passcode), unlocked: unlocked(req) });
  });

  app.post(
    "/api/auth/unlock",
    asyncRoute(async (req, res) => {
      if (!passcode) {
        res.json({ authRequired: false, unlocked: true });
        return;
      }
      const given = clip(bodyOf(req).passcode, 200);
      if (!given || !safeEqual(given, passcode)) {
        throw new HttpError(401, "That passcode is not right.");
      }
      const token = randomBytes(32).toString("hex");
      insertSession(db, hashToken(token), Date.now() + SESSION_MS);
      res.setHeader("Set-Cookie", sessionCookie(token, isSecureRequest(req)));
      res.json({ authRequired: true, unlocked: true });
    }),
  );

  app.post("/api/auth/lock", (req, res) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    if (token) deleteSession(db, hashToken(token));
    res.setHeader("Set-Cookie", clearSessionCookie(isSecureRequest(req)));
    res.json({ authRequired: Boolean(passcode), unlocked: !passcode });
  });

  app.post(
    "/api/nas/rescan",
    requireWriter,
    asyncRoute(async (_req, res) => {
      res.json(await rescanLibrary(ctx));
    }),
  );

  app.post(
    "/api/music/rescan",
    requireWriter,
    asyncRoute(async (_req, res) => {
      res.json(await rescanLibrary(ctx));
    }),
  );

  app.get("/api/discogs/status", (_req, res) => {
    res.json(discogs.getStatus());
  });

  app.post(
    "/api/discogs/sync",
    requireWriter,
    asyncRoute(async (_req, res) => {
      res.json(await discogs.sync());
    }),
  );

  app.get("/api/music/tracks", (req, res) => {
    const mediaId = typeof req.query.mediaId === "string" ? req.query.mediaId : "";
    res.json({ tracks: listTracks(ctx, mediaId) });
  });

  app.get(
    "/api/music/stream/:trackId",
    asyncRoute(async (req, res) => {
      streamTrack(req, res, ctx, String(req.params.trackId || ""));
    }),
  );

  app.get(
    "/api/movies/stream/:movieId",
    asyncRoute(async (req, res) => {
      streamMovie(req, res, ctx, String(req.params.movieId || ""));
    }),
  );

  app.get(
    "/api/music/preview",
    asyncRoute(async (req, res) => {
      if (!allowRate(`preview:${clientAddress(req)}`, 30, 60_000)) {
        throw new HttpError(429, "Too many preview searches. Wait a moment and try again.");
      }
      const q = typeof req.query.q === "string" ? req.query.q : "";
      if (!q.trim()) throw new HttpError(400, "Name a record to preview.");
      const hit = await findPreview(q);
      if (!hit) {
        res.json({ available: false });
        return;
      }
      res.json({
        available: true,
        title: hit.title,
        artist: hit.artist,
        streamUrl: `/api/music/preview-audio?url=${encodeURIComponent(hit.previewUrl)}`,
      });
    }),
  );

  app.get(
    "/api/music/preview-audio",
    asyncRoute(async (req, res) => {
      const target = typeof req.query.url === "string" ? req.query.url : "";
      await streamPreview(target, typeof req.headers.range === "string" ? req.headers.range : undefined, res);
    }),
  );

  app.get("/api/media", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const type = typeof req.query.type === "string" ? req.query.type : "";
    res.json({ items: listItems(ctx, { q, type }) });
  });

  app.get(
    "/api/covers/search",
    requireWriter,
    asyncRoute(async (req, res) => {
      if (!allowRate(`search:${clientAddress(req)}`, 30, 60_000)) {
        throw new HttpError(429, "Too many cover searches. Wait a moment and try again.");
      }
      const q = typeof req.query.q === "string" ? req.query.q : "";
      const type = typeof req.query.type === "string" ? req.query.type : "all";
      const results = await searchCovers(q, type);
      res.json({ results });
    }),
  );

  app.get(
    "/api/covers/proxy",
    requireWriter,
    asyncRoute(async (req, res) => {
      if (!allowRate(`proxy:${clientAddress(req)}`, 120, 60_000)) {
        throw new HttpError(429, "Too many image requests. Wait a moment and try again.");
      }
      const target = typeof req.query.url === "string" ? req.query.url : "";
      const downloaded = await downloadPublic(target, { allowHosts: PROXY_HOSTS, maxBytes: 8 * 1024 * 1024 });
      try {
        await sharp(downloaded.buffer, { failOn: "none", limitInputPixels: 40_000_000 }).metadata();
      } catch {
        throw new HttpError(400, "That link did not return an image.");
      }
      const type = downloaded.contentType.startsWith("image/") ? downloaded.contentType : "image/jpeg";
      res.setHeader("Content-Type", type);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(downloaded.buffer);
    }),
  );

  app.post(
    "/api/covers/import",
    requireWriter,
    upload.single("file"),
    asyncRoute(async (req, res) => {
      const body = bodyOf(req);
      let buffer: Buffer | null = req.file?.buffer ?? null;
      if (!buffer && clip(body.url, 2000)) {
        const downloaded = await downloadPublic(clip(body.url, 2000));
        buffer = downloaded.buffer;
      }
      if (!buffer) throw new HttpError(400, "Add an image file or an image URL.");
      const saved = await importCover(ctx, buffer);
      res.status(201).json(saved);
    }),
  );

  app.delete(
    "/api/media/samples",
    requireWriter,
    asyncRoute(async (_req, res) => {
      const deleted = deleteSamples(ctx);
      res.json({ deleted });
    }),
  );

  app.post(
    "/api/media/samples/restore",
    requireWriter,
    asyncRoute(async (_req, res) => {
      const items = await restoreSamples(ctx);
      res.json({ items });
    }),
  );

  app.get(
    "/api/media/:id",
    asyncRoute(async (req, res) => {
      res.json({ item: getItem(ctx, String(req.params.id)) });
    }),
  );

  const mediaUpload = upload.fields([
    { name: "coverFront", maxCount: 1 },
    { name: "coverBack", maxCount: 1 },
  ]);

  app.post(
    "/api/media",
    requireWriter,
    mediaUpload,
    asyncRoute(async (req, res) => {
      const body = bodyOf(req);
      const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
      const item = await createItem(ctx, parseFields(body), {
        front: coverSource(body, files.coverFront?.[0], "coverFront"),
        back: coverSource(body, files.coverBack?.[0], "coverBack"),
      });
      res.status(201).json({ item });
    }),
  );

  app.patch(
    "/api/media/:id",
    requireWriter,
    mediaUpload,
    asyncRoute(async (req, res) => {
      const body = bodyOf(req);
      const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
      const item = await updateItem(ctx, String(req.params.id), parseFields(body), {
        front: coverSource(body, files.coverFront?.[0], "coverFront"),
        back: coverSource(body, files.coverBack?.[0], "coverBack"),
      });
      res.json({ item });
    }),
  );

  app.post(
    "/api/media/:id/cover",
    requireWriter,
    upload.single("file"),
    asyncRoute(async (req, res) => {
      const body = bodyOf(req);
      const slot = clip(body.slot, 10) === "back" ? "back" : "front";
      const item = await replaceCover(ctx, String(req.params.id), slot, {
        file: req.file ? { buffer: req.file.buffer } : null,
        ref: clip(body.ref, 80),
        url: clip(body.url, 2000),
      });
      res.json({ item });
    }),
  );

  app.delete(
    "/api/media/:id",
    requireWriter,
    asyncRoute(async (req, res) => {
      deleteItem(ctx, String(req.params.id));
      res.json({ ok: true });
    }),
  );

  app.get("/media/files/:name", (req, res) => {
    const name = safeStoredName(path.basename(String(req.params.name || "")));
    if (!name) {
      res.status(404).end();
      return;
    }
    const file = path.join(uploads, name);
    if (!file.startsWith(uploads) || !fs.existsSync(file)) {
      res.status(404).end();
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.type("webp");
    res.sendFile(file);
  });

  if (options.clientDist && fs.existsSync(path.join(options.clientDist, "index.html"))) {
    const dist = path.resolve(options.clientDist);
    const assetsDir = path.join(dist, "assets") + path.sep;
    // Hashed build files under /assets never change name without changing
    // content, so they can be cached for a year. Everything else, including
    // index.html, must be revalidated so a rebuilt container is picked up.
    app.use(
      express.static(dist, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.startsWith(assetsDir)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      }),
    );
    const sendIndex = (res: Response) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(dist, "index.html"), {
        cacheControl: false,
        headers: { "Cache-Control": "no-cache" },
      });
    };
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path.startsWith("/api") || req.path.startsWith("/media")) return next();
      // A missing hashed asset must be a 404, not the HTML page. Returning HTML
      // for an old /assets/*.js makes the browser fail to run the app after a
      // redeploy, and a cached HTML answer for a script URL makes it worse.
      if (req.path === "/assets" || req.path.startsWith("/assets/")) {
        res.status(404).setHeader("Cache-Control", "no-store").type("text/plain").send("Not found.");
        return;
      }
      // Other requests for a file name that does not exist are 404 too.
      if (path.extname(req.path)) {
        res.status(404).setHeader("Cache-Control", "no-store").type("text/plain").send("Not found.");
        return;
      }
      sendIndex(res);
    });
  }

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "Image is too large (max 15 MB)." : "Could not read that upload.";
      res.status(400).json({ error: message });
      return;
    }
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: "Request body was not valid JSON." });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong on the shelf." });
  });

  return {
    app,
    close: () => {
      for (const timer of timers) clearTimeout(timer);
      db.close();
    },
  };
}
