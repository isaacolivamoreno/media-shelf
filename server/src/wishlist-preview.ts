import { HttpError } from "./http.ts";
import { assertPublicUrl } from "./remote.ts";

const MAX_HTML_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 6000;
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export type WishlistPreview = {
  name: string;
  store: string;
  price: string | null;
  imageUrl: string | null;
  url: string;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "\u2013",
  rsquo: "\u2019",
  lsquo: "\u2018",
  ldquo: "\u201c",
  rdquo: "\u201d",
  hellip: "\u2026",
  trade: "\u2122",
  reg: "\u00ae",
  copy: "\u00a9",
};

export function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1]?.toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? whole;
  });
}

function clean(value: unknown, max: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return decodeEntities(String(value)).replace(/\s+/g, " ").trim().slice(0, max);
}

function attributes(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) {
    const key = (m[1] || "").toLowerCase();
    out[key] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return out;
}

function metaTags(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const re = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const attrs = attributes(m[0]);
    const key = (attrs.property || attrs.name || attrs.itemprop || "").toLowerCase();
    if (!key || attrs.content === undefined) continue;
    if (!map.has(key)) map.set(key, attrs.content);
  }
  return map;
}

type Offer = { price: string; currency: string };

function offerFrom(value: unknown): Offer | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const entry of value) {
      const hit = offerFrom(entry);
      if (hit) return hit;
    }
    return null;
  }
  const obj = value as Record<string, unknown>;
  const raw = obj.price ?? obj.lowPrice;
  if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
    return { price: String(raw).trim(), currency: typeof obj.priceCurrency === "string" ? obj.priceCurrency : "" };
  }
  if (obj.priceSpecification) return offerFrom(obj.priceSpecification);
  return null;
}

function walkJsonLd(node: unknown, found: { name: string; image: string; offer: Offer | null; depth: number }) {
  if (!node || typeof node !== "object" || found.depth > 12) return;
  if (Array.isArray(node)) {
    for (const entry of node) walkJsonLd(entry, found);
    return;
  }
  const obj = node as Record<string, unknown>;
  const type = obj["@type"];
  const types = (Array.isArray(type) ? type : [type]).map((t) => String(t ?? "").toLowerCase());
  if (types.includes("product") || types.includes("productgroup")) {
    if (!found.name && typeof obj.name === "string") found.name = obj.name;
    if (!found.image) {
      const image = obj.image;
      if (typeof image === "string") found.image = image;
      else if (Array.isArray(image) && typeof image[0] === "string") found.image = image[0];
      else if (image && typeof image === "object" && typeof (image as Record<string, unknown>).url === "string") {
        found.image = (image as Record<string, unknown>).url as string;
      }
    }
    if (!found.offer) found.offer = offerFrom(obj.offers);
  }
  found.depth += 1;
  for (const key of ["@graph", "mainEntity", "itemListElement", "hasVariant"]) {
    if (obj[key]) walkJsonLd(obj[key], found);
  }
  found.depth -= 1;
}

function jsonLd(html: string) {
  const found = { name: "", image: "", offer: null as Offer | null, depth: 0 };
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      walkJsonLd(JSON.parse((m[1] || "").trim()), found);
    } catch {
      // Some shops emit slightly invalid JSON-LD. Skip it and use meta tags.
    }
  }
  return found;
}

export function formatPrice(amount: string, currency: string): string | null {
  const value = amount.replace(/,/g, "").trim();
  const num = Number(value.replace(/^[^\d.]*/, ""));
  if (!Number.isFinite(num) || num <= 0) return null;
  const text = Number.isInteger(num) ? String(num) : num.toFixed(2);
  const cur = currency.trim().toUpperCase();
  if (!cur || cur === "USD") return "$" + text;
  return text + " " + cur.slice(0, 3);
}

function absoluteHttp(raw: string, base: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(decodeEntities(raw.trim()), base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

function hostStore(url: URL): string {
  const host = url.hostname.replace(/^www\./i, "");
  const label = host.split(".")[0] || host;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function parseProductHtml(html: string, pageUrl: string): WishlistPreview {
  const meta = metaTags(html);
  const ld = jsonLd(html);
  const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
  const name = clean(meta.get("og:title"), 200) || clean(ld.name, 200) || clean(meta.get("twitter:title"), 200) || clean(titleTag, 200);
  const store = clean(meta.get("og:site_name"), 80) || hostStore(new URL(pageUrl));

  let price: string | null = null;
  const metaAmount = meta.get("product:price:amount") || meta.get("og:price:amount") || meta.get("twitter:data1");
  if (metaAmount && /\d/.test(metaAmount)) {
    price = formatPrice(metaAmount, meta.get("product:price:currency") || meta.get("og:price:currency") || "USD");
  }
  if (!price && ld.offer) price = formatPrice(ld.offer.price, ld.offer.currency || "USD");
  if (!price) {
    const itemprop = html.match(/itemprop\s*=\s*["']price["'][^>]*content\s*=\s*["']([^"']+)["']/i)?.[1];
    if (itemprop) price = formatPrice(itemprop, "USD");
  }

  const imageUrl =
    absoluteHttp(meta.get("og:image:secure_url") || "", pageUrl) ||
    absoluteHttp(meta.get("og:image") || "", pageUrl) ||
    absoluteHttp(meta.get("twitter:image") || meta.get("twitter:image:src") || "", pageUrl) ||
    absoluteHttp(ld.image, pageUrl);

  return { name, store, price, imageUrl, url: pageUrl };
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
      if (total >= maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

// Fetches a product page for the wishlist admin preview. Every hop, including
// redirects, must pass the same public-URL check used for cover downloads, so
// the server never requests localhost or a private network address.
export async function previewWishlistUrl(raw: unknown): Promise<WishlistPreview> {
  if (typeof raw !== "string" || !raw.trim()) throw new HttpError(400, "Paste a product link first.");
  let current = raw.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(current)) current = "https://" + current;
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  for (let hop = 0; hop < 5; hop += 1) {
    const target = await assertPublicUrl(current);
    let response: Response;
    try {
      response = await fetch(target, {
        redirect: "manual",
        signal,
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
    } catch {
      throw new HttpError(422, "Could not load that page. Fill in the details yourself.");
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => {});
      if (!location) throw new HttpError(422, "That link redirected nowhere. Fill in the details yourself.");
      current = new URL(location, target).href;
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new HttpError(422, "That site did not share its page details (status " + response.status + "). Fill them in yourself.");
    }
    const type = (response.headers.get("content-type") || "").toLowerCase();
    if (type && !type.includes("html") && !type.includes("xml")) {
      await response.body?.cancel().catch(() => {});
      throw new HttpError(422, "That link is not a product page. Fill in the details yourself.");
    }
    let html: string;
    try {
      html = await readLimited(response, MAX_HTML_BYTES);
    } catch {
      throw new HttpError(422, "That page took too long to load. Fill in the details yourself.");
    }
    const preview = parseProductHtml(html, target.href);
    if (!preview.name && !preview.imageUrl) {
      throw new HttpError(422, "Could not read product details from that page. Fill them in yourself.");
    }
    return preview;
  }
  throw new HttpError(422, "That link redirected too many times. Fill in the details yourself.");
}
