import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from")?.trim() || "";
    const to = searchParams.get("to")?.trim() || "";
    const today = searchParams.get("today")?.trim() || "";
    const fromDate = from || null;
    const toDate = to || null;
    const validDate = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    if ((from && !validDate(from)) || (to && !validDate(to)) || (today && !validDate(today)) || (from && to && from > to)) {
      return NextResponse.json({ message: "Please select a valid date range." }, { status: 400 });
    }

    const summary = await sql`
      SELECT COUNT(*)::int AS voucher_count,
             COALESCE(SUM(amount),0)::numeric AS total_amount,
             COALESCE(MAX(amount),0)::numeric AS largest_amount
      FROM vouchers
      WHERE created_by=${session.userId} AND deleted_at IS NULL
        AND (${fromDate}::date IS NULL OR voucher_date >= ${fromDate}::date)
        AND (${toDate}::date IS NULL OR voucher_date <= ${toDate}::date)
    `;
    const modes = await sql`
      SELECT mode_of_payment AS mode, COUNT(*)::int AS count, COALESCE(SUM(amount),0)::numeric AS amount
      FROM vouchers WHERE created_by=${session.userId} AND deleted_at IS NULL
        AND (${fromDate}::date IS NULL OR voucher_date >= ${fromDate}::date)
        AND (${toDate}::date IS NULL OR voucher_date <= ${toDate}::date)
      GROUP BY mode_of_payment ORDER BY amount DESC`;
    const types = await sql`
      SELECT type_of_payee AS type, COALESCE(custom_payee_type,'') AS custom_type,
             COUNT(*)::int AS count, COALESCE(SUM(amount),0)::numeric AS amount
      FROM vouchers WHERE created_by=${session.userId} AND deleted_at IS NULL
        AND (${fromDate}::date IS NULL OR voucher_date >= ${fromDate}::date)
        AND (${toDate}::date IS NULL OR voucher_date <= ${toDate}::date)
      GROUP BY type_of_payee, custom_payee_type ORDER BY amount DESC LIMIT 10`;
    const monthly = await sql`
      SELECT TO_CHAR(DATE_TRUNC('month',voucher_date),'YYYY-MM') AS month,
             COALESCE(SUM(amount),0)::numeric AS amount, COUNT(*)::int AS count
      FROM vouchers WHERE created_by=${session.userId} AND deleted_at IS NULL
        AND (${fromDate}::date IS NULL OR voucher_date >= ${fromDate}::date)
        AND (${toDate}::date IS NULL OR voucher_date <= ${toDate}::date)
      GROUP BY DATE_TRUNC('month',voucher_date) ORDER BY DATE_TRUNC('month',voucher_date)`;
    const topPayees = await sql`
      SELECT MIN(BTRIM(payee)) AS payee, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::numeric AS amount
      FROM vouchers WHERE created_by=${session.userId} AND deleted_at IS NULL
        AND (${fromDate}::date IS NULL OR voucher_date >= ${fromDate}::date)
        AND (${toDate}::date IS NULL OR voucher_date <= ${toDate}::date)
      GROUP BY LOWER(BTRIM(payee))
      ORDER BY SUM(amount) DESC, MIN(BTRIM(payee)) ASC LIMIT 10`;
    let comparison = null;
    if ((!fromDate && !toDate) || (fromDate && toDate)) {
      const rows = await sql`
        WITH bounds AS (
          SELECT COALESCE(${fromDate}::date, DATE_TRUNC('month', COALESCE(${today || null}::date, CURRENT_DATE))::date) AS current_start,
            COALESCE(${toDate}::date, (DATE_TRUNC('month', COALESCE(${today || null}::date, CURRENT_DATE)) + INTERVAL '1 month - 1 day')::date) AS current_end
        ), ranges AS (
          SELECT current_start, current_end, current_start - 1 AS previous_end,
            CASE WHEN ${fromDate}::date IS NULL
              THEN (DATE_TRUNC('month', current_start) - INTERVAL '1 month')::date
              ELSE current_start - (current_end - current_start + 1) END AS previous_start
          FROM bounds
        )
        SELECT TO_CHAR(r.current_start, 'YYYY-MM-DD') AS current_start,
          TO_CHAR(r.current_end, 'YYYY-MM-DD') AS current_end,
          TO_CHAR(r.previous_start, 'YYYY-MM-DD') AS previous_start,
          TO_CHAR(r.previous_end, 'YYYY-MM-DD') AS previous_end,
          COALESCE(SUM(v.amount) FILTER (WHERE v.voucher_date BETWEEN r.current_start AND r.current_end), 0)::numeric AS current_amount,
          COALESCE(SUM(v.amount) FILTER (WHERE v.voucher_date BETWEEN r.previous_start AND r.previous_end), 0)::numeric AS previous_amount
        FROM ranges r
        LEFT JOIN vouchers v ON v.created_by = ${session.userId} AND v.deleted_at IS NULL
          AND v.voucher_date BETWEEN r.previous_start AND r.current_end
        GROUP BY r.current_start, r.current_end, r.previous_start, r.previous_end
      `;
      comparison = { ...rows[0], basis: fromDate ? "range" : "month" };
    }
    const recent = await sql`
      SELECT voucher_id,voucher_date,payee,amount,type_of_payee,custom_payee_type,mode_of_payment,towards
      FROM vouchers WHERE created_by=${session.userId} AND deleted_at IS NULL
      ORDER BY voucher_date DESC,voucher_id DESC LIMIT 6`;
    return NextResponse.json({ success:true, summary:summary[0], modes, types, monthly, recent, topPayees, comparison });
  } catch (error) {
    console.error("Dashboard stats error", error);
    return NextResponse.json({ message:"Unable to load dashboard analytics." }, { status:500 });
  }
}
