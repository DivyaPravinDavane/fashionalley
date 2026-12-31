import crypto from "crypto";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { getPool } from "./db";

export type CheckoutPaymentStatus =
  | "NOT_PAID"
  | "MISSED_PAYMENT"
  | "PAYMENT_FAILED"
  | "PAID"
  | "COD_UNPAID";

/**
 * OpenCart oc_order_status IDs in u429707256_fashion_db:
 *   0  = Missing Orders (OpenCart standard draft)
 *   1  = Paid Online
 *   2  = Processing (COD)
 *   10 = Failed
 *   18 = Un-Paid
 */
export const OC_STATUS = {
  MISSING: 0,
  PAID_ONLINE: 1,
  PROCESSING: 2,
  FAILED: 10,
  UNPAID: 18,
} as const;

let tableEnsured = false;

export async function ensureCheckoutSessionTable() {
  if (tableEnsured) return;
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS fa_checkout_sessions (
      session_id INT AUTO_INCREMENT PRIMARY KEY,
      session_token VARCHAR(64) NOT NULL UNIQUE,
      customer_id INT NOT NULL DEFAULT 0,
      customer_name VARCHAR(128) NOT NULL DEFAULT '',
      email VARCHAR(96) NOT NULL DEFAULT '',
      telephone VARCHAR(32) NOT NULL DEFAULT '',
      opencart_order_id INT NOT NULL DEFAULT 0,
      razorpay_order_id VARCHAR(64) NOT NULL DEFAULT '',
      razorpay_payment_id VARCHAR(64) NOT NULL DEFAULT '',
      payment_method VARCHAR(96) NOT NULL DEFAULT 'Checkout Visit',
      payment_status ENUM('NOT_PAID','MISSED_PAYMENT','PAYMENT_FAILED','PAID','COD_UNPAID') NOT NULL DEFAULT 'NOT_PAID',
      opencart_status_id INT NOT NULL DEFAULT 18,
      opencart_status_name VARCHAR(64) NOT NULL DEFAULT 'Un-Paid',
      item_count INT NOT NULL DEFAULT 0,
      cart_subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      status_note VARCHAR(255) NOT NULL DEFAULT '',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_fa_cs_customer (customer_id),
      INDEX idx_fa_cs_order (opencart_order_id),
      INDEX idx_fa_cs_rzp (razorpay_order_id),
      INDEX idx_fa_cs_status (payment_status),
      INDEX idx_fa_cs_updated (updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  tableEnsured = true;
}

export function generateSessionToken(): string {
  return `cs_${crypto.randomBytes(16).toString("hex")}`;
}

export async function upsertCheckoutSession(params: {
  sessionToken: string;
  customerId: number;
  customerName: string;
  email: string;
  telephone: string;
  opencartOrderId?: number;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentMethod: string;
  paymentStatus: CheckoutPaymentStatus;
  opencartStatusId: number;
  opencartStatusName: string;
  itemCount?: number;
  cartSubtotal?: number;
  totalAmount?: number;
  statusNote: string;
}) {
  await ensureCheckoutSessionTable();
  const pool = getPool();

  await pool.query<ResultSetHeader>(
    `
    INSERT INTO fa_checkout_sessions (
      session_token, customer_id, customer_name, email, telephone,
      opencart_order_id, razorpay_order_id, razorpay_payment_id,
      payment_method, payment_status, opencart_status_id, opencart_status_name,
      item_count, cart_subtotal, total_amount, status_note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    ON DUPLICATE KEY UPDATE
      customer_id = IF(VALUES(customer_id) > 0, VALUES(customer_id), customer_id),
      customer_name = IF(VALUES(customer_name) != '', VALUES(customer_name), customer_name),
      email = IF(VALUES(email) != '', VALUES(email), email),
      telephone = IF(VALUES(telephone) != '', VALUES(telephone), telephone),
      opencart_order_id = IF(VALUES(opencart_order_id) > 0, VALUES(opencart_order_id), opencart_order_id),
      razorpay_order_id = IF(VALUES(razorpay_order_id) != '', VALUES(razorpay_order_id), razorpay_order_id),
      razorpay_payment_id = IF(VALUES(razorpay_payment_id) != '', VALUES(razorpay_payment_id), razorpay_payment_id),
      payment_method = IF(payment_status = 'PAID', payment_method, VALUES(payment_method)),
      payment_status = IF(payment_status = 'PAID', 'PAID', VALUES(payment_status)),
      opencart_status_id = IF(payment_status = 'PAID', opencart_status_id, VALUES(opencart_status_id)),
      opencart_status_name = IF(payment_status = 'PAID', opencart_status_name, VALUES(opencart_status_name)),
      item_count = IF(VALUES(item_count) > 0, VALUES(item_count), item_count),
      cart_subtotal = IF(VALUES(cart_subtotal) > 0, VALUES(cart_subtotal), cart_subtotal),
      total_amount = IF(VALUES(total_amount) > 0, VALUES(total_amount), total_amount),
      status_note = IF(payment_status = 'PAID', status_note, VALUES(status_note)),
      updated_at = NOW()
    `,
    [
      params.sessionToken.slice(0, 64),
      params.customerId || 0,
      params.customerName.slice(0, 128),
      params.email.slice(0, 96),
      params.telephone.slice(0, 32),
      params.opencartOrderId || 0,
      (params.razorpayOrderId || "").slice(0, 64),
      (params.razorpayPaymentId || "").slice(0, 64),
      params.paymentMethod.slice(0, 96),
      params.paymentStatus,
      params.opencartStatusId,
      params.opencartStatusName.slice(0, 64),
      params.itemCount || 0,
      params.cartSubtotal || 0,
      params.totalAmount || 0,
      params.statusNote.slice(0, 255),
    ]
  );
}

export async function syncCheckoutSessionByOrder(params: {
  sessionToken?: string;
  opencartOrderId?: number;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentMethod?: string;
  paymentStatus: CheckoutPaymentStatus;
  opencartStatusId: number;
  opencartStatusName: string;
  statusNote: string;
}) {
  await ensureCheckoutSessionTable();
  const pool = getPool();

  let targetRow: RowDataPacket | undefined;
  if (params.sessionToken) {
    const [[r]] = await pool.query<RowDataPacket[]>(
      `SELECT session_id, payment_status FROM fa_checkout_sessions WHERE session_token = ? LIMIT 1`,
      [params.sessionToken]
    );
    targetRow = r;
  }
  if (!targetRow && params.opencartOrderId && params.opencartOrderId > 0) {
    const [[r]] = await pool.query<RowDataPacket[]>(
      `SELECT session_id, payment_status FROM fa_checkout_sessions WHERE opencart_order_id = ? ORDER BY session_id DESC LIMIT 1`,
      [params.opencartOrderId]
    );
    targetRow = r;
  }
  if (!targetRow && params.razorpayOrderId) {
    const [[r]] = await pool.query<RowDataPacket[]>(
      `SELECT session_id, payment_status FROM fa_checkout_sessions WHERE razorpay_order_id = ? ORDER BY session_id DESC LIMIT 1`,
      [params.razorpayOrderId]
    );
    targetRow = r;
  }

  if (targetRow) {
    // Never downgrade an already PAID session
    if (String(targetRow.payment_status) === "PAID" && params.paymentStatus !== "PAID") {
      return;
    }

    await pool.query(
      `
      UPDATE fa_checkout_sessions
      SET opencart_order_id = IF(? > 0, ?, opencart_order_id),
          razorpay_order_id = IF(? != '', ?, razorpay_order_id),
          razorpay_payment_id = IF(? != '', ?, razorpay_payment_id),
          payment_method = IF(? != '', ?, payment_method),
          payment_status = ?,
          opencart_status_id = ?,
          opencart_status_name = ?,
          status_note = ?,
          updated_at = NOW()
      WHERE session_id = ?
      `,
      [
        params.opencartOrderId || 0,
        params.opencartOrderId || 0,
        params.razorpayOrderId || "",
        params.razorpayOrderId || "",
        params.razorpayPaymentId || "",
        params.razorpayPaymentId || "",
        params.paymentMethod || "",
        params.paymentMethod || "",
        params.paymentStatus,
        params.opencartStatusId,
        params.opencartStatusName.slice(0, 64),
        params.statusNote.slice(0, 255),
        Number(targetRow.session_id),
      ]
    );
    return;
  }

  // If no session row existed yet (e.g. webhook fired for an order created directly), create one from oc_order
  if (params.opencartOrderId && params.opencartOrderId > 0) {
    const [[ord]] = await pool.query<RowDataPacket[]>(
      `SELECT customer_id, firstname, lastname, email, telephone, total, razorpay_order_id, razorpay_payment_id, payment_method
       FROM oc_order WHERE order_id = ? LIMIT 1`,
      [params.opencartOrderId]
    );
    if (ord) {
      await upsertCheckoutSession({
        sessionToken: params.sessionToken || `ord_${params.opencartOrderId}_${Date.now()}`,
        customerId: Number(ord.customer_id || 0),
        customerName: `${ord.firstname || ""} ${ord.lastname || ""}`.trim(),
        email: String(ord.email || ""),
        telephone: String(ord.telephone || ""),
        opencartOrderId: params.opencartOrderId,
        razorpayOrderId: params.razorpayOrderId || String(ord.razorpay_order_id || ""),
        razorpayPaymentId: params.razorpayPaymentId || String(ord.razorpay_payment_id || ""),
        paymentMethod: params.paymentMethod || String(ord.payment_method || "Razorpay"),
        paymentStatus: params.paymentStatus,
        opencartStatusId: params.opencartStatusId,
        opencartStatusName: params.opencartStatusName,
        totalAmount: Number(ord.total || 0),
        statusNote: params.statusNote,
      });
    }
  }
}

export async function getCheckoutSessionByToken(sessionToken: string) {
  await ensureCheckoutSessionTable();
  const pool = getPool();
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM fa_checkout_sessions WHERE session_token = ? LIMIT 1`,
    [sessionToken]
  );
  return row || null;
}
