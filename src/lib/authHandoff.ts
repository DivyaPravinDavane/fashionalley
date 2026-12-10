import crypto from "crypto";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { getPool } from "./db";
import type { SessionUser } from "./auth";

export const HANDOFF_TTL_SECONDS = 60;

const ALLOWED_TARGET_PATHS = new Set([
  "/checkout",
  "/cart",
  "/orders",
  "/account",
  "/transactions",
]);

let handoffTablePromise: Promise<void> | null = null;

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function sanitizeHandoffTarget(input?: string | null): string {
  const clean = String(input || "").trim();
  if (!clean || !clean.startsWith("/") || clean.startsWith("//")) {
    return "/checkout";
  }
  const pathOnly = clean.split("?")[0].split("#")[0];
  if (ALLOWED_TARGET_PATHS.has(pathOnly)) {
    return pathOnly;
  }
  return "/checkout";
}

export async function ensureHandoffTable(): Promise<void> {
  if (!handoffTablePromise) {
    handoffTablePromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS fa_auth_handoff (
          token_hash CHAR(64) NOT NULL PRIMARY KEY,
          customer_id INT NOT NULL,
          target_path VARCHAR(255) NOT NULL DEFAULT '/checkout',
          expires_at DATETIME NOT NULL,
          used_at DATETIME NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_fa_handoff_expires (expires_at),
          INDEX idx_fa_handoff_customer (customer_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
    })().catch((err) => {
      handoffTablePromise = null;
      throw err;
    });
  }
  return handoffTablePromise;
}

/**
 * Generates a cryptographically random, opaque, single-use handoff token valid for 60 seconds.
 * Only the SHA-256 hash is stored in MySQL; neither passwords nor session cookies are embedded.
 */
export async function createSignInHandoffToken(
  customerId: number,
  targetPath = "/checkout"
): Promise<{
  token: string;
  targetPath: string;
  expiresInSeconds: number;
}> {
  await ensureHandoffTable();
  const pool = getPool();
  const safeTarget = sanitizeHandoffTarget(targetPath);

  // Opportunistic cleanup of old expired/consumed rows
  await pool
    .query(
      `DELETE FROM fa_auth_handoff
       WHERE expires_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)
          OR (used_at IS NOT NULL AND used_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE))`
    )
    .catch(() => {});

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);

  await pool.query(
    `INSERT INTO fa_auth_handoff (token_hash, customer_id, target_path, expires_at)
     VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [tokenHash, customerId, safeTarget, HANDOFF_TTL_SECONDS]
  );

  return {
    token: rawToken,
    targetPath: safeTarget,
    expiresInSeconds: HANDOFF_TTL_SECONDS,
  };
}

/**
 * Atomically verifies and consumes a one-time handoff token inside a MySQL transaction.
 * Returns the active customer's SessionUser and sanitized target path, or null if
 * the token is missing, malformed, expired, already used, or the customer is inactive.
 */
export async function consumeSignInHandoffToken(
  rawToken?: string | null
): Promise<{ user: SessionUser; targetPath: string } | null> {
  const clean = String(rawToken || "").trim();
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(clean)) {
    return null;
  }

  await ensureHandoffTable();
  const pool = getPool();
  const tokenHash = hashToken(clean);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[row]] = await conn.query<RowDataPacket[]>(
      `SELECT token_hash, customer_id, target_path, used_at,
              (expires_at >= NOW()) AS is_unexpired
       FROM fa_auth_handoff
       WHERE token_hash = ?
       LIMIT 1
       FOR UPDATE`,
      [tokenHash]
    );

    if (!row || row.used_at !== null || Number(row.is_unexpired) !== 1) {
      await conn.commit();
      return null;
    }

    const [upd] = await conn.query<ResultSetHeader>(
      `UPDATE fa_auth_handoff
       SET used_at = NOW()
       WHERE token_hash = ? AND used_at IS NULL`,
      [tokenHash]
    );
    if (upd.affectedRows !== 1) {
      await conn.rollback();
      return null;
    }

    const customerId = Number(row.customer_id);
    const [[cust]] = await conn.query<RowDataPacket[]>(
      `SELECT customer_id, firstname, lastname, email, telephone, status
       FROM oc_customer
       WHERE customer_id = ? AND status = 1
       LIMIT 1`,
      [customerId]
    );

    if (!cust) {
      await conn.commit();
      return null;
    }

    await conn.commit();

    return {
      user: {
        customerId: Number(cust.customer_id),
        email: String(cust.email || ""),
        firstname: String(cust.firstname || ""),
        lastname: String(cust.lastname || ""),
        telephone: String(cust.telephone || ""),
      },
      targetPath: sanitizeHandoffTarget(String(row.target_path || "/checkout")),
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
