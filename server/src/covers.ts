import type { CoverHit, MediaType } from "../../shared/types.ts";
import { HttpError } from "./http.ts";
import { USER_AGENT } from "./remote.ts";

export const PROXY_HOSTS: RegExp[] = [
  /(^|\.)mzstatic\.com$/i,
  /(^|\.)apple\.com$/i,
  /^coverartarchive\.org$/i,
  /(^|\.)archive\.org$/i,
];

const buckets = new Map<string, number[]>();

export function allowRate(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (buckets.get(key) || []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  return true;
}

async function fetchJson(url: string, timeoutMs: number): Promise<unknown> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function artwork(url: string, size: number): string {
  return url.replace(/\/\d+x\d+bb(?=\.)/, `/${size}x${size}bb`);
}

async function searchItunes(term: string, media: string, entity: string): Promise<CoverHit[]> {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("term", term);
  url.searchParams.set("media", media);
  url.searchParams.set("entity", entity);
  url.searchParams.set("limit", "12");
  url.searchParams.set("country", "US");
  const data = (await fetchJson(url.href, 7000)) as { results?: Record<string, unknown>[] };
  const results = Array.isArray(data.results) ? data.results : [];
  const hits: CoverHit[] = [];
  for (const result of results) {
    const art = String(result.artworkUrl100 || "");
    if (!art.startsWith("http")) continue;
    const year = Number(String(result.releaseDate || "").slice(0, 4));
    const title = String(result.trackName || result.collectionName || "").trim();
    if (!title) continue;
    hits.push({
      id: `itunes-${String(result.trackId || result.collectionId || art)}`,
      title: title.slice(0, 180),
      creator: String(result.artistName || "").slice(0, 180),
      year: Number.isInteger(year) && year > 1800 ? year : null,
      source: "itunes",
      imageUrl: artwork(art, 600),
      thumbUrl: artwork(art, 200),
    });
  }
  return hits;
}

async function searchCoverArtArchive(term: string): Promise<CoverHit[]> {
  const url = new URL("https://musicbrainz.org/ws/2/release/");
  url.searchParams.set("query", term);
  url.searchParams.set("fmt", "json");
  url.searchParams.set("limit", "5");
  const data = (await fetchJson(url.href, 7000)) as { releases?: Record<string, unknown>[] };
  const releases = Array.isArray(data.releases) ? data.releases.slice(0, 4) : [];
  const found = await Promise.all(
    releases.map(async (release) => {
      const id = String(release.id || "");
      if (!id) return null;
      try {
        const art = (await fetchJson(`https://coverartarchive.org/release/${id}`, 5000)) as {
          images?: { front?: boolean; image?: string; thumbnails?: { large?: string; small?: string } }[];
        };
        const images = Array.isArray(art.images) ? art.images : [];
        const front = images.find((image) => image.front) || images[0];
        if (!front?.image) return null;
        const credit = release["artist-credit"];
        let creator = "";
        if (Array.isArray(credit) && credit[0] && typeof credit[0] === "object") {
          const entry = credit[0] as { name?: string; artist?: { name?: string } };
          creator = entry.name || entry.artist?.name || "";
        }
        const year = Number(String(release.date || "").slice(0, 4));
        const title = String(release.title || "").trim();
        if (!title) return null;
        const hit: CoverHit = {
          id: `caa-${id}`,
          title: title.slice(0, 180),
          creator: creator.slice(0, 180),
          year: Number.isInteger(year) && year > 1800 ? year : null,
          source: "coverartarchive",
          imageUrl: String(front.image),
          thumbUrl: String(front.thumbnails?.large || front.thumbnails?.small || front.image),
        };
        return hit;
      } catch {
        return null;
      }
    }),
  );
  return found.filter((hit): hit is CoverHit => Boolean(hit));
}

function dedupe(hits: CoverHit[]): CoverHit[] {
  const seen = new Set<string>();
  const out: CoverHit[] = [];
  for (const hit of hits) {
    const key = `${hit.source}|${hit.title.toLowerCase()}|${hit.creator.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(hit);
  }
  return out;
}

export async function searchCovers(query: string, type: MediaType | "all" | string): Promise<CoverHit[]> {
  const q = query.trim().slice(0, 200);
  if (!q) throw new HttpError(400, "Type a title or artist to search.");
  const jobs: Promise<CoverHit[]>[] = [];
  if (type === "movie") {
    jobs.push(searchItunes(q, "movie", "movie"));
  } else if (type === "other") {
    jobs.push(searchItunes(q, "ebook", "ebook"));
    jobs.push(searchItunes(q, "music", "album"));
    jobs.push(searchItunes(q, "movie", "movie"));
  } else {
    jobs.push(searchItunes(q, "music", "album"));
    jobs.push(searchCoverArtArchive(q));
  }
  const settled = await Promise.allSettled(jobs);
  const hits: CoverHit[] = [];
  let failures = 0;
  for (const result of settled) {
    if (result.status === "fulfilled") hits.push(...result.value);
    else failures += 1;
  }
  const deduped = dedupe(hits).slice(0, 18);
  if (deduped.length === 0 && failures === jobs.length) {
    throw new HttpError(502, "Cover search is unavailable right now. You can still upload or paste an image.");
  }
  return deduped;
}
