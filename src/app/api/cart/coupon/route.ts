import { NextResponse } from "next/server";
import { validateCouponCode } from "@/lib/catalog";

export async function POST(req: Request) {
  try {
    const { code, subtotal } = await req.json();
    const result = await validateCouponCode(String(code || ""), Number(subtotal || 0));
    return NextResponse.json(result, { status: result.valid ? 200 : 400 });
  } catch (err) {
    console.error("Coupon check error:", err);
    return NextResponse.json(
      { valid: false, message: "Could not verify coupon right now." },
      { status: 500 }
    );
  }
}
