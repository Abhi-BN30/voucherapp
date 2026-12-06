import { notFound, redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { getSession } from "@/lib/session";
import VoucherForm from "@/components/VoucherForm";

export default async function EditVoucherPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/");

  const { id } = await params;
  const voucherId = Number(id);

  if (!Number.isInteger(voucherId)) notFound();

  const rows = await sql`
    SELECT voucher_id, voucher_date, payee, amount, amount_in_words,
           type_of_payee, custom_payee_type, mode_of_payment, towards,
           payee_pan, tds, (attachment_data IS NOT NULL) AS has_attachment,
           attachment_file_name, attachment_mime_type
    FROM vouchers
    WHERE voucher_id = ${voucherId}
      AND created_by = ${session.userId}
      AND deleted_at IS NULL
    LIMIT 1
  `;

  if (rows.length === 0) notFound();

  const bills = await sql`
    SELECT bill_id, file_name, mime_type
    FROM voucher_bills
    WHERE voucher_id = ${voucherId}
    ORDER BY bill_id
  `;

  return (
    <VoucherForm
      user={session}
      mode="edit"
      initialVoucher={rows[0] as any}
      initialBills={bills as any}
    />
  );
}
