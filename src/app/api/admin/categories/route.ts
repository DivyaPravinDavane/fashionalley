import { NextResponse } from "next/server";
import { RowDataPacket, ResultSetHeader } from "mysql2";
import { getPool, decodeHtmlEntities } from "@/lib/db";
import { getAdminUser } from "@/lib/auth";

export async function GET() {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT c.category_id, c.parent_id, c.image, c.top, c.sort_order, c.status, cd.name
    FROM oc_category c
    JOIN oc_category_description cd ON c.category_id = cd.category_id AND cd.language_id = 1
    ORDER BY c.parent_id ASC, c.sort_order ASC, cd.name ASC
  `);
  return NextResponse.json({
    categories: rows.map((r) => ({
      categoryId: Number(r.category_id),
      parentId: Number(r.parent_id),
      name: decodeHtmlEntities(String(r.name || "")),
      image: String(r.image || ""),
      top: Number(r.top || 0),
      sortOrder: Number(r.sort_order || 0),
      status: Number(r.status || 0),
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
    const parentId = Number(b.parentId || 0);
    const image = String(b.image || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Category name required" }, { status: 400 });
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [res] = await conn.query<ResultSetHeader>(
        `INSERT INTO oc_category (image, parent_id, \`top\`, \`column\`, sort_order, status, date_added, date_modified)
         VALUES (?, ?, ?, 1, 0, 1, NOW(), NOW())`,
        [image, parentId, parentId === 0 ? 1 : 0]
      );
      const categoryId = res.insertId;

      await conn.query(
        `INSERT INTO oc_category_description (category_id, language_id, name, description, meta_title, meta_description, meta_keyword)
         VALUES (?, 1, ?, '', ?, '', '')`,
        [categoryId, name.slice(0, 255), name.slice(0, 255)]
      );

      await conn.query(
        `INSERT IGNORE INTO oc_category_to_store (category_id, store_id) VALUES (?, 0)`,
        [categoryId]
      );

      // Build oc_category_path closure rows
      let level = 0;
      if (parentId > 0) {
        const [parentPaths] = await conn.query<RowDataPacket[]>(
          `SELECT path_id FROM oc_category_path WHERE category_id = ? ORDER BY level ASC`,
          [parentId]
        );
        for (const pp of parentPaths) {
          await conn.query(
            `INSERT INTO oc_category_path (category_id, path_id, level) VALUES (?, ?, ?)`,
            [categoryId, pp.path_id, level++]
          );
        }
      }
      await conn.query(
        `INSERT INTO oc_category_path (category_id, path_id, level) VALUES (?, ?, ?)`,
        [categoryId, categoryId, level]
      );

      await conn.commit();
      return NextResponse.json({ ok: true, categoryId });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error("POST /api/admin/categories error:", err);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!getAdminUser()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const b = await req.json();
  const categoryId = Number(b.categoryId);
  if (!categoryId) {
    return NextResponse.json({ error: "categoryId required" }, { status: 400 });
  }
  const pool = getPool();
  await pool.query(
    `UPDATE oc_category SET status = ?, image = ?, date_modified = NOW() WHERE category_id = ?`,
    [b.status ? 1 : 0, String(b.image || ""), categoryId]
  );
  await pool.query(
    `UPDATE oc_category_description SET name = ? WHERE category_id = ? AND language_id = 1`,
    [String(b.name || "").slice(0, 255), categoryId]
  );
  return NextResponse.json({ ok: true });
}
