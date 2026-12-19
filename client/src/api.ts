import type { AuthStatus, CoverHit, DiscogsStatus, DiscogsSyncResult, LibraryScanResult, LibraryTrack, MediaItem, MediaType } from "../../shared/types";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "Can't reach the shelf right now.");
  }
  const text = await response.text();
  const data = text ? (JSON.parse(text) as { error?: string }) : {};
  if (!response.ok) throw new ApiError(response.status, data.error || "Something went wrong.");
  return data as T;
}

export const api = {
  health: () => request<{ ok: boolean }>("/api/health"),
  auth: () => request<AuthStatus>("/api/auth/status"),
  unlock: (passcode: string) =>
    request<AuthStatus>("/api/auth/unlock", {
      method: "POST",
      body: JSON.stringify({ passcode }),
    }),
  lock: () => request<AuthStatus>("/api/auth/lock", { method: "POST" }),
  media: (params?: { q?: string; type?: string }) => {
    const search = new URLSearchParams();
    if (params?.q) search.set("q", params.q);
    if (params?.type) search.set("type", params.type);
    const qs = search.toString();
    return request<{ items: MediaItem[] }>(`/api/media${qs ? `?${qs}` : ""}`);
  },
  create: (body: FormData) => request<{ item: MediaItem }>("/api/media", { method: "POST", body }),
  update: (id: string, body: FormData) => request<{ item: MediaItem }>(`/api/media/${id}`, { method: "PATCH", body }),
  remove: (id: string) => request<{ ok: boolean }>(`/api/media/${id}`, { method: "DELETE" }),
  replaceCover: (id: string, body: FormData) =>
    request<{ item: MediaItem }>(`/api/media/${id}/cover`, { method: "POST", body }),
  searchCovers: (q: string, type: MediaType | "all") =>
    request<{ results: CoverHit[] }>(`/api/covers/search?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`),
  importUrl: (url: string) =>
    request<{ ref: string; url: string }>("/api/covers/import", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
  clearSamples: () => request<{ deleted: number }>("/api/media/samples", { method: "DELETE" }),
  restoreSamples: () => request<{ items: MediaItem[] }>("/api/media/samples/restore", { method: "POST" }),
  tracks: (mediaId: string) => request<{ tracks: LibraryTrack[] }>(`/api/music/tracks?mediaId=${encodeURIComponent(mediaId)}`),
  rescanLibrary: () => request<LibraryScanResult>("/api/nas/rescan", { method: "POST" }),
  discogsStatus: () => request<DiscogsStatus>("/api/discogs/status"),
  discogsSync: () => request<DiscogsSyncResult>("/api/discogs/sync", { method: "POST" }),
};

export function proxyThumb(url: string): string {
  return `/api/covers/proxy?url=${encodeURIComponent(url)}`;
}
