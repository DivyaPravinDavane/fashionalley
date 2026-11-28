import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";
import {
  ADMIN_COOKIE,
  getAdminUser,
  signAdminToken,
  verifyOpenCartPassword,
} from "@/lib/auth";

export async function GET() {
  return NextResponse.json({ admin: getAdminUser() });
}

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const [[user]] = await pool.query<RowDataPacket[]>(
      `SELECT user_id, username, firstname, lastname, password, salt, status
       FROM oc_user WHERE LOWER(username) = LOWER(?) LIMIT 1`,
      [String(username).trim()]
    );

    if (!user || Number(user.status) !== 1) {
      return NextResponse.json(
        { error: "Invalid admin username or inactive account." },
        { status: 401 }
      );
    }

    const valid = verifyOpenCartPassword(
      String(password),
      String(user.password || ""),
      String(user.salt || "")
    );
    if (!valid) {
      return NextResponse.json({ error: "Incorrect admin password." }, { status: 401 });
    }

    const admin = {
      userId: Number(user.user_id),
      username: String(user.username),
      firstname: String(user.firstname),
      lastname: String(user.lastname),
    };

    const res = NextResponse.json({ admin });
    res.cookies.set(ADMIN_COOKIE, signAdminToken(admin), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    console.error("Admin login error:", err);
    return NextResponse.json({ error: "Admin sign-in failed." }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
