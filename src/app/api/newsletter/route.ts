import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getPool } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    const clean = String(email || "").trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const [[existing]] = await pool.query<RowDataPacket[]>(
      `SELECT news_id FROM oc_newsletter_custom_popup WHERE LOWER(news_email) = ? LIMIT 1`,
      [clean]
    );

    if (!existing) {
      await pool.query(
        `INSERT INTO oc_newsletter_custom_popup (news_email, news_create_date, news_status, confirm_mail)
         VALUES (?, NOW(), 1, 1)`,
        [clean]
      );
    }

    await pool.query(
      `UPDATE oc_customer SET newsletter = 1 WHERE LOWER(email) = ?`,
      [clean]
    );

    return NextResponse.json({
      ok: true,
      message: "Subscribed! Your email has been saved to Fashion Alley.",
    });
  } catch (err) {
    console.error("Newsletter error:", err);
    return NextResponse.json(
      { error: "Unable to subscribe right now." },
      { status: 500 }
    );
  }
}
