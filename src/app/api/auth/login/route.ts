import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";
import {
  SESSION_COOKIE,
  CART_SESSION_COOKIE,
  getSessionCookieOptions,
  signSession,
  verifyOpenCartPassword,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawPhone = String(body.phone || body.telephone || "").trim();
    const rawEmail = String(body.email || "").trim();
    const password = String(body.password || "");

    if ((!rawPhone && !rawEmail) || !password) {
      return NextResponse.json(
        { error: "Phone number and password are required." },
        { status: 400 }
      );
    }

    const pool = getPool();
    let candidates: RowDataPacket[] = [];

    if (rawPhone) {
      const digits = rawPhone.replace(/\D/g, "");
      const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
      if (last10.length < 10) {
        return NextResponse.json(
          { error: "Please enter a valid 10-digit phone number." },
          { status: 400 }
        );
      }

      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT customer_id, firstname, lastname, email, telephone, password, salt, status
         FROM oc_customer
         WHERE RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(telephone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', ''), 10) = ?
         ORDER BY status DESC, customer_id DESC
         LIMIT 10`,
        [last10]
      );
      candidates = rows;
    } else if (rawEmail) {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT customer_id, firstname, lastname, email, telephone, password, salt, status
         FROM oc_customer
         WHERE LOWER(email) = LOWER(?)
         ORDER BY status DESC, customer_id DESC
         LIMIT 5`,
        [rawEmail]
      );
      candidates = rows;
    }

    if (candidates.length === 0) {
      return NextResponse.json(
        {
          error:
            "No account found with this phone number. Please click 'Create an account' below to register first.",
        },
        { status: 401 }
      );
    }

    const activeCandidates = candidates.filter((u) => Number(u.status) === 1);
    if (activeCandidates.length === 0) {
      return NextResponse.json(
        { error: "This account is currently inactive. Please contact support." },
        { status: 401 }
      );
    }

    const user = activeCandidates.find((u) =>
      verifyOpenCartPassword(
        password,
        String(u.password || ""),
        String(u.salt || "")
      )
    );

    if (!user) {
      return NextResponse.json(
        { error: "Incorrect password. Please try again." },
        { status: 401 }
      );
    }

    const sessionUser = {
      customerId: Number(user.customer_id),
      email: String(user.email),
      firstname: String(user.firstname),
      lastname: String(user.lastname),
      telephone: String(user.telephone || ""),
    };

    // Merge guest oc_cart rows into customer_id
    const cartSid = cookies().get(CART_SESSION_COOKIE)?.value;
    if (cartSid) {
      await pool.query(
        `UPDATE oc_cart SET customer_id = ? WHERE customer_id = 0 AND session_id = ?`,
        [sessionUser.customerId, cartSid]
      );
    }

    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(SESSION_COOKIE, signSession(sessionUser), getSessionCookieOptions(req));
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
