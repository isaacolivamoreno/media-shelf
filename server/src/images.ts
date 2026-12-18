import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { COVER_FRAME, type MediaType } from "../../shared/types.ts";
import { HttpError } from "./http.ts";

export function ensureUploads(dataDir: string): string {
  const dir = path.join(dataDir, "uploads");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function safeStoredName(name: string): string | null {
  if (!/^(cov|imp)-[0-9a-f-]{36}\.webp$/.test(name)) return null;
  return name;
}

export function writeUpload(uploads: string, prefix: "cov" | "imp", body: Buffer): string {
  const name = `${prefix}-${randomUUID()}.webp`;
  fs.writeFileSync(path.join(uploads, name), body);
  return name;
}

export function readUpload(uploads: string, name: string): Buffer {
  const safe = safeStoredName(path.basename(name));
  if (!safe) throw new HttpError(400, "That cover could not be found.");
  const file = path.join(uploads, safe);
  if (!fs.existsSync(file)) throw new HttpError(400, "That cover could not be found.");
  return fs.readFileSync(file);
}

export function removeUpload(uploads: string, name: string | null | undefined) {
  if (!name) return;
  const base = path.basename(name);
  if (!/^[\w.-]+$/.test(base)) return;
  fs.rmSync(path.join(uploads, base), { force: true });
}

export function cleanupStaleImports(uploads: string) {
  const now = Date.now();
  let names: string[] = [];
  try {
    names = fs.readdirSync(uploads);
  } catch {
    return;
  }
  for (const name of names) {
    if (!name.startsWith("imp-")) continue;
    try {
      const stat = fs.statSync(path.join(uploads, name));
      if (now - stat.mtimeMs > 24 * 60 * 60 * 1000) fs.rmSync(path.join(uploads, name), { force: true });
    } catch {
      /* ignore a file that disappears mid-scan */
    }
  }
}

async function decode(buffer: Buffer) {
  try {
    const image = sharp(buffer, { failOn: "none", limitInputPixels: 80_000_000, animated: false });
    const meta = await image.metadata();
    if (!meta.format || !meta.width || !meta.height) {
      throw new HttpError(400, "That file is not a supported image.");
    }
    return image;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Could not read that image. Try JPEG, PNG, or WebP.");
  }
}

export async function cropCover(buffer: Buffer, type: MediaType): Promise<Buffer> {
  const frame = COVER_FRAME[type];
  try {
    const image = await decode(buffer);
    return await image
      .rotate()
      .resize({
        width: frame.width,
        height: frame.height,
        fit: "cover",
        position: "centre",
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Could not read that image. Try JPEG, PNG, or WebP.");
  }
}

export async function storeOriginal(buffer: Buffer): Promise<Buffer> {
  try {
    const image = await decode(buffer);
    return await image
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Could not read that image. Try JPEG, PNG, or WebP.");
  }
}

type Palette = {
  bg: string;
  accent: string;
  ink: string;
  mute: string;
  line: string;
  badge: string;
  badgeInk: string;
};

const PALETTES: Palette[] = [
  { bg: "#1b140f", accent: "#e39a45", ink: "#f7f1e7", mute: "#f0d2ae", line: "#f6e6cf", badge: "#f7f1e7", badgeInk: "#1b140f" },
  { bg: "#e7eef1", accent: "#16343e", ink: "#102228", mute: "#3d616c", line: "#8fb8c4", badge: "#16343e", badgeInk: "#f4fbfc" },
  { bg: "#f4ecdf", accent: "#c44536", ink: "#1a120e", mute: "#6e5648", line: "#1a120e", badge: "#1a120e", badgeInk: "#f4ecdf" },
  { bg: "#0d1722", accent: "#e6c27a", ink: "#f7f3ea", mute: "#c5d4e4", line: "#8fb4d6", badge: "#e6c27a", badgeInk: "#1a1408" },
  { bg: "#241824", accent: "#e07a9a", ink: "#fbf6f0", mute: "#f0d0db", line: "#f6e1cf", badge: "#fbf6f0", badgeInk: "#241824" },
  { bg: "#13241c", accent: "#d7c27a", ink: "#f5f7f0", mute: "#c9d8c8", line: "#8fbf9a", badge: "#f5f7f0", badgeInk: "#13241c" },
];

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let index = 0;
  while (index < words.length && lines.length < maxLines) {
    let line = words[index] ?? "";
    index += 1;
    while (index < words.length && line.length + 1 + (words[index]?.length ?? 0) <= maxChars) {
      line += ` ${words[index]}`;
      index += 1;
    }
    if (lines.length === maxLines - 1 && index < words.length) {
      const joined = `${line} ${words.slice(index).join(" ")}`;
      line = joined.length > maxChars ? `${joined.slice(0, Math.max(1, maxChars - 3))}...` : joined;
      index = words.length;
    }
    if (line.length > maxChars + 6) line = `${line.slice(0, Math.max(1, maxChars - 3))}...`;
    lines.push(line);
  }
  return lines;
}

function textBlock(
  lines: string[],
  x: number,
  y: number,
  size: number,
  family: string,
  fill: string,
  weight = "700",
): string {
  if (lines.length === 0) return "";
  const spans = lines
    .map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : Math.round(size * 1.12)}">${esc(line)}</tspan>`)
    .join("");
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}">${spans}</text>`;
}

export type CoverCopy = {
  type: MediaType;
  title: string;
  creator: string;
  year: number | null;
  format: string;
  sample: boolean;
  palette?: number;
};

function paletteFor(copy: CoverCopy): Palette {
  const index =
    copy.palette !== undefined
      ? Math.abs(copy.palette) % PALETTES.length
      : hashString(`${copy.title}|${copy.creator}`) % PALETTES.length;
  return PALETTES[index] ?? PALETTES[0]!;
}

function badge(copy: CoverCopy, x: number, y: number, palette: Palette): string {
  if (!copy.sample) return "";
  return `
    <rect x="${x}" y="${y}" width="168" height="44" rx="22" fill="${palette.badge}"/>
    <text x="${x + 84}" y="${y + 29}" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="18" font-weight="700" fill="${palette.badgeInk}" letter-spacing="1.5">SAMPLE</text>
  `;
}

function coverSvg(copy: CoverCopy): string {
  const frame = COVER_FRAME[copy.type];
  const palette = paletteFor(copy);
  const flip = hashString(copy.title) % 2 === 0;
  const serif = "DejaVu Serif, Liberation Serif, serif";
  const sans = "DejaVu Sans, Liberation Sans, sans-serif";
  const footer = [copy.year, copy.format].filter(Boolean).join("  ·  ");
  let body = "";

  if (copy.type === "gear") {
    const title = wrapLines(copy.title, 22, 2);
    const titleSize = (title[0]?.length ?? 0) > 18 ? 52 : 64;
    body = `
      <rect width="${frame.width}" height="${frame.height}" fill="${palette.bg}"/>
      <rect x="0" y="0" width="18" height="${frame.height}" fill="${palette.accent}"/>
      <rect x="48" y="48" width="${frame.width - 96}" height="${frame.height - 96}" fill="none" stroke="${palette.line}" stroke-width="3"/>
      <circle cx="900" cy="160" r="46" fill="none" stroke="${palette.accent}" stroke-width="8"/>
      <circle cx="900" cy="160" r="14" fill="${palette.accent}"/>
      ${badge(copy, 80, 72, palette)}
      <text x="80" y="250" font-family="${sans}" font-size="22" letter-spacing="3" fill="${palette.mute}">${esc((copy.creator || "Audio Gear").toUpperCase())}</text>
      ${textBlock(title, 80, 330, titleSize, serif, palette.ink)}
      <text x="80" y="560" font-family="${sans}" font-size="22" fill="${palette.mute}">${esc(footer || "Audio Gear")}</text>
    `;
  } else if (copy.type === "cassette") {
    const title = wrapLines(copy.title, 16, 2);
    const titleSize = (title[0]?.length ?? 0) > 14 ? 54 : 68;
    body = `
      <rect width="${frame.width}" height="${frame.height}" fill="${palette.bg}"/>
      <rect width="156" height="${frame.height}" fill="${palette.accent}"/>
      <circle cx="78" cy="120" r="28" fill="none" stroke="${palette.badgeInk}" stroke-width="4"/>
      <circle cx="78" cy="520" r="28" fill="none" stroke="${palette.badgeInk}" stroke-width="4"/>
      <rect x="196" y="48" width="780" height="544" fill="none" stroke="${palette.line}" stroke-width="3"/>
      <path d="M220 150 H940 M220 190 H820 M220 470 H900 M220 510 H760" stroke="${palette.line}" stroke-width="2" opacity="0.45"/>
      ${badge(copy, 196, 64, palette)}
      <text x="220" y="250" font-family="${sans}" font-size="22" letter-spacing="3" fill="${palette.mute}">${esc(copy.creator.toUpperCase() || "ARTIST")}</text>
      ${textBlock(title, 220, 330, titleSize, serif, palette.ink)}
      <text x="220" y="548" font-family="${sans}" font-size="22" fill="${palette.mute}">${esc(footer || "Cassette")}</text>
      <text x="860" y="548" font-family="${sans}" font-size="22" fill="${palette.accent}">SIDE A</text>
    `;
  } else if (copy.type === "movie" || copy.type === "other") {
    const title = wrapLines(copy.title, 14, 3);
    const titleSize = (title[0]?.length ?? 0) > 12 ? 58 : 72;
    const cx = flip ? 230 : 560;
    body = `
      <rect width="${frame.width}" height="${frame.height}" fill="${palette.bg}"/>
      <circle cx="${cx}" cy="300" r="168" fill="${palette.accent}"/>
      <circle cx="${cx}" cy="300" r="118" fill="none" stroke="${palette.line}" stroke-width="6"/>
      <rect x="72" y="560" width="54" height="210" fill="${palette.line}" opacity="0.85"/>
      <rect x="146" y="610" width="54" height="160" fill="${palette.line}" opacity="0.45"/>
      <rect x="48" y="48" width="${frame.width - 96}" height="${frame.height - 96}" fill="none" stroke="${palette.ink}" stroke-opacity="0.28" stroke-width="2"/>
      ${badge(copy, 64, 72, palette)}
      <text x="72" y="${frame.height - 250}" font-family="${sans}" font-size="22" letter-spacing="3" fill="${palette.mute}">${esc((copy.creator || "Untitled").toUpperCase())}</text>
      ${textBlock(title, 72, frame.height - 190, titleSize, serif, palette.ink)}
      <text x="72" y="${frame.height - 78}" font-family="${sans}" font-size="22" fill="${palette.mute}">${esc(footer)}</text>
    `;
  } else {
    const title = wrapLines(copy.title, 16, 3);
    const titleSize = (title[0]?.length ?? 0) > 14 ? 62 : 78;
    const cx = flip ? 250 : 760;
    const cy = flip ? 700 : 250;
    body = `
      <rect width="1024" height="1024" fill="${palette.bg}"/>
      <circle cx="${cx}" cy="${cy}" r="250" fill="${palette.accent}"/>
      <circle cx="${cx}" cy="${cy}" r="176" fill="none" stroke="${palette.line}" stroke-width="8"/>
      <circle cx="${cx}" cy="${cy}" r="96" fill="none" stroke="${palette.line}" stroke-width="2" opacity="0.8"/>
      <rect x="56" y="56" width="912" height="912" fill="none" stroke="${palette.ink}" stroke-opacity="0.28" stroke-width="2"/>
      ${badge(copy, 80, 80, palette)}
      <text x="80" y="760" font-family="${sans}" font-size="24" letter-spacing="3.5" fill="${palette.mute}">${esc((copy.creator || "Artist").toUpperCase())}</text>
      ${textBlock(title, 80, 830, titleSize, serif, palette.ink)}
      <text x="80" y="960" font-family="${sans}" font-size="22" fill="${palette.mute}">${esc(footer)}</text>
    `;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${frame.width}" height="${frame.height}" viewBox="0 0 ${frame.width} ${frame.height}">
  ${body}
</svg>`;
}

export async function renderTypographic(copy: CoverCopy): Promise<Buffer> {
  const svg = coverSvg(copy);
  try {
    return await sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
  } catch {
    throw new HttpError(500, "Could not draw a cover.");
  }
}
