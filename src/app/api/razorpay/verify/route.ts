import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getRazorpayCredentials } from "@/lib/catalog";
import { getSessionUser, CART_SESSION_COOKIE } from "@/lib/auth";
import { finalizeRazorpayOrderPaid } from "@/lib/orderService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const sessionUser = getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please sign in to complete your order.", requireLogin: true },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      opencartOrderId,
      sessionToken,
      customer,
      items,
    } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: "Missing Razorpay payment signature fields." },
        { status: 400 }
      );
    }

    const { keyId, keySecret, orderStatusId } = await getRazorpayCredentials();
    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay credentials are not configured on the server." },
        { status: 500 }
      );
    }

    const expectedSig = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    // Fetch exact method & status from Razorpay Payments API (and auto-capture if authorized)
    let methodLabel = "Razorpay (UPI, Cards, NetBanking)";
    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const pRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(String(razorpay_payment_id))}`,
        { headers: { Authorization: `Basic ${auth}` } }
      );
      if (pRes.ok) {
        const pData = await pRes.json();
        if (pData.order_id && String(pData.order_id) !== String(razorpay_order_id)) {
          return NextResponse.json(
            { error: "Payment order mismatch." },
            { status: 400 }
          );
        }
        if (pData.status === "failed") {
          return NextResponse.json(
            { error: pData.error_description || "Payment failed at Razorpay." },
            { status: 400 }
          );
        }
        // Auto-capture if Razorpay left payment in authorized state
        if (pData.status === "authorized" && Number(pData.amount) > 0) {
          await fetch(
            `https://api.razorpay.com/v1/payments/${encodeURIComponent(String(razorpay_payment_id))}/capture`,
            {
              method: "POST",
              headers: {
                Authorization: `Basic ${auth}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                amount: Number(pData.amount),
                currency: pData.currency || "INR",
              }),
            }
          ).catch(() => {});
        }

        const m = String(pData.method || "").toUpperCase();
        if (m === "UPI" && pData.vpa) {
          methodLabel = `Razorpay UPI (${pData.vpa})`;
        } else if (m) {
          methodLabel = `Razorpay (${m})`;
        }
      }
    } catch {
      // Non-fatal; HMAC signature already cryptographically verified
    }

    const cartSessionId = cookies().get(CART_SESSION_COOKIE)?.value || undefined;

    const result = await finalizeRazorpayOrderPaid({
      razorpayOrderId: String(razorpay_order_id),
      razorpayPaymentId: String(razorpay_payment_id),
      paymentMethod: methodLabel,
      orderStatusId,
      opencartOrderId: Number(opencartOrderId || 0) || undefined,
      sessionToken: sessionToken ? String(sessionToken).trim() : undefined,
      cartSessionId,
      fallbackCustomer: customer
        ? {
            ...customer,
            customerId: sessionUser.customerId,
          }
        : undefined,
      fallbackItems: Array.isArray(items) ? items : undefined,
    });

    if (!result) {
      return NextResponse.json(
        { error: "Could not locate or create order for verified payment." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      orderId: result.orderId,
      total: result.total,
      paymentMethod: result.paymentMethod,
    });
  } catch (err: unknown) {
    console.error("Razorpay verify error:", err);
    const message = err instanceof Error ? err.message : "Failed to verify payment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
