import mysql from "mysql2/promise";

declare global {
  // eslint-disable-next-line no-var
  var __mysqlPool: mysql.Pool | undefined;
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
  fallback = "/images/hero-antitarnish.jpg"
): string {
  const clean = (relPath || "").trim().replace(/^\/+/, "");
  if (!clean) return fallback;
  if (/^https?:\/\//i.test(clean)) return clean;
  const encoded = clean
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `${IMAGE_BASE}${encoded}`;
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
