import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";
import { getAdminUser } from "@/lib/auth";

export async function GET() {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pool = getPool();
  const [orders] = await pool.query<RowDataPacket[]>(`
    SELECT o.order_id, o.firstname, o.lastname, o.email, o.telephone, o.total,
           o.order_status_id, o.payment_method, o.razorpay_payment_id,
           o.payment_company, o.payment_custom_field,
           o.date_added, os.name as status_name
    FROM oc_order o
    LEFT JOIN oc_order_status os ON o.order_status_id = os.order_status_id AND os.language_id = 1
    ORDER BY o.order_id DESC
    LIMIT 35
  `);
  const enrichedOrders = orders.map((o) => {
    let gstNumber = "";
    try {
      const parsed = JSON.parse(String(o.payment_custom_field || "{}"));
      if (parsed && typeof parsed["2"] === "string") {
        gstNumber = parsed["2"].trim();
      }
    } catch {
      // ignore invalid JSON
    }
    return { ...o, gst_number: gstNumber };
  });
  const [statuses] = await pool.query<RowDataPacket[]>(
    `SELECT order_status_id, name FROM oc_order_status WHERE language_id = 1 ORDER BY order_status_id`
  );
  return NextResponse.json({ orders: enrichedOrders, statuses });
}

export async function PUT(req: Request) {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { orderId, orderStatusId, comment } = await req.json();
  const oid = Number(orderId);
  const sid = Number(orderStatusId);
  if (!oid || !sid) {
    return NextResponse.json({ error: "orderId and orderStatusId required" }, { status: 400 });
  }
  const pool = getPool();
  await pool.query(
    `UPDATE oc_order SET order_status_id = ?, date_modified = NOW() WHERE order_id = ?`,
    [sid, oid]
  );
  await pool.query(
    `INSERT INTO oc_order_history (order_id, order_status_id, notify, comment, date_added) VALUES (?, ?, 1, ?, NOW())`,
    [oid, sid, String(comment || "Updated via Admin Dashboard")]
  );
  return NextResponse.json({ ok: true });
}
