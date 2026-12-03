import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getSessionUser } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function GET() {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, address: null });
  }

  try {
    const pool = getPool();
    const [[addr]] = await pool.query<RowDataPacket[]>(
      `SELECT a.company, a.address_1, a.address_2, a.city, a.postcode, a.zone_id, a.custom_field, z.name as zone_name
       FROM oc_address a
       LEFT JOIN oc_zone z ON a.zone_id = z.zone_id
       WHERE a.customer_id = ?
       ORDER BY a.address_id DESC LIMIT 1`,
      [user.customerId]
    );
    return NextResponse.json({ user, address: addr || null });
  } catch {
    return NextResponse.json({ user, address: null });
  }
}
