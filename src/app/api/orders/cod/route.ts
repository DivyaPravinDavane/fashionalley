import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createOpenCartOrder } from "@/lib/orderService";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sessionUser = getSessionUser();

    if (!body.customer?.firstname || !body.customer?.email || !body.customer?.address1) {
      return NextResponse.json(
        { error: "Please complete all required checkout fields." },
        { status: 400 }
      );
    }

    const order = await createOpenCartOrder({
      customer: {
        ...body.customer,
        customerId: sessionUser?.customerId || 0,
      },
      items: body.items || [],
      paymentMethod: "Cash On Delivery",
      paymentCode: "cod",
      orderStatusId: 2, // Processing
    });

    return NextResponse.json({ ok: true, orderId: order.orderId, total: order.total });
  } catch (err: unknown) {
    console.error("COD checkout error:", err);
    const message = err instanceof Error ? err.message : "Checkout failed.";
    const status = /stock|available/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
