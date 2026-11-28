import crypto from "crypto";
import { cookies } from "next/headers";

const SESSION_COOKIE = "fa_session";
const CART_SESSION_COOKIE = "fa_cart_sid";
const ADMIN_COOKIE = "fa_admin";

function getSecret(): string {
  return process.env.AUTH_SECRET || "fashion-alley-session-secret-2026";
}

export interface SessionUser {
  customerId: number;
  email: string;
  firstname: string;
  lastname: string;
  telephone: string;
}

export function hashOpenCartPassword(password: string, salt: string): string {
  const sha1 = (val: string) =>
    crypto.createHash("sha1").update(val, "utf8").digest("hex");
  return sha1(salt + sha1(salt + sha1(password)));
}

export function verifyOpenCartPassword(
  password: string,
  storedHash: string,
  salt: string
): boolean {
  if (!storedHash) return false;
  if (salt && hashOpenCartPassword(password, salt) === storedHash) {
    return true;
  }
  const md5 = crypto.createHash("md5").update(password, "utf8").digest("hex");
  if (md5 === storedHash) return true;
  const sha1 = crypto.createHash("sha1").update(password, "utf8").digest("hex");
  return sha1 === storedHash;
}

export function generateSalt(length = 9): string {
  return crypto
    .randomBytes(Math.ceil(length / 2))
    .toString("hex")
    .slice(0, length);
}

export function signSession(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser;
  } catch {
    return null;
  }
}

export function getSessionUser(): SessionUser | null {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export interface AdminUser {
  userId: number;
  username: string;
  firstname: string;
  lastname: string;
}

export function signAdminToken(admin: AdminUser): string {
  const payload = Buffer.from(JSON.stringify(admin), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update("admin:" + payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token?: string | null): AdminUser | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update("admin:" + payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AdminUser;
  } catch {
    return null;
  }
}

export function getAdminUser(): AdminUser | null {
  const cookieStore = cookies();
  return verifyAdminToken(cookieStore.get(ADMIN_COOKIE)?.value);
}

export { SESSION_COOKIE, CART_SESSION_COOKIE, ADMIN_COOKIE };
