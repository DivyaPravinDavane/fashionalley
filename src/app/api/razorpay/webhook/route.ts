import crypto from "crypto";
import { NextResponse } from "next/server";
import { getRazorpayCredentials } from "@/lib/catalog";
import {
  finalizeRazorpayOrderPaid,
  markRazorpayOrderFailed,
  markRazorpayOrderRefunded,
} from "@/lib/orderService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") || "";

    const { webhookSecret, orderStatusId } = await getRazorpayCredentials();
    if (!webhookSecret) {
      console.error("Razorpay webhook secret not configured.");
      return NextResponse.json(
        { error: "Webhook secret not configured." },
        { status: 500 }
      );
    }

    const expectedSig = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    const event = JSON.parse(rawBody);
    const eventType = String(event?.event || "");
    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;
    const refundEntity = event?.payload?.refund?.entity;

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const rzpOrderId = String(paymentEntity?.order_id || orderEntity?.id || "");
      const rzpPaymentId = String(paymentEntity?.id || "");
      const opencartOrderId = Number(
        paymentEntity?.notes?.opencart_order_id ||
          orderEntity?.notes?.opencart_order_id ||
          0
      );

      if (rzpOrderId && rzpPaymentId) {
        const m = String(paymentEntity?.method || "").toUpperCase();
        let methodLabel = "Razorpay (UPI, Cards, NetBanking)";
        if (m === "UPI" && paymentEntity?.vpa) {
          methodLabel = `Razorpay UPI (${paymentEntity.vpa})`;
        } else if (m) {
          methodLabel = `Razorpay (${m})`;
        }

        await finalizeRazorpayOrderPaid({
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: rzpPaymentId,
          paymentMethod: methodLabel,
          orderStatusId,
          opencartOrderId: opencartOrderId > 0 ? opencartOrderId : undefined,
        });
      }
    } else if (eventType === "payment.failed") {
      const rzpOrderId = String(paymentEntity?.order_id || "");
      const reason = String(
        paymentEntity?.error_description ||
          paymentEntity?.error_reason ||
          "Payment failed"
      );
      if (rzpOrderId) {
        await markRazorpayOrderFailed(rzpOrderId, reason);
      }
    } else if (eventType === "refund.created" || eventType === "payment.refunded") {
      const rzpPaymentId = String(
        refundEntity?.payment_id || paymentEntity?.id || ""
      );
      const refundAmountPaise = Number(
        refundEntity?.amount || paymentEntity?.amount_refunded || 0
      );
      const paymentAmountPaise = Number(paymentEntity?.amount || 0);
      const fullRefund =
        paymentAmountPaise > 0
          ? refundAmountPaise >= paymentAmountPaise
          : eventType === "payment.refunded";

      if (rzpPaymentId) {
        await markRazorpayOrderRefunded(
          rzpPaymentId,
          Math.round(refundAmountPaise / 100),
          fullRefund
        );
      }
    }

    return NextResponse.json({ ok: true, event: eventType });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
