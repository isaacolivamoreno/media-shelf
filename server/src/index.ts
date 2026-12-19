import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { inspectRoot } from "./library.ts";

function hereDir(): string {
  if (typeof __dirname === "string" && __dirname) return __dirname;
  return path.dirname(fileURLToPath(import.meta.url));
}

const repoRoot = path.resolve(hereDir(), "../..");

function loadEnvFile() {
  const file = path.join(repoRoot, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key || process.env[key] !== undefined) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvFile();

async function main() {
  const port = Number(process.env.PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error("PORT must be a number from 1 to 65535.");
    process.exit(1);
  }

  const dataDir = path.resolve(process.env.DATA_DIR || path.join(repoRoot, "data"));
  const passcode = process.env.ADMIN_PASSCODE || "";
  const clientDist = path.join(repoRoot, "client/dist");
  const musicDir = process.env.MUSIC_DIR || "";
  const moviesDir = process.env.MOVIES_DIR || "";
  if (!fs.existsSync(path.join(clientDist, "index.html"))) {
    console.warn(`No built site found at ${clientDist}. Only the API will be served. Run npm run build.`);
  }
  const discogsUsername = process.env.DISCOGS_USERNAME || "isaacoliva";
  const discogsToken = process.env.DISCOGS_TOKEN || "";
  const discogsSyncIntervalMinutes = Number(process.env.DISCOGS_SYNC_INTERVAL_MINUTES || 360);
  let created: Awaited<ReturnType<typeof createApp>>;
  try {
    created = await createApp({
      dataDir,
      passcode,
      clientDist,
      musicDir,
      moviesDir,
      discogsUsername,
      discogsToken,
      discogsSyncIntervalMinutes: Number.isFinite(discogsSyncIntervalMinutes) ? discogsSyncIntervalMinutes : 360,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`Media Shelf could not start: ${detail}`);
    console.error(`Data directory: ${dataDir}. Make sure it exists and is writable by the container user.`);
    process.exit(1);
  }
  const { app, close } = created;
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`Media Shelf listening on http://0.0.0.0:${port}`);
    console.log(`Data directory: ${dataDir}`);
    for (const [name, dir] of [["MUSIC_DIR", musicDir], ["MOVIES_DIR", moviesDir]] as const) {
      const state = inspectRoot(dir);
      if (state.status === "unset") console.log(`${name}: not set`);
      else if (state.status === "ok") console.log(`${name}: ${state.root}`);
      else console.warn(`${name}: ${path.resolve(dir)} is ${state.status}. Scanning will keep the items already on the shelf.`);
    }
    console.log(
      passcode.trim()
        ? "Passcode protection: on"
        : "Passcode protection: off. Set ADMIN_PASSCODE before sharing this site.",
    );
  });

  function shutdown() {
    server.close(() => {
      close();
      process.exit(0);
    });
    // Browsers and the tunnel keep idle connections open. Close them so a
    // redeploy does not wait for the timeout before the new container starts.
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
  }

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
