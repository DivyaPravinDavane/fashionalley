import mysql, { RowDataPacket } from "mysql2/promise";
import {
  DEFAULT_THEME_IMAGE_SIZES,
  ImageDimensions,
  ThemeImageSizes,
  resolveOcImageUrl,
} from "./ocImage";

declare global {
  // eslint-disable-next-line no-var
  var __mysqlPool: mysql.Pool | undefined;
  // eslint-disable-next-line no-var
  var __ocThemeSizesCache:
    | { sizes: ThemeImageSizes; expiresAt: number }
    | undefined;
}

export function getPool(): mysql.Pool {
  if (!globalThis.__mysqlPool) {
    globalThis.__mysqlPool = mysql.createPool({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      database: process.env.DB_NAME || "",
      user: process.env.DB_USER || "",
      password: process.env.DB_PASS || "",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 15000,
    });
  }
  return globalThis.__mysqlPool;
}

export const IMAGE_BASE = (
  process.env.IMAGE_BASE_URL || "https://fashionalley.co.in/image/"
).replace(/\/+$/, "/");

export function resolveImageUrl(
  relPath?: string | null,
  fallback = "/images/hero-antitarnish.jpg",
  dimensions?: ImageDimensions | null
): string {
  return resolveOcImageUrl(relPath, fallback, dimensions, IMAGE_BASE);
}

/**
 * Loads active OpenCart theme image pixel dimensions from `oc_setting`
 * (e.g. `config_theme` = `default` -> `theme_default_image_*_width` / `_height`),
 * cached in memory for 60s so changes in OpenCart Admin propagate automatically.
 */
export async function getThemeImageSizes(): Promise<ThemeImageSizes> {
  const now = Date.now();
  if (
    globalThis.__ocThemeSizesCache &&
    globalThis.__ocThemeSizesCache.expiresAt > now
  ) {
    return globalThis.__ocThemeSizesCache.sizes;
  }

  try {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT \`key\`, value
       FROM oc_setting
       WHERE store_id = 0
         AND (\`key\` = 'config_theme' OR \`key\` LIKE 'theme_%_image_%')`
    );

    const kv = new Map<string, string>();
    for (const r of rows) {
      kv.set(String(r.key), String(r.value || "").trim());
    }

    const rawTheme = kv.get("config_theme") || "default";
    const prefix = rawTheme.startsWith("theme_")
      ? `${rawTheme}_image_`
      : `theme_${rawTheme}_image_`;

    const pick = (name: keyof ThemeImageSizes): ImageDimensions => {
      const def = DEFAULT_THEME_IMAGE_SIZES[name];
      const w = Number(kv.get(`${prefix}${name}_width`));
      const h = Number(kv.get(`${prefix}${name}_height`));
      return {
        width: Number.isFinite(w) && w > 0 ? Math.round(w) : def.width,
        height: Number.isFinite(h) && h > 0 ? Math.round(h) : def.height,
      };
    };

    const sizes: ThemeImageSizes = {
      category: pick("category"),
      thumb: pick("thumb"),
      popup: pick("popup"),
      product: pick("product"),
      additional: pick("additional"),
      related: pick("related"),
      compare: pick("compare"),
      wishlist: pick("wishlist"),
      cart: pick("cart"),
      location: pick("location"),
    };

    globalThis.__ocThemeSizesCache = {
      sizes,
      expiresAt: now + 60_000,
    };
    return sizes;
  } catch {
    return DEFAULT_THEME_IMAGE_SIZES;
  }
}

export function decodeHtmlEntities(input?: string | null): string {
  if (!input) return "";
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&rsquo;/g, "’")
    .replace(/&lsquo;/g, "‘")
    .replace(/&ldquo;/g, "“")
    .replace(/&rdquo;/g, "”")
    .replace(/&nbsp;/g, " ")
    .trim();
}

export type { ImageDimensions, ThemeImageSizes };
