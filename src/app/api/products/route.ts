import { NextResponse } from "next/server";
import { RowDataPacket } from "mysql2";
import {
  getPool,
  resolveImageUrl,
  decodeHtmlEntities,
  getThemeImageSizes,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const context = searchParams.get("context");
  const raw = (searchParams.get("ids") || "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(0, 40);

  if (raw.length === 0) {
    return NextResponse.json({ products: [] });
  }

  try {
    const pool = getPool();
    const placeholders = raw.map(() => "?").join(",");
    const [sizes, [rows]] = await Promise.all([
      getThemeImageSizes(),
      pool.query<RowDataPacket[]>(
        `
        SELECT p.product_id, p.model, p.image, p.price, p.quantity, pd.name, pd.description,
          (SELECT ps.price FROM oc_product_special ps WHERE ps.product_id = p.product_id LIMIT 1) AS special_price
        FROM oc_product p
        JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
        WHERE p.product_id IN (${placeholders}) AND p.status = 1
        `,
        raw
      ),
    ]);

    const targetDim = context === "wishlist" ? sizes.wishlist : sizes.product;
    const products = rows.map((r) => {
      const base = Math.round(Number(r.price || 0));
      const spec = r.special_price !== null ? Math.round(Number(r.special_price)) : null;
      const effectivePrice = spec !== null && spec > 0 && spec < base ? spec : base;
      const discountPercent =
        spec !== null && spec > 0 && spec < base
          ? Math.round(((base - spec) / base) * 100)
          : 0;
      const img = resolveImageUrl(r.image, undefined, targetDim);
      return {
        productId: Number(r.product_id),
        name: decodeHtmlEntities(String(r.name || "")),
        model: decodeHtmlEntities(String(r.model || "")),
        price: base,
        specialPrice: spec,
        effectivePrice,
        discountPercent,
        quantity: Number(r.quantity || 0),
        image: img,
        images: [img],
        description: decodeHtmlEntities(String(r.description || "")),
      };
    });

    return NextResponse.json(
      { products },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("Products lookup error:", err);
    return NextResponse.json({ products: [] });
  }
}
