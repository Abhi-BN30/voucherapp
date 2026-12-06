import assert from "node:assert/strict";
import { compareVouchers, VoucherSortField } from "../lib/voucher-utils";

const first = {
  voucher_id: "10", voucher_date: "2026-01-01", payee: "alice",
  type_of_payee: "Custom", custom_payee_type: "Electrical",
  towards: "Work 2", amount: "100.00", mode_of_payment: "Cash",
};
const second = {
  voucher_id: "2", voucher_date: "2026-02-01", payee: "Bob",
  type_of_payee: "Civil", custom_payee_type: null,
  towards: "Work 10", amount: "20.00", mode_of_payment: "UPI",
};

const expected: Record<VoucherSortField, number> = {
  voucher_id: 1, voucher_date: -1, payee: -1, type_of_payee: 1,
  towards: -1, amount: 1, mode_of_payment: -1,
};
for (const [field, direction] of Object.entries(expected) as [VoucherSortField, number][]) {
  assert.equal(Math.sign(compareVouchers(first, second, field)), direction, field);
  assert.equal(Math.sign(compareVouchers(second, first, field)), -direction, `${field} reversed`);
}
console.log("Voucher column sorting passed.");
