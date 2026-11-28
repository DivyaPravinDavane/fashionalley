import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";
import {
  SESSION_COOKIE,
  CART_SESSION_COOKIE,
  signSession,
  verifyOpenCartPassword,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const [[user]] = await pool.query<RowDataPacket[]>(
      `SELECT customer_id, firstname, lastname, email, telephone, password, salt, status
       FROM oc_customer
       WHERE LOWER(email) = LOWER(?)
       LIMIT 1`,
      [String(email).trim()]
    );

    if (!user) {
      return NextResponse.json(
        {
          error:
            "No account found with this email. Please click 'Create an account' below to register first.",
        },
        { status: 401 }
      );
    }

    if (Number(user.status) !== 1) {
      return NextResponse.json(
        { error: "This account is currently inactive. Please contact support." },
        { status: 401 }
      );
    }

    const valid = verifyOpenCartPassword(
      String(password),
      String(user.password || ""),
      String(user.salt || "")
    );
    if (!valid) {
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
    res.cookies.set(SESSION_COOKIE, signSession(sessionUser), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
