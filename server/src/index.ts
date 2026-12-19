import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";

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
  const discogsUsername = process.env.DISCOGS_USERNAME || "isaacoliva";
  const discogsToken = process.env.DISCOGS_TOKEN || "";
  const discogsSyncIntervalMinutes = Number(process.env.DISCOGS_SYNC_INTERVAL_MINUTES || 360);
  const { app, close } = await createApp({
    dataDir,
    passcode,
    clientDist,
    musicDir,
    moviesDir,
    discogsUsername,
    discogsToken,
    discogsSyncIntervalMinutes: Number.isFinite(discogsSyncIntervalMinutes) ? discogsSyncIntervalMinutes : 360,
  });
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`Media Shelf listening on http://0.0.0.0:${port}`);
    console.log(`Data directory: ${dataDir}`);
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
    setTimeout(() => process.exit(0), 5000).unref();
  }

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
