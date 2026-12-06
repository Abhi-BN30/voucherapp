import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) return NextResponse.json({ message: "Invalid voucher ID." }, { status: 400 });
  try {
    const voucher = await sql`
      SELECT voucher_id FROM vouchers
      WHERE voucher_id = ${id}::bigint AND created_by = ${session.userId} LIMIT 1
    `;
    if (!voucher.length) return NextResponse.json({ message: "Voucher not found." }, { status: 404 });
    const history = await sql`
      SELECT a.audit_id, a.action, a.occurred_at, a.before_data, a.after_data, a.details,
        u.name AS actor_name, u.username AS actor_username
      FROM voucher_audit a
      JOIN vouchers v ON v.voucher_id = a.voucher_id
      JOIN users u ON u.user_id = a.actor_id
      WHERE a.voucher_id = ${id}::bigint AND v.created_by = ${session.userId}
      ORDER BY a.occurred_at DESC, a.audit_id DESC
    `;
    return NextResponse.json({ history });
  } catch (error) {
    console.error("Voucher history error:", error);
    return NextResponse.json({ message: "Unable to load voucher history." }, { status: 500 });
  }
}
