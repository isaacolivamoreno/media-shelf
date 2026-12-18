import { lookup } from "node:dns/promises";
import { HttpError } from "./http.ts";

export const USER_AGENT = "MediaShelf/1.0 (self-hosted personal media catalog)";

const MAX_BYTES = 15 * 1024 * 1024;

export function isPrivateAddress(input: string): boolean {
  const value = input.toLowerCase().replace(/^\[|\]$/g, "");
  if (value === "localhost" || value.endsWith(".localhost") || value.endsWith(".local")) return true;
  if (value.includes(":")) {
    if (value === "::" || value === "::1") return true;
    if (value.startsWith("fe80:") || value.startsWith("fc") || value.startsWith("fd")) return true;
    const mapped = value.match(/(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped && mapped[1]) return isPrivateAddress(mapped[1]);
    return false;
  }
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  const nums = parts.map((part) => Number(part));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const a = nums[0] ?? 0;
  const b = nums[1] ?? 0;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export async function assertPublicUrl(raw: string, allowHosts?: RegExp[]): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, "That URL is not valid.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new HttpError(400, "Only http and https image links are supported.");
  }
  if (url.username || url.password) throw new HttpError(400, "That URL is not allowed.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || isPrivateAddress(host)) throw new HttpError(400, "That URL is not allowed.");
  if (allowHosts && !allowHosts.some((pattern) => pattern.test(host))) {
    throw new HttpError(400, "That image host is not allowed.");
  }
  let records: { address: string }[] = [];
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new HttpError(400, "Could not resolve that image host.");
  }
  if (records.length === 0) throw new HttpError(400, "Could not resolve that image host.");
  for (const record of records) {
    if (isPrivateAddress(record.address)) throw new HttpError(400, "That URL is not allowed.");
  }
  return url;
}

export async function downloadPublic(
  rawUrl: string,
  options?: { allowHosts?: RegExp[]; maxBytes?: number },
): Promise<{ buffer: Buffer; contentType: string }> {
  const maxBytes = options?.maxBytes ?? MAX_BYTES;
  let current = rawUrl;
  for (let hop = 0; hop < 4; hop += 1) {
    await assertPublicUrl(current, options?.allowHosts);
    const response = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
      },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new HttpError(400, "The image link redirected nowhere.");
      current = new URL(location, current).href;
      continue;
    }
    if (!response.ok) throw new HttpError(400, "Could not download that image.");
    const length = Number(response.headers.get("content-length") || 0);
    if (length > maxBytes) throw new HttpError(400, "That image is too large (max 15 MB).");
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > maxBytes) throw new HttpError(400, "That image is too large (max 15 MB).");
    const contentType = (response.headers.get("content-type") || "application/octet-stream").split(";")[0]?.trim() || "application/octet-stream";
    return { buffer, contentType };
  }
  throw new HttpError(400, "That image link redirected too many times.");
}
