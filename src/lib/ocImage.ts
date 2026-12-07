import type React from "react";

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface ThemeImageSizes {
  category: ImageDimensions;
  thumb: ImageDimensions;
  popup: ImageDimensions;
  product: ImageDimensions;
  additional: ImageDimensions;
  related: ImageDimensions;
  compare: ImageDimensions;
  wishlist: ImageDimensions;
  cart: ImageDimensions;
  location: ImageDimensions;
}

export const DEFAULT_THEME_IMAGE_SIZES: ThemeImageSizes = {
  category: { width: 270, height: 270 },
  thumb: { width: 100, height: 100 },
  popup: { width: 1500, height: 1500 },
  product: { width: 600, height: 600 },
  additional: { width: 600, height: 600 },
  related: { width: 600, height: 600 },
  compare: { width: 300, height: 300 },
  wishlist: { width: 300, height: 300 },
  cart: { width: 80, height: 80 },
  location: { width: 268, height: 50 },
};

const DEFAULT_IMAGE_BASE = "https://fashionalley.co.in/image/";

/**
 * Formats an OpenCart relative image path (e.g. `catalog/IMG_6915.PNG`) into
 * OpenCart's resized cache URL (`.../image/cache/catalog/IMG_6915-600x600.PNG`)
 * when pixel dimensions are provided, or the raw image URL otherwise.
 */
export function resolveOcImageUrl(
  relPath?: string | null,
  fallback = "/images/hero-antitarnish.jpg",
  dimensions?: ImageDimensions | null,
  imageBase = DEFAULT_IMAGE_BASE
): string {
  const trimmed = (relPath || "").trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/images/")) {
    return trimmed;
  }
  const clean = trimmed.replace(/^\/+/, "");

  const basePrefix = imageBase.replace(/\/+$/, "/");
  let targetPath = clean;

  if (
    dimensions &&
    dimensions.width > 0 &&
    dimensions.height > 0 &&
    !clean.startsWith("cache/")
  ) {
    const lastSlash = clean.lastIndexOf("/");
    const dot = clean.lastIndexOf(".");
    if (dot > lastSlash + 1) {
      const stem = clean.slice(0, dot);
      const ext = clean.slice(dot + 1);
      const w = Math.round(dimensions.width);
      const h = Math.round(dimensions.height);
      targetPath = `cache/${stem}-${w}x${h}.${ext}`;
    }
  }

  const encoded = targetPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `${basePrefix}${encoded}`;
}

/**
 * Recovers the original unresized OpenCart image URL from a `/image/cache/...-WxH.ext` URL
 * so brand-new images not yet cached on disk by OpenCart PHP never break in the browser.
 */
export function toOriginalOcImageUrl(url: string): string {
  if (!url || !url.includes("/image/cache/")) return url;
  return url
    .replace("/image/cache/", "/image/")
    .replace(/-\d+x\d+(?=\.[^./?#]+(?:[?#]|$))/, "");
}

export function handleOcImageError(
  e: React.SyntheticEvent<HTMLImageElement, Event>
): void {
  const img = e.currentTarget;
  if (img.dataset.ocFallback === "1") return;
  img.dataset.ocFallback = "1";
  const original = toOriginalOcImageUrl(img.src);
  if (original && original !== img.src) {
    img.src = original;
  }
}
