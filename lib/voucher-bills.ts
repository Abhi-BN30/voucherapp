import { PDFDocument } from "pdf-lib";
import { sql } from "@/lib/db";

export const MAX_BILL_SIZE = 10 * 1024 * 1024;

export async function readBills(formData: FormData) {
  const bills = [];
  for (const value of formData.getAll("bills")) {
    if (!(value instanceof File) || value.size === 0) {
      throw new Error("Each bill must be a non-empty file.");
    }
    const extension = value.name.split(".").pop()?.toLowerCase();
    const allowed =
      (value.type === "application/pdf" && extension === "pdf") ||
      (value.type === "image/jpeg" && (extension === "jpg" || extension === "jpeg")) ||
      (value.type === "image/png" && extension === "png");
    if (!allowed) throw new Error(`${value.name}: only PDF, JPG, JPEG and PNG files are allowed.`);
    if (value.size > MAX_BILL_SIZE) throw new Error(`${value.name}: each bill must be 10 MB or smaller.`);

    const bytes = new Uint8Array(await value.arrayBuffer());
    try {
      if (value.type === "application/pdf") {
        const pdf = await PDFDocument.load(bytes);
        if (!pdf.getPageCount()) throw new Error("Empty PDF");
      } else {
        const pdf = await PDFDocument.create();
        if (value.type === "image/jpeg") await pdf.embedJpg(bytes);
        else await pdf.embedPng(bytes);
      }
    } catch {
      throw new Error(`${value.name}: invalid, unsupported or password-protected file.`);
    }
    bills.push({
      file_name: value.name,
      mime_type: value.type,
      data: Buffer.from(bytes).toString("base64"),
    });
  }
  return JSON.stringify(bills);
}

export async function attachBillsToVouchers(vouchers: any[], userId: number) {
  const ids = vouchers.map((voucher) => voucher.voucher_id);
  const bills = await sql`
    SELECT b.voucher_id, b.file_data, b.mime_type
    FROM voucher_bills b
    JOIN vouchers v ON v.voucher_id = b.voucher_id
    WHERE b.voucher_id = ANY(${ids}::bigint[])
      AND v.created_by = ${userId} AND v.deleted_at IS NULL
    ORDER BY b.voucher_id, b.bill_id
  `;
  const byVoucher = new Map<string, typeof bills>();
  for (const bill of bills) {
    const id = String(bill.voucher_id);
    const group = byVoucher.get(id) || [];
    group.push(bill);
    byVoucher.set(id, group);
  }
  return vouchers.map((voucher) => ({
    ...voucher,
    bills: byVoucher.get(String(voucher.voucher_id)) || [],
  }));
}
