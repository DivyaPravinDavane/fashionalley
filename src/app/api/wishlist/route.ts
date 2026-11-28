import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json(
      { authenticated: false, productIds: [] },
      { status: 401 }
    );
  }
  try {
    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT product_id FROM oc_customer_wishlist WHERE customer_id = ? ORDER BY date_added DESC`,
      [user.customerId]
    );
    return NextResponse.json({
      authenticated: true,
      productIds: rows.map((r) => Number(r.product_id)),
    });
  } catch (err) {
    console.error("GET /api/wishlist error:", err);
    return NextResponse.json({ authenticated: true, productIds: [] });
  }
}

export async function POST(req: Request) {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to like and save products.", requireLogin: true },
      { status: 401 }
    );
  }
  try {
    const { productId } = await req.json();
    const pid = Number(productId);
    if (!Number.isFinite(pid) || pid <= 0) {
      return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
    }

    const pool = getPool();
    const [[existing]] = await pool.query<RowDataPacket[]>(
      `SELECT product_id FROM oc_customer_wishlist WHERE customer_id = ? AND product_id = ? LIMIT 1`,
      [user.customerId, pid]
    );

    let saved = false;
    if (existing) {
      await pool.query(
        `DELETE FROM oc_customer_wishlist WHERE customer_id = ? AND product_id = ?`,
        [user.customerId, pid]
      );
      saved = false;
    } else {
      await pool.query(
        `INSERT INTO oc_customer_wishlist (customer_id, product_id, date_added) VALUES (?, ?, NOW())`,
        [user.customerId, pid]
      );
      saved = true;
    }

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT product_id FROM oc_customer_wishlist WHERE customer_id = ? ORDER BY date_added DESC`,
      [user.customerId]
    );
    return NextResponse.json({
      saved,
      productIds: rows.map((r) => Number(r.product_id)),
    });
  } catch (err) {
    console.error("POST /api/wishlist error:", err);
    return NextResponse.json({ error: "Wishlist update failed" }, { status: 500 });
  }
}
