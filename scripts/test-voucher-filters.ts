import assert from "node:assert/strict";
import { getPresetRange, getRegisterFilters, getVoucherFilters } from "../lib/voucher-filters";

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

assert.deepEqual(
  getRegisterFilters(new URLSearchParams("payee=+Ram+&minAmount=10.50&maxAmount=100&bills=missing&proof=present")),
  { payee: "%Ram%", minAmount: "10.50", maxAmount: "100", bills: "missing", proof: "present" }
);
assert.throws(() => getRegisterFilters(new URLSearchParams("minAmount=101&maxAmount=100")), /Minimum/);
assert.throws(() => getRegisterFilters(new URLSearchParams("minAmount=1.234")), /valid amount/);
assert.throws(() => getRegisterFilters(new URLSearchParams("bills=other")), /Invalid attachment/);
assert.throws(() => getRegisterFilters(new URLSearchParams("from=2026-03-02&to=2026-03-01")), /valid date/);
assert.throws(() => getRegisterFilters(new URLSearchParams("from=2026-02-30")), /valid date/);
assert.deepEqual(getPresetRange("thisMonth", new Date(2026, 1, 10)), { from: "2026-02-01", to: "2026-02-28" });
assert.deepEqual(getPresetRange("lastMonth", new Date(2026, 0, 10)), { from: "2025-12-01", to: "2025-12-31" });
assert.deepEqual(getPresetRange("financialYear", new Date(2026, 2, 31)), { from: "2025-04-01", to: "2026-03-31" });
assert.deepEqual(getPresetRange("financialYear", new Date(2026, 3, 1)), { from: "2026-04-01", to: "2027-03-31" });
