import { HttpError } from "./http.ts";
import { USER_AGENT } from "./remote.ts";

const PREVIEW_HOSTS = [/(^|\.)itunes\.apple\.com$/i, /(^|\.)apple\.com$/i, /(^|\.)mzstatic\.com$/i];

export function allowedPreviewUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    if (!PREVIEW_HOSTS.some((host) => host.test(url.hostname))) return null;
    return url;
  } catch {
    return null;
  }
}

export async function findPreview(query: string): Promise<{ title: string; artist: string; previewUrl: string } | null> {
  const term = query.trim().slice(0, 180);
  if (!term) return null;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { results?: { trackName?: string; artistName?: string; previewUrl?: string }[] };
  const hit = body.results?.[0];
  if (!hit?.previewUrl || !allowedPreviewUrl(hit.previewUrl)) return null;
  return {
    title: hit.trackName || term,
    artist: hit.artistName || "",
    previewUrl: hit.previewUrl,
  };
}

export async function streamPreview(previewUrl: string, range: string | undefined, res: import("express").Response) {
  const target = allowedPreviewUrl(previewUrl);
  if (!target) throw new HttpError(400, "That preview is not available.");
  const headers: Record<string, string> = { "User-Agent": USER_AGENT };
  if (range) headers.Range = range;
  const upstream = await fetch(target, { headers, signal: AbortSignal.timeout(15000), redirect: "follow" });
  if (!upstream.ok && upstream.status !== 206) throw new HttpError(502, "The preview could not be loaded.");
  res.status(upstream.status);
  const type = upstream.headers.get("content-type") || "audio/mp4";
  res.setHeader("Content-Type", type);
  res.setHeader("Accept-Ranges", "bytes");
  const length = upstream.headers.get("content-length");
  if (length) res.setHeader("Content-Length", length);
  const contentRange = upstream.headers.get("content-range");
  if (contentRange) res.setHeader("Content-Range", contentRange);
  const buffer = Buffer.from(await upstream.arrayBuffer());
  res.end(buffer);
}
