import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUser, CART_SESSION_COOKIE } from "@/lib/auth";
import { createOpenCartOrder } from "@/lib/orderService";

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

    if (!body.customer?.firstname || !body.customer?.email || !body.customer?.address1) {
      return NextResponse.json(
        { error: "Please complete all required checkout fields." },
        { status: 400 }
      );
    }

    const cartSessionId = cookies().get(CART_SESSION_COOKIE)?.value || undefined;

    const order = await createOpenCartOrder({
      customer: {
        ...body.customer,
        customerId: sessionUser.customerId,
      },
      items: body.items || [],
      paymentMethod: "Cash On Delivery (Not Paid)",
      paymentCode: "cod",
      orderStatusId: 2, // Processing
      cartSessionId,
      existingOrderId: Number(body.opencartOrderId || 0) || undefined,
      sessionToken: body.sessionToken ? String(body.sessionToken).trim() : undefined,
    });

    return NextResponse.json({ ok: true, orderId: order.orderId, total: order.total });
  } catch (err: unknown) {
    console.error("COD checkout error:", err);
    const message = err instanceof Error ? err.message : "Checkout failed.";
    const status = /stock|available/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
