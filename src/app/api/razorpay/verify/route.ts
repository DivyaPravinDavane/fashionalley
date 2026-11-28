import crypto from "crypto";
import { NextResponse } from "next/server";
import { getRazorpayCredentials } from "@/lib/catalog";
import { getSessionUser } from "@/lib/auth";
import { createOpenCartOrder } from "@/lib/orderService";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      customer,
      items,
    } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: "Missing Razorpay payment signature fields." },
        { status: 400 }
      );
    }

    const { keyId, keySecret } = await getRazorpayCredentials();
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

    // Fetch exact method details from Razorpay Payments API (UPI/GPay, Card, Netbanking, Wallet)
    let methodLabel = "Razorpay (UPI, Cards, NetBanking)";
    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const pRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(String(razorpay_payment_id))}`,
        { headers: { Authorization: `Basic ${auth}` } }
      );
      if (pRes.ok) {
        const pData = await pRes.json();
        const m = String(pData.method || "").toUpperCase();
        if (m === "UPI" && pData.vpa) {
          methodLabel = `Razorpay UPI (${pData.vpa})`;
        } else if (m) {
          methodLabel = `Razorpay (${m})`;
        }
      }
    } catch {
      // Non-fatal; signature already cryptographically verified
    }

    const sessionUser = getSessionUser();
    const order = await createOpenCartOrder({
      customer: {
        ...customer,
        customerId: sessionUser?.customerId || 0,
      },
      items,
      paymentMethod: methodLabel,
      paymentCode: "razorpay",
      orderStatusId: 1, // Paid Online
      razorpayOrderId: String(razorpay_order_id),
      razorpayPaymentId: String(razorpay_payment_id),
    });

    return NextResponse.json({
      ok: true,
      orderId: order.orderId,
      total: order.total,
      paymentMethod: methodLabel,
    });
  } catch (err: unknown) {
    console.error("Razorpay verify error:", err);
    const message = err instanceof Error ? err.message : "Failed to verify payment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
