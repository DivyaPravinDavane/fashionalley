import { NextResponse } from "next/server";
import { searchProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const page = Number(searchParams.get("page") || 1);
  const limit = Number(searchParams.get("limit") || 12);
  try {
    const data = await searchProducts(q, page, limit);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json(
      { products: [], total: 0, page: 1, totalPages: 1 },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
