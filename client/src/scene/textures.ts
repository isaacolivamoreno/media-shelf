import { useEffect, useState } from "react";
import * as THREE from "three";

const blobs = new Map<string, THREE.CanvasTexture>();

function canvasTexture(canvas: HTMLCanvasElement, color = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function textureFromImage(image: HTMLImageElement, maxSize: number): THREE.CanvasTexture {
  const sourceW = image.naturalWidth || image.width;
  const sourceH = image.naturalHeight || image.height;
  const scale = Math.min(1, maxSize / Math.max(sourceW, sourceH));
  const width = Math.max(1, Math.round(sourceW * scale));
  const height = Math.max(1, Math.round(sourceH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Could not draw a cover.");
  ctx.drawImage(image, 0, 0, width, height);
  return canvasTexture(canvas);
}

const coverTextures = new Map<string, THREE.Texture>();

export function useCoverMap(url: string | null, maxSize: number): THREE.Texture | null {
  const key = url ? `${maxSize}:${url}` : "";
  const [tex, setTex] = useState<THREE.Texture | null>(() => (key ? coverTextures.get(key) ?? null : null));
  useEffect(() => {
    if (!url || !key) {
      setTex(null);
      return;
    }
    const cached = coverTextures.get(key);
    if (cached) {
      setTex(cached);
      return;
    }
    let cancel = false;
    const image = new Image();
    const finish = () => {
      if (cancel || !image.naturalWidth) return;
      const existing = coverTextures.get(key);
      if (existing) {
        setTex(existing);
        return;
      }
      const created = textureFromImage(image, maxSize);
      coverTextures.set(key, created);
      setTex(created);
    };
    image.onload = finish;
    image.onerror = () => {
      if (!cancel) setTex(null);
    };
    image.src = url;
    if (image.complete) finish();
    return () => {
      cancel = true;
    };
  }, [key, url, maxSize]);
  return tex;
}

export function makeVinylMap(color: string, title: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a disc.");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  for (let radius = 34; radius < 250; radius += 3) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = radius % 6 === 0 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.24)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.fillStyle = "#f4efe4";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#1b1915";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fillStyle = "#161616";
  ctx.fill();
  ctx.fillStyle = "#1c1916";
  ctx.font = "600 18px Outfit, DejaVu Sans, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = title.length > 16 ? `${title.slice(0, 14)}...` : title;
  ctx.fillText(label, 0, -16);
  ctx.font = "500 12px Outfit, DejaVu Sans, sans-serif";
  ctx.fillStyle = "#6e655b";
  ctx.fillText("33 RPM", 0, 10);
  ctx.restore();
  return canvasTexture(canvas);
}

export function sharedRainbow(): THREE.CanvasTexture {
  const cached = blobs.get("rainbow");
  if (cached) return cached;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a disc.");
  const center = size / 2;
  for (let degree = 0; degree < 360; degree += 1) {
    const angle = (degree * Math.PI) / 180;
    ctx.strokeStyle = `hsla(${degree}, 85%, 62%, 0.7)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.lineTo(center + Math.cos(angle) * center, center + Math.sin(angle) * center);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "destination-in";
  const fade = ctx.createRadialGradient(center, center, 28, center, center, center);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.22, "rgba(0,0,0,0.2)");
  fade.addColorStop(0.5, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);
  const tex = canvasTexture(canvas);
  blobs.set("rainbow", tex);
  return tex;
}

export function sharedBlob(): THREE.CanvasTexture {
  const cached = blobs.get("blob");
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a shadow.");
  const fade = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  fade.addColorStop(0, "rgba(0,0,0,0.55)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const tex = canvasTexture(canvas, false);
  blobs.set("blob", tex);
  return tex;
}

export function makeSpine(title: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a spine.");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 640);
  ctx.save();
  ctx.translate(64, 320);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = "#f6f1e6";
  ctx.font = "600 42px Outfit, DejaVu Sans, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = title.length > 28 ? `${title.slice(0, 26)}...` : title;
  ctx.fillText(label, 0, 0);
  ctx.restore();
  return canvasTexture(canvas);
}

export function makePrintedBack(
  title: string,
  creator: string,
  year: number | null,
  format: string,
  aspect: number,
): THREE.CanvasTexture {
  const width = 640;
  const height = Math.max(320, Math.round(width / aspect));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw a back cover.");
  ctx.fillStyle = "#ece4d6";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(28,25,22,0.2)";
  ctx.lineWidth = 8;
  ctx.strokeRect(28, 28, width - 56, height - 56);
  ctx.fillStyle = "#1c1916";
  ctx.font = "600 42px Fraunces, DejaVu Serif, serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const lines = wrap(title, 18).slice(0, 3);
  lines.forEach((line, index) => ctx.fillText(line, 56, 72 + index * 52));
  ctx.font = "500 22px Outfit, DejaVu Sans, sans-serif";
  ctx.fillStyle = "#5e574e";
  const meta = [creator, year, format].filter(Boolean).join("   ·   ");
  ctx.fillText(meta, 56, height - 88);
  return canvasTexture(canvas);
}

function wrap(text: string, max: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && next.length > max) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}
