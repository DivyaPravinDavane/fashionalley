import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const pid = Number(params.id);
  if (!Number.isFinite(pid) || pid <= 0) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  try {
    const pool = getPool();
    await pool.query(
      `UPDATE oc_product SET viewed = viewed + 1 WHERE product_id = ?`,
      [pid]
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
