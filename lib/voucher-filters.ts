export function getVoucherFilters(params: URLSearchParams) {
  return {
    types: params.getAll("type").map((value) => value.trim()).filter(Boolean),
    modes: params.getAll("mode").map((value) => value.trim()).filter(Boolean),
  };
}

export function getRegisterFilters(params: URLSearchParams) {
  const from = params.get("from")?.trim() || "";
  const to = params.get("to")?.trim() || "";
  const validDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  if ((from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to)) {
    throw new Error("Please select a valid date range.");
  }
  const payee = params.get("payee")?.trim() || "";
  const minAmount = params.get("minAmount")?.trim() || "";
  const maxAmount = params.get("maxAmount")?.trim() || "";
  const bills = params.get("bills") || "";
  const proof = params.get("proof") || "";

  for (const amount of [minAmount, maxAmount]) {
    if (amount && !/^\d{1,13}(\.\d{1,2})?$/.test(amount)) {
      throw new Error("Enter a valid amount with up to two decimal places.");
    }
  }
  if (minAmount && maxAmount && Number(minAmount) > Number(maxAmount)) {
    throw new Error("Minimum amount cannot exceed maximum amount.");
  }
  if (![bills, proof].every((value) => ["", "present", "missing"].includes(value))) {
    throw new Error("Invalid attachment filter.");
  }
  return {
    payee: payee ? `%${payee}%` : null,
    minAmount: minAmount || null,
    maxAmount: maxAmount || null,
    bills,
    proof,
  };
}

export function getPresetRange(preset: "thisMonth" | "lastMonth" | "financialYear", now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const format = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  if (preset === "financialYear") {
    const startYear = month >= 3 ? year : year - 1;
    return { from: format(new Date(startYear, 3, 1)), to: format(new Date(startYear + 1, 2, 31)) };
  }
  const offset = preset === "lastMonth" ? -1 : 0;
  return {
    from: format(new Date(year, month + offset, 1)),
    to: format(new Date(year, month + offset + 1, 0)),
  };
}
