import { NextResponse } from "next/server";
import { getRazorpayCredentials, SITE_URL } from "@/lib/catalog";
import { getSessionUser } from "@/lib/auth";
import {
  attachRazorpayOrderId,
  calculateOrderTotals,
  createPendingRazorpayOrder,
} from "@/lib/orderService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const sessionUser = getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: "Please sign in to place an order.", requireLogin: true },
        { status: 401 }
      );
    }

    const body = await req.json();
    const items = Array.isArray(body.items) ? body.items : [];
    const couponCode = body.couponCode ? String(body.couponCode) : undefined;
    const customer = body.customer && typeof body.customer === "object" ? body.customer : null;
    const existingOrderId = Number(body.opencartOrderId || 0) || undefined;
    const sessionToken = body.sessionToken ? String(body.sessionToken).trim() : undefined;

    const { keyId, keySecret } = await getRazorpayCredentials();

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay credentials are not configured on the server." },
        { status: 500 }
      );
    }

    let opencartOrderId = 0;
    let totals;

    // Create a pre-payment pending order (order_status_id = 0) when customer details are present
    // so webhook / verify can always record the paid order even if browser closes during UPI redirect.
    if (customer && customer.firstname && customer.email && customer.address1) {
      const pending = await createPendingRazorpayOrder({
        customer: {
          ...customer,
          customerId: sessionUser.customerId,
          couponCode: couponCode || customer.couponCode || "",
        },
        items,
        existingOrderId,
        sessionToken,
      });
      opencartOrderId = pending.orderId;
      totals = pending;
    } else {
      totals = await calculateOrderTotals(items, couponCode);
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
        receipt: opencartOrderId > 0 ? `FA-${opencartOrderId}` : `fa_${Date.now()}`,
        payment_capture: 1,
        notes: {
          store: "Fashion Alley",
          site_url: SITE_URL,
          opencart_order_id: opencartOrderId > 0 ? String(opencartOrderId) : "",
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

    if (opencartOrderId > 0) {
      await attachRazorpayOrderId(opencartOrderId, String(rzpData.id), sessionToken);
    }

    return NextResponse.json({
      razorpayOrderId: rzpData.id,
      opencartOrderId,
      amountPaise,
      currency: "INR",
      keyId,
      siteUrl: SITE_URL,
      ...totals,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to initiate payment.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
