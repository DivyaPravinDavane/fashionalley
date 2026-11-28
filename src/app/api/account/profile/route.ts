import { NextResponse } from "next/server";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { getPool } from "@/lib/db";
import { getSessionUser, SESSION_COOKIE, signSession } from "@/lib/auth";

export async function GET() {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pool = getPool();
  const [[cust]] = await pool.query<RowDataPacket[]>(
    `SELECT customer_id, firstname, lastname, email, telephone, newsletter, address_id
     FROM oc_customer WHERE customer_id = ? LIMIT 1`,
    [user.customerId]
  );
  const [[addr]] = await pool.query<RowDataPacket[]>(
    `SELECT address_id, address_1, address_2, city, postcode, zone_id
     FROM oc_address WHERE customer_id = ? ORDER BY address_id DESC LIMIT 1`,
    [user.customerId]
  );
  return NextResponse.json({ customer: cust || null, address: addr || null });
}

export async function PUT(req: Request) {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const firstname = String(body.firstname || user.firstname).trim().slice(0, 32);
    const lastname = String(body.lastname || user.lastname).trim().slice(0, 32);
    const telephone = String(body.telephone || "").trim().slice(0, 32);
    const newsletter = body.newsletter ? 1 : 0;

    const pool = getPool();
    await pool.query(
      `UPDATE oc_customer SET firstname = ?, lastname = ?, telephone = ?, newsletter = ? WHERE customer_id = ?`,
      [firstname, lastname, telephone, newsletter, user.customerId]
    );

    if (body.address1 && body.city) {
      const [[existingAddr]] = await pool.query<RowDataPacket[]>(
        `SELECT address_id FROM oc_address WHERE customer_id = ? ORDER BY address_id DESC LIMIT 1`,
        [user.customerId]
      );
      if (existingAddr) {
        await pool.query(
          `UPDATE oc_address SET firstname = ?, lastname = ?, address_1 = ?, address_2 = ?, city = ?, postcode = ?, zone_id = ? WHERE address_id = ?`,
          [
            firstname,
            lastname,
            String(body.address1).slice(0, 128),
            String(body.address2 || "").slice(0, 128),
            String(body.city).slice(0, 128),
            String(body.postcode || "").slice(0, 10),
            Number(body.zoneId || 0),
            existingAddr.address_id,
          ]
        );
      } else {
        const [ins] = await pool.query<ResultSetHeader>(
          `INSERT INTO oc_address (customer_id, firstname, lastname, company, address_1, address_2, city, postcode, country_id, zone_id, custom_field)
           VALUES (?, ?, ?, '', ?, ?, ?, ?, 99, ?, '[]')`,
          [
            user.customerId,
            firstname,
            lastname,
            String(body.address1).slice(0, 128),
            String(body.address2 || "").slice(0, 128),
            String(body.city).slice(0, 128),
            String(body.postcode || "").slice(0, 10),
            Number(body.zoneId || 0),
          ]
        );
        await pool.query(`UPDATE oc_customer SET address_id = ? WHERE customer_id = ?`, [
          ins.insertId,
          user.customerId,
        ]);
      }
    }

    const updatedUser = { ...user, firstname, lastname, telephone };
    const res = NextResponse.json({ ok: true, user: updatedUser });
    res.cookies.set(SESSION_COOKIE, signSession(updatedUser), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch (err) {
    console.error("PUT /api/account/profile error:", err);
    return NextResponse.json({ error: "Failed to save profile" }, { status: 500 });
  }
}
