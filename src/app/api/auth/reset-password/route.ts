import crypto from "crypto";
import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";
import { generateSalt, hashOpenCartPassword } from "@/lib/auth";
import {
  ensurePasswordResetTable,
  findCustomerByPhone,
} from "@/lib/passwordReset";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const phone = String(body.phone || body.identifier || "").trim();
    const code = String(body.code || "").replace(/\s+/g, "");
    const newPassword = String(body.newPassword || "");

    if (!phone || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Please enter your phone number and the 6-digit verification code." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const customer = await findCustomerByPhone(phone);
    if (!customer) {
      return NextResponse.json(
        { error: "Invalid verification code or phone number." },
        { status: 400 }
      );
    }

    await ensurePasswordResetTable();
    const pool = getPool();

    const [[resetRow]] = await pool.query<RowDataPacket[]>(
      `SELECT id, otp_hash, attempts, (expires_at >= NOW()) AS is_unexpired
       FROM fa_password_reset
       WHERE customer_id = ? AND used_at IS NULL
       ORDER BY id DESC
       LIMIT 1`,
      [customer.customer_id]
    );

    if (!resetRow || Number(resetRow.is_unexpired) !== 1 || Number(resetRow.attempts) >= 5) {
      return NextResponse.json(
        { error: "Verification code expired or too many attempts. Please request a new code." },
        { status: 400 }
      );
    }

    const submittedHash = crypto.createHash("sha256").update(code, "utf8").digest("hex");
    const expectedBuf = Buffer.from(String(resetRow.otp_hash), "utf8");
    const submittedBuf = Buffer.from(submittedHash, "utf8");

    if (
      expectedBuf.length !== submittedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, submittedBuf)
    ) {
      await pool.query(
        `UPDATE fa_password_reset SET attempts = attempts + 1 WHERE id = ?`,
        [resetRow.id]
      );
      return NextResponse.json(
        { error: "Incorrect verification code. Please check your phone and try again." },
        { status: 400 }
      );
    }

    const salt = generateSalt(9);
    const hashedPassword = hashOpenCartPassword(newPassword, salt);

    await pool.query(
      `UPDATE oc_customer SET password = ?, salt = ?, otp = '' WHERE customer_id = ?`,
      [hashedPassword, salt, customer.customer_id]
    );
    await pool.query(
      `UPDATE fa_password_reset SET used_at = NOW() WHERE id = ?`,
      [resetRow.id]
    );

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully! You can now sign in with your phone number and new password.",
    });
  } catch (err) {
    console.error("POST /api/auth/reset-password error:", err);
    return NextResponse.json(
      { error: "Unable to reset password right now. Please try again." },
      { status: 500 }
    );
  }
}
