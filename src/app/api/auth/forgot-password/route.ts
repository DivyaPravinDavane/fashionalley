import crypto from "crypto";
import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import {
  isSmsOtpConfigured,
  maskPhoneNumber,
  sendPhoneOtp,
} from "@/lib/sms";
import {
  ensurePasswordResetTable,
  findCustomerByPhone,
} from "@/lib/passwordReset";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawPhone = String(body.phone || body.identifier || "").trim();
    const digits = rawPhone.replace(/\D/g, "");

    if (digits.length < 10) {
      return NextResponse.json(
        { error: "Please enter your registered 10-digit phone number." },
        { status: 400 }
      );
    }

    const customer = await findCustomerByPhone(rawPhone);
    if (!customer) {
      return NextResponse.json(
        {
          error:
            "No active account found with that phone number. Please check and try again.",
        },
        { status: 404 }
      );
    }

    if (!isSmsOtpConfigured()) {
      return NextResponse.json(
        {
          error:
            "SMS OTP service is not configured yet on the server. Please add SMS/WhatsApp OTP credentials to enable phone verification codes.",
          code: "SMS_NOT_CONFIGURED",
        },
        { status: 503 }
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

    // Keep oc_customer.otp synced for OpenCart compatibility
    await pool.query(
      `UPDATE oc_customer SET otp = ? WHERE customer_id = ?`,
      [otp, customer.customer_id]
    );

    const targetPhone = String(customer.telephone || rawPhone).trim();
    const firstName = String(customer.firstname || "Customer");

    const sent = await sendPhoneOtp({
      phone: targetPhone,
      otp,
      firstName,
    });

    const maskedPhone = maskPhoneNumber(targetPhone);
    const channelLabel = sent.channel === "whatsapp" ? "WhatsApp" : "SMS";

    return NextResponse.json({
      ok: true,
      maskedPhone,
      channel: sent.channel,
      message: `A 6-digit verification code has been sent via ${channelLabel} to ${maskedPhone}.`,
    });
  } catch (err) {
    console.error("POST /api/auth/forgot-password error:", err);
    return NextResponse.json(
      {
        error:
          "Unable to send SMS verification code right now. Please try again shortly or contact support@fashionalley.co.in.",
      },
      { status: 500 }
    );
  }
}
