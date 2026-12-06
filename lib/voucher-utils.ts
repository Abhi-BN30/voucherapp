export function formatVoucherNumber(id: number, date?: string) {
  const value = Number(id);
  const d = date ? new Date(`${String(date).slice(0, 10)}T00:00:00`) : new Date();
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const fyStart = month >= 4 ? year : year - 1;
  const fy = `${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;
  return `PV/${fy}/${String(value).padStart(4, "0")}`;
}

export type VoucherSortField =
  | "voucher_id" | "voucher_date" | "payee" | "type_of_payee"
  | "towards" | "amount" | "mode_of_payment";

type SortableVoucher = {
  voucher_id: number | string;
  voucher_date: string;
  payee: string;
  type_of_payee: string;
  custom_payee_type: string | null;
  towards: string;
  amount: string | number;
  mode_of_payment: string;
};

const textCollator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

export function compareVouchers(a: SortableVoucher, b: SortableVoucher, field: VoucherSortField) {
  if (field === "voucher_id") {
    const left = BigInt(a.voucher_id);
    const right = BigInt(b.voucher_id);
    return left < right ? -1 : left > right ? 1 : 0;
  }
  if (field === "amount") return Number(a.amount) - Number(b.amount);
  if (field === "voucher_date") {
    return String(a.voucher_date).slice(0, 10).localeCompare(String(b.voucher_date).slice(0, 10));
  }
  if (field === "type_of_payee") {
    return textCollator.compare(
      a.type_of_payee === "Custom" ? a.custom_payee_type || "" : a.type_of_payee,
      b.type_of_payee === "Custom" ? b.custom_payee_type || "" : b.type_of_payee
    );
  }
  return textCollator.compare(a[field], b[field]);
}
