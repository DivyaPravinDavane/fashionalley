import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getPool, decodeHtmlEntities } from "@/lib/db";
import { getAdminUser } from "@/lib/auth";
import { getShippingConfig } from "@/lib/catalog";

export async function GET() {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pool = getPool();
  const [shipping, [coupons], [infos]] = await Promise.all([
    getShippingConfig(),
    pool.query<RowDataPacket[]>(`SELECT coupon_id, name, code, type, discount, shipping, total, status FROM oc_coupon ORDER BY coupon_id DESC`),
    pool.query<RowDataPacket[]>(
      `SELECT i.information_id, id.title, id.description FROM oc_information i JOIN oc_information_description id ON i.information_id = id.information_id AND id.language_id = 1 ORDER BY i.information_id ASC`
    ),
  ]);
  return NextResponse.json({
    shipping,
    coupons,
    infos: infos.map((i) => ({
      informationId: Number(i.information_id),
      title: decodeHtmlEntities(String(i.title || "")),
      description: decodeHtmlEntities(String(i.description || "")),
    })),
  });
}

export async function PUT(req: Request) {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const pool = getPool();

  if (body.action === "shipping") {
    await pool.query(
      `UPDATE oc_setting SET \`value\` = ? WHERE \`key\` = 'shipping_flat_cost'`,
      [String(Number(body.flatCost || 0))]
    );
    await pool.query(
      `UPDATE oc_setting SET \`value\` = ? WHERE \`key\` = 'shipping_free_total'`,
      [String(Number(body.freeTotal || 0))]
    );
    return NextResponse.json({ ok: true });
  }

  if (body.action === "coupon") {
    const code = String(body.code || "").trim().toUpperCase();
    const name = String(body.name || code).trim();
    const type = body.type === "F" ? "F" : "P";
    const discount = Number(body.discount || 0);
    const total = Number(body.minTotal || 0);
    const shipping = body.freeShipping ? 1 : 0;
    if (!code) {
      return NextResponse.json({ error: "Coupon code required" }, { status: 400 });
    }
    await pool.query(
      `INSERT INTO oc_coupon (name, code, type, discount, logged, shipping, total, date_start, date_end, uses_total, uses_customer, status, date_added)
       VALUES (?, ?, ?, ?, 0, ?, ?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 YEAR), 1000, '10', 1, NOW())`,
      [name, code, type, discount, shipping, total]
    );
    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggleCoupon") {
    await pool.query(`UPDATE oc_coupon SET status = ? WHERE coupon_id = ?`, [
      body.status ? 1 : 0,
      Number(body.couponId),
    ]);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "info") {
    await pool.query(
      `UPDATE oc_information_description SET title = ?, description = ? WHERE information_id = ? AND language_id = 1`,
      [
        String(body.title || "").slice(0, 64),
        String(body.description || ""),
        Number(body.informationId),
      ]
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
