import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RowDataPacket } from "mysql2";
import {
  getPool,
  resolveImageUrl,
  decodeHtmlEntities,
  getThemeImageSizes,
} from "@/lib/db";
import { getSessionUser, CART_SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function getLiveProductStock(productId: number): Promise<{
  available: boolean;
  maxStock: number;
}> {
  const pool = getPool();
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT quantity, subtract, status FROM oc_product WHERE product_id = ? LIMIT 1`,
    [productId]
  );
  if (!row || Number(row.status) !== 1) {
    return { available: false, maxStock: 0 };
  }
  const subtract = Number(row.subtract ?? 1) === 1;
  const qty = Math.max(0, Number(row.quantity || 0));
  return { available: true, maxStock: subtract ? qty : 9999 };
}

function getOrCreateCartSid(): { sid: string; isNew: boolean } {
  const existing = cookies().get(CART_SESSION_COOKIE)?.value;
  if (existing && existing.length >= 8) {
    return { sid: existing.slice(0, 32), isNew: false };
  }
  return { sid: crypto.randomBytes(12).toString("hex"), isNew: true };
}

async function fetchDbCart(customerId: number, sid: string) {
  const pool = getPool();
  const sizes = await getThemeImageSizes();
  const whereClause = customerId > 0 ? "c.customer_id = ?" : "c.customer_id = 0 AND c.session_id = ?";
  const param = customerId > 0 ? customerId : sid;

  const [rows] = await pool.query<RowDataPacket[]>(
    `
    SELECT c.cart_id, c.product_id, c.quantity,
           p.model, p.image, p.price, p.quantity as stock_qty, p.subtract, pd.name, pd.description,
           (
             SELECT ps.price FROM oc_product_special ps
             WHERE ps.product_id = p.product_id
               AND (ps.date_start = '0000-00-00' OR ps.date_start <= NOW())
               AND (ps.date_end = '0000-00-00' OR ps.date_end >= NOW())
             ORDER BY ps.priority ASC, ps.price ASC LIMIT 1
           ) AS special_price
    FROM oc_cart c
    JOIN oc_product p ON c.product_id = p.product_id AND p.status = 1
    JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
    WHERE ${whereClause}
    ORDER BY c.cart_id DESC
    `,
    [param]
  );

  const items = [];
  for (const r of rows) {
    const cartId = Number(r.cart_id);
    const rawQty = Math.max(1, Number(r.quantity || 1));
    const stockQty = Math.max(0, Number(r.stock_qty || 0));
    const subtract = Number(r.subtract ?? 1) === 1;
    let effectiveQty = rawQty;

    // Auto-sync cart quantity down to live DB stock if DB inventory shrunk
    if (subtract && stockQty > 0 && rawQty > stockQty) {
      effectiveQty = stockQty;
      await pool.query(`UPDATE oc_cart SET quantity = ? WHERE cart_id = ?`, [
        stockQty,
        cartId,
      ]);
    }

    const base = Math.round(Number(r.price || 0));
    const spec = r.special_price !== null ? Math.round(Number(r.special_price)) : null;
    const effectivePrice = spec !== null && spec > 0 && spec < base ? spec : base;
    const discountPercent =
      spec !== null && spec > 0 && spec < base
        ? Math.round(((base - spec) / base) * 100)
        : 0;
    const img = resolveImageUrl(r.image, undefined, sizes.cart);
    items.push({
      cartId,
      quantity: effectiveQty,
      product: {
        productId: Number(r.product_id),
        name: decodeHtmlEntities(String(r.name || "")),
        model: decodeHtmlEntities(String(r.model || "")),
        price: base,
        specialPrice: spec,
        effectivePrice,
        discountPercent,
        quantity: stockQty,
        image: img,
        images: [img],
        description: decodeHtmlEntities(String(r.description || "")),
      },
    });
  }

  return items;
}

function attachSidCookie(res: NextResponse, sid: string, isNew: boolean) {
  if (isNew) {
    res.cookies.set(CART_SESSION_COOKIE, sid, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return res;
}

export async function GET() {
  const user = getSessionUser();
  const { sid, isNew } = getOrCreateCartSid();
  try {
    const items = await fetchDbCart(user?.customerId || 0, sid);
    return attachSidCookie(NextResponse.json({ items }), sid, isNew);
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return NextResponse.json({ items: [] });
  }
}

export async function POST(req: Request) {
  const user = getSessionUser();
  const { sid, isNew } = getOrCreateCartSid();
  try {
    const body = await req.json();
    const productId = Number(body.productId);
    const quantity = Math.max(1, Number(body.quantity || 1));
    if (!Number.isFinite(productId) || productId <= 0) {
      return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
    }

    const pool = getPool();
    const cid = user?.customerId || 0;
    const whereClause = cid > 0 ? "customer_id = ? AND product_id = ?" : "customer_id = 0 AND session_id = ? AND product_id = ?";
    const whereParams = cid > 0 ? [cid, productId] : [sid, productId];

    const stock = await getLiveProductStock(productId);
    if (!stock.available) {
      const items = await fetchDbCart(cid, sid);
      return attachSidCookie(
        NextResponse.json({ error: "Product not found or unavailable.", items }, { status: 404 }),
        sid,
        isNew
      );
    }

    if (stock.maxStock <= 0) {
      await pool.query(`DELETE FROM oc_cart WHERE ${whereClause}`, whereParams);
      const items = await fetchDbCart(cid, sid);
      return attachSidCookie(
        NextResponse.json(
          {
            error: "This item is currently out of stock.",
            productId,
            maxStock: 0,
            items,
          },
          { status: 409 }
        ),
        sid,
        isNew
      );
    }

    const [[existing]] = await pool.query<RowDataPacket[]>(
      `SELECT cart_id, quantity FROM oc_cart WHERE ${whereClause} LIMIT 1`,
      whereParams
    );

    const requestedTotal = (existing ? Number(existing.quantity || 0) : 0) + quantity;
    const finalQty = Math.min(requestedTotal, stock.maxStock);
    const clamped = requestedTotal > stock.maxStock;

    if (existing) {
      await pool.query(
        `UPDATE oc_cart SET quantity = ? WHERE cart_id = ?`,
        [finalQty, existing.cart_id]
      );
    } else {
      await pool.query(
        `INSERT INTO oc_cart (api_id, customer_id, session_id, product_id, recurring_id, \`option\`, quantity, date_added, exid, mobile)
         VALUES (0, ?, ?, ?, 0, '[]', ?, NOW(), 0, '')`,
        [cid, sid, productId, finalQty]
      );
    }

    const items = await fetchDbCart(cid, sid);
    return attachSidCookie(
      NextResponse.json({
        items,
        productId,
        clamped,
        maxStock: stock.maxStock,
        notice: clamped
          ? `Only ${stock.maxStock} in stock — updated to ${finalQty}.`
          : undefined,
      }),
      sid,
      isNew
    );
  } catch (err) {
    console.error("POST /api/cart error:", err);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = getSessionUser();
  const { sid, isNew } = getOrCreateCartSid();
  try {
    const body = await req.json();
    const productId = Number(body.productId);
    const quantity = Number(body.quantity);
    const pool = getPool();
    const cid = user?.customerId || 0;
    const whereClause = cid > 0 ? "customer_id = ? AND product_id = ?" : "customer_id = 0 AND session_id = ? AND product_id = ?";
    const whereParams = cid > 0 ? [cid, productId] : [sid, productId];

    if (quantity <= 0) {
      await pool.query(`DELETE FROM oc_cart WHERE ${whereClause}`, whereParams);
      const items = await fetchDbCart(cid, sid);
      return attachSidCookie(NextResponse.json({ items }), sid, isNew);
    }

    const stock = await getLiveProductStock(productId);
    if (!stock.available || stock.maxStock <= 0) {
      await pool.query(`DELETE FROM oc_cart WHERE ${whereClause}`, whereParams);
      const items = await fetchDbCart(cid, sid);
      return attachSidCookie(
        NextResponse.json(
          {
            error: "This item is currently out of stock.",
            productId,
            maxStock: 0,
            items,
          },
          { status: 409 }
        ),
        sid,
        isNew
      );
    }

    const finalQty = Math.min(Math.floor(quantity), stock.maxStock);
    const clamped = quantity > stock.maxStock;
    await pool.query(`UPDATE oc_cart SET quantity = ? WHERE ${whereClause}`, [
      finalQty,
      ...whereParams,
    ]);

    const items = await fetchDbCart(cid, sid);
    return attachSidCookie(
      NextResponse.json({
        items,
        productId,
        clamped,
        maxStock: stock.maxStock,
        notice: clamped
          ? `Only ${stock.maxStock} in stock — updated to ${finalQty}.`
          : undefined,
      }),
      sid,
      isNew
    );
  } catch (err) {
    console.error("PATCH /api/cart error:", err);
    return NextResponse.json({ error: "Failed to update quantity" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = getSessionUser();
  const { sid, isNew } = getOrCreateCartSid();
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId");

  try {
    const pool = getPool();
    const cid = user?.customerId || 0;
    if (productId) {
      const whereClause = cid > 0 ? "customer_id = ? AND product_id = ?" : "customer_id = 0 AND session_id = ? AND product_id = ?";
      await pool.query(`DELETE FROM oc_cart WHERE ${whereClause}`, [
        cid > 0 ? cid : sid,
        Number(productId),
      ]);
    } else {
      const whereClause = cid > 0 ? "customer_id = ?" : "customer_id = 0 AND session_id = ?";
      await pool.query(`DELETE FROM oc_cart WHERE ${whereClause}`, [cid > 0 ? cid : sid]);
    }

    const items = await fetchDbCart(cid, sid);
    return attachSidCookie(NextResponse.json({ items }), sid, isNew);
  } catch (err) {
    console.error("DELETE /api/cart error:", err);
    return NextResponse.json({ error: "Failed to clear cart" }, { status: 500 });
  }
}
