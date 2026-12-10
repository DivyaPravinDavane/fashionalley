import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  getSessionCookieOptions,
  signSession,
} from "@/lib/auth";
import { SITE_URL } from "@/lib/catalog";
import { consumeSignInHandoffToken } from "@/lib/authHandoff";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function resolveOrigin(req: Request): string {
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

export async function GET(req: Request) {
  const origin = resolveOrigin(req);
  const securityHeaders = {
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
    "Referrer-Policy": "no-referrer",
  };

  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token");

    const consumed = await consumeSignInHandoffToken(token);
    if (!consumed) {
      return NextResponse.redirect(
        new URL("/login?redirect=/checkout&handoff=expired", origin),
        { status: 302, headers: securityHeaders }
      );
    }

    const destination = new URL(consumed.targetPath || "/checkout", origin);
    const res = NextResponse.redirect(destination, {
      status: 302,
      headers: securityHeaders,
    });

    res.cookies.set(
      SESSION_COOKIE,
      signSession(consumed.user),
      getSessionCookieOptions(req)
    );

    return res;
  } catch (err) {
    console.error("GET /api/auth/handoff/consume error:", err);
    return NextResponse.redirect(
      new URL("/login?redirect=/checkout&handoff=expired", origin),
      { status: 302, headers: securityHeaders }
    );
  }
}
