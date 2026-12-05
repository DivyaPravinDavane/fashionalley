import { NextResponse } from "next/server";
import { getShippingConfig, getActiveCouponsList } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const [shipping, coupons] = await Promise.all([
      getShippingConfig(),
      getActiveCouponsList(),
    ]);
    return NextResponse.json(
      { shipping, coupons },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("Shipping config error:", err);
    return NextResponse.json(
      {
        shipping: { flatCost: 300, flatEnabled: true, freeTotal: 10000, freeEnabled: true },
        coupons: [],
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
