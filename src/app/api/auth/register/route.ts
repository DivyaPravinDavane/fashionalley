import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { getPool } from "@/lib/db";
import {
  SESSION_COOKIE,
  CART_SESSION_COOKIE,
  generateSalt,
  getSessionCookieOptions,
  hashOpenCartPassword,
  signSession,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const firstname = String(body.firstname || "").trim();
    const lastname = String(body.lastname || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const telephone = String(body.telephone || "").trim();
    const password = String(body.password || "");

    const phoneDigits = telephone.replace(/\D/g, "");
    const phoneLast10 = phoneDigits.length >= 10 ? phoneDigits.slice(-10) : phoneDigits;

    if (!firstname || !email || phoneLast10.length < 10 || password.length < 6) {
      return NextResponse.json(
        { error: "Please provide name, email, valid 10-digit phone number, and password (6+ chars)." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const [[existingEmail]] = await pool.query<RowDataPacket[]>(
      `SELECT customer_id FROM oc_customer WHERE LOWER(email) = LOWER(?) LIMIT 1`,
      [email]
    );
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const [[existingPhone]] = await pool.query<RowDataPacket[]>(
      `SELECT customer_id FROM oc_customer
       WHERE status = 1
         AND RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(telephone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', ''), 10) = ?
       LIMIT 1`,
      [phoneLast10]
    );
    if (existingPhone) {
      return NextResponse.json(
        { error: "An account with this phone number already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    const salt = generateSalt(9);
    const hashed = hashOpenCartPassword(password, salt);

    const [custRes] = await pool.query<ResultSetHeader>(
      `INSERT INTO oc_customer (
        customer_group_id, store_id, language_id, firstname, lastname, email, telephone, fax,
        password, salt, cart, wishlist, newsletter, address_id, custom_field, ip, status, safe,
        token, code, date_added, otp
      ) VALUES (
        1, 0, 1, ?, ?, ?, ?, '',
        ?, ?, '', '', 1, 0, '[]', '127.0.0.1', 1, 1,
        '', '', NOW(), ''
      )`,
      [
        firstname.slice(0, 32),
        (lastname || ".").slice(0, 32),
        email.slice(0, 96),
        telephone.slice(0, 32),
        hashed,
        salt,
      ]
    );

    const customerId = custRes.insertId;

    // Save address/state/company/GSTIN whenever provided
    const companyName = String(body.company || "").trim().slice(0, 60);
    const gstNumber = String(body.gstNumber || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 15);
    const zoneId = Number(body.zoneId || 0);

    if (body.address1 || body.city || zoneId > 0 || companyName || gstNumber) {
      const addressCustomField = JSON.stringify({ "2": gstNumber });
      const [addrRes] = await pool.query<ResultSetHeader>(
        `INSERT INTO oc_address (
          customer_id, firstname, lastname, company, address_1, address_2, city, postcode, country_id, zone_id, custom_field
        ) VALUES (?, ?, ?, ?, ?, '', ?, ?, 99, ?, ?)`,
        [
          customerId,
          firstname.slice(0, 32),
          (lastname || ".").slice(0, 32),
          companyName,
          String(body.address1 || "").slice(0, 128),
          String(body.city || "").slice(0, 128),
          String(body.postcode || "").slice(0, 10),
          zoneId,
          addressCustomField,
        ]
      );
      await pool.query(`UPDATE oc_customer SET address_id = ? WHERE customer_id = ?`, [
        addrRes.insertId,
        customerId,
      ]);
    }

    const sessionUser = {
      customerId,
      email,
      firstname,
      lastname: lastname || ".",
      telephone,
    };

    const cartSid = cookies().get(CART_SESSION_COOKIE)?.value;
    if (cartSid) {
      await pool.query(
        `UPDATE oc_cart SET customer_id = ? WHERE customer_id = 0 AND session_id = ?`,
        [customerId, cartSid]
      );
    }

    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(SESSION_COOKIE, signSession(sessionUser), getSessionCookieOptions(req));
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Registration failed. Please check your details." },
      { status: 500 }
    );
  }
}
