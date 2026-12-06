import assert from "node:assert/strict";
import { getVoucherFilters } from "../lib/voucher-filters";

assert.deepEqual(getVoucherFilters(new URLSearchParams()), { types: [], modes: [] });
assert.deepEqual(
  getVoucherFilters(new URLSearchParams("type=Site+expenses&type=Civil&mode=UPI&mode=Cash&type=%20")),
  { types: ["Site expenses", "Civil"], modes: ["UPI", "Cash"] }
);
assert.deepEqual(
  getVoucherFilters(new URLSearchParams("type=Custom&mode=Cheque")),
  { types: ["Custom"], modes: ["Cheque"] }
);
console.log("Voucher filter parameters passed.");
