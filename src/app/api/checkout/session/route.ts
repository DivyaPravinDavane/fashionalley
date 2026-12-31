import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  generateSessionToken,
  getCheckoutSessionByToken,
} from "@/lib/checkoutSession";
import {
  createOrUpdateCheckoutVisitOrder,
  markOrderAbandoned,
  markOrderMissedPayment,
  markRazorpayOrderFailed,
} from "@/lib/orderService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const sessionUser = getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
    }

    const rawText = await req.text();
    let body: Record<string, unknown> = {};
    try {
      body = rawText ? JSON.parse(rawText) : {};
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });
    }

    const action = String(body.action || "visit").trim().toLowerCase();
    const rawToken = String(body.sessionToken || "").trim();
    const sessionToken = rawToken || generateSessionToken();
    let opencartOrderId = Number(body.opencartOrderId || 0) || 0;
    const razorpayOrderId = String(body.razorpayOrderId || "").trim();
    const reason = String(body.reason || "").trim();

    if (opencartOrderId === 0 && rawToken) {
      const existing = await getCheckoutSessionByToken(rawToken);
      if (existing && Number(existing.customer_id) === sessionUser.customerId) {
        opencartOrderId = Number(existing.opencart_order_id || 0);
      }
    }

    if (action === "visit") {
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        return NextResponse.json({ ok: true, skipped: true });
      }
      const customerInput =
        body.customer && typeof body.customer === "object"
          ? (body.customer as Record<string, unknown>)
          : {};

      const result = await createOrUpdateCheckoutVisitOrder({
        sessionToken,
        existingOrderId: opencartOrderId > 0 ? opencartOrderId : undefined,
        customer: {
          customerId: sessionUser.customerId,
          firstname: String(customerInput.firstname || sessionUser.firstname || "Customer"),
          lastname: String(customerInput.lastname || sessionUser.lastname || "."),
          email: String(customerInput.email || sessionUser.email || ""),
          telephone: String(customerInput.telephone || sessionUser.telephone || ""),
          address1: String(customerInput.address1 || ""),
          address2: String(customerInput.address2 || ""),
          city: String(customerInput.city || ""),
          postcode: String(customerInput.postcode || ""),
          zoneId: Number(customerInput.zoneId || 0),
          zoneName: String(customerInput.zoneName || "Delhi"),
          company: String(customerInput.company || ""),
          gstNumber: String(customerInput.gstNumber || ""),
          couponCode: String(customerInput.couponCode || ""),
        },
        items: items as { productId: number; quantity: number }[],
      });

      return NextResponse.json({
        ok: true,
        sessionToken,
        opencartOrderId: result.orderId,
        paymentStatus: "NOT_PAID",
      });
    }

    if (action === "missed_payment") {
      await markOrderMissedPayment({
        opencartOrderId: opencartOrderId > 0 ? opencartOrderId : undefined,
        razorpayOrderId: razorpayOrderId || undefined,
        sessionToken,
        reason:
          reason || "Customer closed Razorpay checkout window without completing payment",
      });
      return NextResponse.json({
        ok: true,
        sessionToken,
        opencartOrderId,
        paymentStatus: "MISSED_PAYMENT",
      });
    }

    if (action === "payment_failed") {
      await markRazorpayOrderFailed(
        razorpayOrderId,
        reason || "Payment failed during Razorpay checkout",
        {
          opencartOrderId: opencartOrderId > 0 ? opencartOrderId : undefined,
          sessionToken,
        }
      );
      return NextResponse.json({
        ok: true,
        sessionToken,
        opencartOrderId,
        paymentStatus: "PAYMENT_FAILED",
      });
    }

    if (action === "abandoned") {
      await markOrderAbandoned({
        opencartOrderId: opencartOrderId > 0 ? opencartOrderId : undefined,
        sessionToken,
      });
      return NextResponse.json({
        ok: true,
        sessionToken,
        opencartOrderId,
        paymentStatus: "NOT_PAID",
      });
    }

    return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/checkout/session error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to record checkout session." },
      { status: 500 }
    );
  }
}
