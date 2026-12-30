import crypto from "crypto";
import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/mailer";
import {
  ensurePasswordResetTable,
  findCustomerByIdentifier,
} from "@/lib/passwordReset";

export const dynamic = "force-dynamic";

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***";
  const prefix = user.slice(0, Math.min(2, user.length));
  return `${prefix}${"*".repeat(Math.max(2, user.length - prefix.length))}@${domain}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const identifier = String(body.identifier || "").trim();
    if (!identifier) {
      return NextResponse.json(
        { error: "Please enter your registered email address or phone number." },
        { status: 400 }
      );
    }

    const customer = await findCustomerByIdentifier(identifier);
    if (!customer || !customer.email) {
      return NextResponse.json(
        {
          error:
            "No active account found with that email or phone number. Please check and try again.",
        },
        { status: 404 }
      );
    }

    await ensurePasswordResetTable();
    const pool = getPool();

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash("sha256").update(otp, "utf8").digest("hex");

    // Invalidate any previous unused codes for this customer
    await pool.query(
      `UPDATE fa_password_reset SET used_at = NOW() WHERE customer_id = ? AND used_at IS NULL`,
      [customer.customer_id]
    );

    await pool.query(
      `INSERT INTO fa_password_reset (customer_id, otp_hash, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [customer.customer_id, otpHash]
    );

    const firstName = String(customer.firstname || "Customer");
    const email = String(customer.email).trim();

    await sendTransactionalEmail({
      to: email,
      subject: `Fashion Alley — Your Password Reset Code: ${otp}`,
      text: `Hi ${firstName},\n\nYour Fashion Alley password reset verification code is: ${otp}\n\nThis code is valid for 10 minutes. If you did not request this, you can safely ignore this email.\n\n— Fashion Alley`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #FFF9F5; border: 1px solid #EED2CC; border-radius: 16px; color: #482B25;">
          <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #8A6B63; margin: 0;">FASHION ALLEY</p>
          <h2 style="font-family: Georgia, serif; margin: 8px 0 16px; color: #482B25;">Reset Your Password</h2>
          <p style="font-size: 14px; line-height: 1.6;">Hi ${firstName},</p>
          <p style="font-size: 14px; line-height: 1.6;">Use this 6-digit verification code to reset your Fashion Alley account password:</p>
          <div style="margin: 20px 0; padding: 16px; background: #FFFFFF; border: 1px solid #EED2CC; border-radius: 12px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #482B25;">
            ${otp}
          </div>
          <p style="font-size: 12px; color: #8A6B63;">This code expires in 10 minutes. If you didn&apos;t request a password reset, please ignore this email.</p>
        </div>
      `,
    });

    return NextResponse.json({
      ok: true,
      maskedEmail: maskEmail(email),
      message: `A 6-digit verification code has been sent to ${maskEmail(email)}.`,
    });
  } catch (err) {
    console.error("POST /api/auth/forgot-password error:", err);
    return NextResponse.json(
      {
        error:
          "Unable to send reset code right now. Please try again shortly or contact support@fashionalley.co.in.",
      },
      { status: 500 }
    );
  }
}
