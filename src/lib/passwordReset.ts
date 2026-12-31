import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";

export async function ensurePasswordResetTable() {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS fa_password_reset (
      id INT AUTO_INCREMENT PRIMARY KEY,
      customer_id INT NOT NULL,
      otp_hash CHAR(64) NOT NULL,
      expires_at DATETIME NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      used_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_fa_reset_customer (customer_id),
      INDEX idx_fa_reset_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

export async function findCustomerByPhone(phone: string) {
  const pool = getPool();
  const digits = String(phone || "").replace(/\D/g, "");
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  if (last10.length < 10) return null;

  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT customer_id, firstname, email, telephone, status
     FROM oc_customer
     WHERE status = 1
       AND RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(telephone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', ''), 10) = ?
     ORDER BY customer_id DESC
     LIMIT 1`,
    [last10]
  );
  return row || null;
}

export async function findCustomerByIdentifier(identifier: string) {
  const pool = getPool();
  const clean = identifier.trim();
  if (!clean) return null;

  if (clean.includes("@")) {
    const [[row]] = await pool.query<RowDataPacket[]>(
      `SELECT customer_id, firstname, email, telephone, status
       FROM oc_customer
       WHERE LOWER(email) = LOWER(?) AND status = 1
       LIMIT 1`,
      [clean]
    );
    return row || null;
  }

  return findCustomerByPhone(clean);
}
