import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; billId: string }> }
) {
  const session = await getSession();
  if (!session) return new NextResponse("Unauthorized", { status: 401 });

  const { id, billId } = await params;
  if (!/^[1-9]\d*$/.test(id) || !/^[1-9]\d*$/.test(billId)) {
    return new NextResponse("Invalid ID", { status: 400 });
  }

  try {
    const rows = await sql`
      SELECT b.file_data, b.mime_type
      FROM voucher_bills b
      JOIN vouchers v ON v.voucher_id = b.voucher_id
      WHERE b.bill_id = ${billId}::bigint AND v.voucher_id = ${id}::bigint
        AND v.created_by = ${session.userId} AND v.deleted_at IS NULL
      LIMIT 1
    `;
    if (!rows.length) return new NextResponse("Bill not found", { status: 404 });
    return new NextResponse(Buffer.from(rows[0].file_data), {
      headers: {
        "Content-Type": rows[0].mime_type,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    console.error("Bill attachment error:", error);
    return new NextResponse("Unable to load bill", { status: 500 });
  }
}
