export const MEDIA_TYPES = ["vinyl", "digital", "cd", "cassette", "movie", "gear", "other"] as const;

export type MediaType = (typeof MEDIA_TYPES)[number];

export function isMediaType(value: string): value is MediaType {
  return (MEDIA_TYPES as readonly string[]).includes(value);
}

export const TYPE_LABEL: Record<MediaType, string> = {
  vinyl: "Vinyl",
  digital: "Digital Audio",
  cd: "CD",
  cassette: "Cassette",
  movie: "Movie",
  gear: "Audio Gear",
  other: "Other",
};

export const FORMAT_PRESETS: Record<MediaType, string[]> = {
  vinyl: ['12" LP', '12" EP', '7" Single', '10"', "Picture Disc"],
  digital: ["Digital Album", "FLAC", "MP3", "AAC", "WAV"],
  cd: ["CD", "CD Single", "Mini CD", "SACD"],
  cassette: ["Cassette", "Microcassette"],
  movie: ["DVD", "Blu-ray", "4K Blu-ray", "VHS", "LaserDisc"],
  gear: ["Full Booth", "DJ Mixer", "Turntable", "Speakers", "Sampler", "Amplifier", "CD Player", "Headphones", "Other"],
  other: ["Game", "Book", "Magazine", "Box Set", "Other"],
};

/** Pixel size of a stored cover, and the frame used for center-crop. */
export const COVER_FRAME: Record<MediaType, { width: number; height: number }> = {
  vinyl: { width: 1024, height: 1024 },
  digital: { width: 1024, height: 1024 },
  cd: { width: 1024, height: 1024 },
  cassette: { width: 1024, height: 640 },
  movie: { width: 800, height: 1200 },
  gear: { width: 1024, height: 640 },
  other: { width: 900, height: 1200 },
};

export function coverAspect(type: MediaType): number {
  const frame = COVER_FRAME[type];
  return frame.width / frame.height;
}

export function creatorLabel(type: MediaType): string {
  if (type === "movie") return "Director";
  if (type === "gear") return "Brand";
  if (type === "other") return "Creator";
  return "Artist";
}

export function editionLabel(type: MediaType): string {
  if (type === "gear") return "Setup";
  return "Edition";
}

export interface MediaItem {
  id: string;
  type: MediaType;
  format: string;
  title: string;
  creator: string;
  year: number | null;
  tags: string[];
  edition: string;
  notes: string;
  link: string;
  coverFront: string | null;
  coverBack: string | null;
  discColor: string | null;
  customModelId: string | null;
  sample: boolean;
  libraryKey: string | null;
  libraryKind: "album" | "movie" | null;
  trackCount: number;
  source?: string | null;
  discogsReleaseId?: number | null;
  label?: string;
  catalogNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LibraryTrack {
  id: string;
  mediaId: string;
  title: string;
  artist: string;
  album: string;
  trackNumber: number | null;
  discNumber: number | null;
  duration: number | null;
  streamUrl: string;
}

export interface LibraryScanSide {
  configured: boolean;
  added: number;
  updated: number;
  removed: number;
  /** True when the folder was missing, unreadable, or looked unmounted, so nothing on the shelf changed. */
  skipped?: boolean;
  /** Human readable note about a folder that was skipped or partly unreadable. */
  warning?: string;
}

export interface LibraryScanResult {
  ok: boolean;
  music: LibraryScanSide & { albums: number; tracks: number };
  movies: LibraryScanSide & { movies: number };
}

export interface DiscogsStatus {
  configured: boolean;
  username: string;
  lastSyncedAt: string | null;
  vinylCount: number;
  lastError: string | null;
  syncing: boolean;
}

export interface DiscogsSyncResult {
  ok: boolean;
  username: string;
  added: number;
  updated: number;
  removed: number;
  total: number;
  skippedNonVinyl: number;
  coversDownloaded: number;
  lastSyncedAt: string;
}

export interface AuthStatus {
  authRequired: boolean;
  unlocked: boolean;
}

export interface CoverHit {
  id: string;
  title: string;
  creator: string;
  year: number | null;
  source: "itunes" | "coverartarchive";
  imageUrl: string;
  thumbUrl: string;
}
