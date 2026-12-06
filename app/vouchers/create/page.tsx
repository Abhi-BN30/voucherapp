import { notFound, redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/session";
import CreateVoucherForm from "./CreateVoucherForm";

export default async function CreateVoucherPage({
  searchParams,
}: {
  searchParams: Promise<{ copy?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/");
  const { copy } = await searchParams;
  let initialVoucher;
  if (copy !== undefined) {
    if (!/^[1-9]\d*$/.test(copy)) notFound();
    const rows = await sql`
      SELECT voucher_id, voucher_date, payee, amount, amount_in_words,
        type_of_payee, custom_payee_type, mode_of_payment, towards, payee_pan, tds
      FROM vouchers
      WHERE voucher_id = ${copy}::bigint AND created_by = ${session.userId}
      LIMIT 1
    `;
    if (!rows.length) notFound();
    initialVoucher = rows[0];
  }
  return <CreateVoucherForm user={session} initialVoucher={initialVoucher as any} />;
}
