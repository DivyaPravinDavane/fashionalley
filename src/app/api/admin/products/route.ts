import { NextResponse } from "next/server";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import {
  getPool,
  decodeHtmlEntities,
  resolveImageUrl,
  getThemeImageSizes,
} from "@/lib/db";
import { getAdminUser } from "@/lib/auth";

export async function GET(req: Request) {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const pool = getPool();

  const where = q ? "WHERE (pd.name LIKE ? OR p.model LIKE ?)" : "";
  const params = q ? [`%${q}%`, `%${q}%`] : [];

  const [sizes, [rows]] = await Promise.all([
    getThemeImageSizes(),
    pool.query<RowDataPacket[]>(
      `
      SELECT p.product_id, p.model, p.image, p.price, p.quantity, p.status,
             pd.name, pd.description,
             (SELECT p2c.category_id FROM oc_product_to_category p2c WHERE p2c.product_id = p.product_id LIMIT 1) as category_id
      FROM oc_product p
      JOIN oc_product_description pd ON p.product_id = pd.product_id AND pd.language_id = 1
      ${where}
      ORDER BY p.product_id DESC
      LIMIT 40
      `,
      params
    ),
  ]);

  return NextResponse.json({
    products: rows.map((r) => ({
      productId: Number(r.product_id),
      name: decodeHtmlEntities(String(r.name || "")),
      model: decodeHtmlEntities(String(r.model || "")),
      image: String(r.image || ""),
      previewUrl: resolveImageUrl(r.image, undefined, sizes.thumb),
      price: Number(r.price || 0),
      quantity: Number(r.quantity || 0),
      status: Number(r.status || 0),
      categoryId: Number(r.category_id || 0),
      description: decodeHtmlEntities(String(r.description || "")),
    })),
  });
}

export async function POST(req: Request) {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const b = await req.json();
    const name = String(b.name || "").trim();
    const model = String(b.model || "FA-NEW").trim();
    const price = Number(b.price || 0);
    const quantity = Number(b.quantity || 10);
    const image = String(b.image || "").trim();
    const description = String(b.description || "").trim();
    const categoryId = Number(b.categoryId || 0);
    const status = b.status === 0 ? 0 : 1;

    if (!name || price <= 0) {
      return NextResponse.json({ error: "Name and positive price required" }, { status: 400 });
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [res] = await conn.query<ResultSetHeader>(
        `INSERT INTO oc_product (
          model, sku, upc, ean, jan, isbn, mpn, location,
          quantity, stock_status_id, image, manufacturer_id, shipping,
          price, points, tax_class_id, date_available,
          weight, weight_class_id, length, width, height, length_class_id,
          subtract, minimum, sort_order, status, viewed, date_added, date_modified
        ) VALUES (
          ?, ?, '', '', '', '', '', '',
          ?, 7, ?, 0, 1,
          ?, 0, 0, CURDATE(),
          0, 1, 0, 0, 0, 1,
          1, 1, 0, ?, 0, NOW(), NOW()
        )`,
        [model.slice(0, 64), model.slice(0, 64), quantity, image, price, status]
      );
      const productId = res.insertId;

      await conn.query(
        `INSERT INTO oc_product_description (
          product_id, language_id, name, description, tag, meta_title, meta_description, meta_keyword
        ) VALUES (?, 1, ?, ?, '', ?, '', '')`,
        [productId, name.slice(0, 255), description, name.slice(0, 255)]
      );

      await conn.query(
        `INSERT IGNORE INTO oc_product_to_store (product_id, store_id) VALUES (?, 0)`,
        [productId]
      );

      if (categoryId > 0) {
        await conn.query(
          `INSERT IGNORE INTO oc_product_to_category (product_id, category_id) VALUES (?, ?)`,
          [productId, categoryId]
        );
      }

      await conn.commit();
      return NextResponse.json({ ok: true, productId });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error("POST /api/admin/products error:", err);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const b = await req.json();
    const productId = Number(b.productId);
    if (!productId) {
      return NextResponse.json({ error: "productId required" }, { status: 400 });
    }
    const pool = getPool();
    const nextQty = Math.max(0, Number(b.quantity || 0));
    const stockStatusId = nextQty <= 0 ? 5 : 7;
    await pool.query(
      `UPDATE oc_product SET model = ?, price = ?, quantity = ?, stock_status_id = ?, status = ?, image = ?, date_modified = NOW() WHERE product_id = ?`,
      [
        String(b.model || "").slice(0, 64),
        Number(b.price || 0),
        nextQty,
        stockStatusId,
        b.status ? 1 : 0,
        String(b.image || ""),
        productId,
      ]
    );
    await pool.query(
      `UPDATE oc_product_description SET name = ?, description = ? WHERE product_id = ? AND language_id = 1`,
      [String(b.name || "").slice(0, 255), String(b.description || ""), productId]
    );
    if (Number(b.categoryId) > 0) {
      await pool.query(`DELETE FROM oc_product_to_category WHERE product_id = ?`, [productId]);
      await pool.query(
        `INSERT INTO oc_product_to_category (product_id, category_id) VALUES (?, ?)`,
        [productId, Number(b.categoryId)]
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/admin/products error:", err);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const productId = Number(searchParams.get("productId"));
  if (!productId) {
    return NextResponse.json({ error: "productId required" }, { status: 400 });
  }
  const pool = getPool();
  await pool.query(`UPDATE oc_product SET status = 0, date_modified = NOW() WHERE product_id = ?`, [
    productId,
  ]);
  return NextResponse.json({ ok: true });
}
