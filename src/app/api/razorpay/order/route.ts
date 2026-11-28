import { NextResponse } from "next/server";
import { getRazorpayCredentials } from "@/lib/catalog";
import { calculateOrderTotals } from "@/lib/orderService";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const items = Array.isArray(body.items) ? body.items : [];
    const couponCode = body.couponCode ? String(body.couponCode) : undefined;

    const totals = await calculateOrderTotals(items, couponCode);
    const { keyId, keySecret } = await getRazorpayCredentials();

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay credentials are not configured on the server." },
        { status: 500 }
      );
    }

    const amountPaise = Math.round(totals.total * 100);
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `fa_${Date.now()}`,
        payment_capture: 1,
        notes: {
          store: "Fashion Alley",
          coupon: totals.appliedCoupon?.code || "NONE",
        },
      }),
    });

    const rzpData = await rzpRes.json();
    if (!rzpRes.ok || !rzpData.id) {
      console.error("Razorpay order creation failed:", rzpData);
      return NextResponse.json(
        { error: rzpData?.error?.description || "Unable to create Razorpay order." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      razorpayOrderId: rzpData.id,
      amountPaise,
      currency: "INR",
      keyId,
      ...totals,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to initiate payment.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
