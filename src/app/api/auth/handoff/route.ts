import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import { getSessionUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { SITE_URL } from "@/lib/catalog";
import {
  createSignInHandoffToken,
  sanitizeHandoffTarget,
} from "@/lib/authHandoff";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function resolveRequestOrigin(req: Request): string {
  const forwardedHost = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const proto = forwardedProto
      ? forwardedProto.split(",")[0].trim()
      : forwardedHost.startsWith("localhost") || forwardedHost.startsWith("127.0.0.1")
        ? "http"
        : "https";
    return `${proto}://${forwardedHost.split(",")[0].trim()}`;
  }
  try {
    return new URL(req.url).origin;
  } catch {
    return SITE_URL.replace(/\/+$/, "");
  }
}

export async function POST(req: Request) {
  const noStoreHeaders = {
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
  };

  try {
    const sessionUser = getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please sign in before opening checkout.", requireLogin: true },
        { status: 401, headers: noStoreHeaders }
      );
    }

    // Confirm customer account is still active in OpenCart
    const pool = getPool();
    const [[cust]] = await pool.query<RowDataPacket[]>(
      `SELECT customer_id FROM oc_customer WHERE customer_id = ? AND status = 1 LIMIT 1`,
      [sessionUser.customerId]
    );
    if (!cust) {
      return NextResponse.json(
        { error: "Account is inactive or unavailable.", requireLogin: true },
        { status: 401, headers: noStoreHeaders }
      );
    }

    let nextPath = "/checkout";
    try {
      const raw = await req.text();
      if (raw.trim()) {
        const body = JSON.parse(raw);
        if (body && typeof body.next === "string") {
          nextPath = sanitizeHandoffTarget(body.next);
        }
      }
    } catch {
      // Ignore empty/malformed optional body and default to /checkout
    }

    const { token, targetPath, expiresInSeconds } =
      await createSignInHandoffToken(sessionUser.customerId, nextPath);

    const origin = resolveRequestOrigin(req);
    const handoffUrl = `${origin}/api/auth/handoff/consume?token=${encodeURIComponent(token)}`;

    return NextResponse.json(
      {
        url: handoffUrl,
        expiresInSeconds,
        targetPath,
      },
      { status: 200, headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("POST /api/auth/handoff error:", err);
    return NextResponse.json(
      { error: "Unable to create checkout handoff link." },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
