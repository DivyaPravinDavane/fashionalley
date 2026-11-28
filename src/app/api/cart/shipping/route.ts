import { NextResponse } from "next/server";
import { getShippingConfig, getActiveCouponsList } from "@/lib/catalog";

export async function GET() {
  try {
    const [shipping, coupons] = await Promise.all([
      getShippingConfig(),
      getActiveCouponsList(),
    ]);
    return NextResponse.json({ shipping, coupons });
  } catch (err) {
    console.error("Shipping config error:", err);
    return NextResponse.json({
      shipping: { flatCost: 300, flatEnabled: true, freeTotal: 10000, freeEnabled: true },
      coupons: [],
    });
  }
}
