"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import MultiSelect from "@/components/MultiSelect";
import PdfPreviewModal from "@/components/PdfPreviewModal";
import VoucherHistoryModal from "@/components/VoucherHistoryModal";
import {
  PAYEE_TYPES,
  PAYMENT_MODES,
} from "@/lib/voucher-options";
import { compareVouchers, formatVoucherNumber, VoucherSortField } from "@/lib/voucher-utils";
import { getPresetRange } from "@/lib/voucher-filters";

type User = {
  userId: number;
  username: string;
  name: string;
};

type Voucher = {
  voucher_id: number;
  voucher_date: string;
  payee: string;
  amount: string;
  type_of_payee: string;
  custom_payee_type: string | null;
  mode_of_payment: string;
  towards: string;
  created_by_name: string;
  deleted_at: string | null;
};

type RegisterFilters = {
  search: string; from: string; to: string; type: string[]; mode: string[];
  payee: string; minAmount: string; maxAmount: string; bills: string; proof: string;
};
const emptyFilters: RegisterFilters = {
  search: "", from: "", to: "", type: [], mode: [], payee: "",
  minAmount: "", maxAmount: "", bills: "", proof: "",
};
function filterParams(filters: RegisterFilters, archived: boolean) {
  const params = new URLSearchParams();
  for (const key of ["search", "from", "to", "payee", "minAmount", "maxAmount", "bills", "proof"] as const) {
    if (filters[key].trim()) params.set(key, filters[key].trim());
  }
  filters.type.forEach((value) => params.append("type", value));
  filters.mode.forEach((value) => params.append("mode", value));
  if (archived) params.set("archived", "1");
  return params;
}

function date(v: string) {
  return String(v)
    .slice(0, 10)
    .split("-")
    .reverse()
    .join("-");
}

export default function VouchersPageClient({
  user,
}: {
  user: User;
}) {
  const r = useRouter();

  const [rows, setRows] = useState<Voucher[]>([]);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [type, setType] = useState<string[]>([]);
  const [mode, setMode] = useState<string[]>([]);
  const [payee, setPayee] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [bills, setBills] = useState("");
  const [proof, setProof] = useState("");
  const [applied, setApplied] = useState<RegisterFilters>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [archived, setArchived] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const [historyVoucherId, setHistoryVoucherId] = useState<number | null>(null);

  const [actionOpen, setActionOpen] = useState<number | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const menuRef = useRef<HTMLDivElement>(null);
  const loadId = useRef(0);

  useEffect(() => {
    if (actionOpen === null) return;
    const closeOnScroll = (event: Event) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) setActionOpen(null);
    };
    const close = () => setActionOpen(null);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [actionOpen]);

  function toggleAction(event: React.MouseEvent<HTMLButtonElement>, id: number) {
    if (actionOpen === id) { setActionOpen(null); return; }
    const rect = event.currentTarget.getBoundingClientRect();
    const height = 230;
    const top = rect.bottom + height + 8 <= window.innerHeight ? rect.bottom + 8 : rect.top - height - 8;
    const headerBottom = document.querySelector(".lux-header")?.getBoundingClientRect().bottom || 0;
    setMenuPosition({ top: Math.max(headerBottom + 8, top), left: Math.max(8, Math.min(rect.right - 150, window.innerWidth - 158)) });
    setActionOpen(id);
  }

  const [sort, setSort] = useState<{
    k: VoucherSortField;
    dir: 1 | -1;
  }>({
    k: "voucher_date",
    dir: -1,
  });

  const currentFilters: RegisterFilters = { search, from, to, type, mode, payee, minAmount, maxAmount, bills, proof };

  function setFilterInputs(filters: RegisterFilters) {
    setSearch(filters.search); setFrom(filters.from); setTo(filters.to);
    setType(filters.type); setMode(filters.mode); setPayee(filters.payee);
    setMinAmount(filters.minAmount); setMaxAmount(filters.maxAmount);
    setBills(filters.bills); setProof(filters.proof);
  }

  async function load(filters: RegisterFilters = currentFilters) {
    const requestId = ++loadId.current;
    setLoading(true);
    setError("");
    setActionOpen(null);
    try {
      const x = await fetch(`/api/vouchers?${filterParams(filters, archived)}`);
      const d = await x.json();
      if (requestId !== loadId.current) return;
      if (!x.ok) {
        setError(d.message || d.error || "Unable to load vouchers");
      } else {
        setRows(d.vouchers || []);
        setApplied(filters);
        setSelected([]);
        setFiltersOpen(false);
      }
    } catch {
      if (requestId === loadId.current) setError("Unable to load vouchers.");
    } finally {
      if (requestId === loadId.current) setLoading(false);
    }
  }

  function removeFilter(key: keyof RegisterFilters, value?: string) {
    const next = { ...applied, [key]: value && (key === "type" || key === "mode")
      ? applied[key].filter((item) => item !== value) : "" };
    setFilterInputs(next);
    load(next);
  }

  const filterChips: { key: keyof RegisterFilters; label: string; value?: string }[] = [
    ...(["search", "from", "to", "payee", "minAmount", "maxAmount"] as const)
      .filter((key) => applied[key])
      .map((key) => ({ key, label: `${{
        search: "Search", from: "From", to: "To", payee: "Payee",
        minAmount: "Min amount", maxAmount: "Max amount",
      }[key]}: ${applied[key]}` })),
    ...applied.type.map((value) => ({ key: "type" as const, label: `Type: ${value}`, value })),
    ...applied.mode.map((value) => ({ key: "mode" as const, label: `Mode: ${value}`, value })),
    ...(applied.bills ? [{ key: "bills" as const, label: `Bills: ${applied.bills === "present" ? "Attached" : "Missing"}` }] : []),
    ...(applied.proof ? [{ key: "proof" as const, label: `Payment proof: ${applied.proof === "present" ? "Attached" : "Missing"}` }] : []),
  ];
  const advancedFilterCount = filterChips.filter((chip) => chip.key !== "search").length;

  useEffect(() => {
    load();
  }, [archived]);

  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => compareVouchers(a, b, sort.k) * sort.dir),
    [rows, sort]
  );

  function toggleSort(k: VoucherSortField) {
    setActionOpen(null);

    setSort((s) =>
      s.k === k
        ? {
            k,
            dir: s.dir === 1 ? -1 : 1,
          }
        : {
            k,
            dir: 1,
          }
    );
  }

  function toggle(id: number) {
    setActionOpen(null);

    setSelected((s) =>
      s.includes(id)
        ? s.filter((x) => x !== id)
        : [...s, id]
    );
  }

  function toggleAll() {
    setActionOpen(null);

    setSelected(
      selected.length === sorted.length
        ? []
        : sorted.map((x) => x.voucher_id)
    );
  }

  async function archive(id: number) {
    if (
      !confirm(
        "Archive this voucher? It will be removed from the active register but can be restored."
      )
    ) {
      return;
    }

    const x = await fetch(`/api/vouchers/${id}`, {
      method: "DELETE",
    });

    if (x.ok) {
      load();
    } else {
      const d = await x.json();

      setError(
        d.message ||
          "Unable to archive voucher."
      );
    }
  }

  async function restore(id: number) {
    const x = await fetch(`/api/vouchers/${id}`, {
      method: "PATCH",
    });

    if (x.ok) {
      load();
    } else {
      const d = await x.json();

      setError(
        d.message ||
          "Unable to restore voucher."
      );
    }
  }

  async function exportFile(
    format: "csv" | "xls"
  ) {
    const p = filterParams(applied, archived);
    p.set("format", format);

    const x = await fetch(
      `/api/vouchers/export?${p}`
    );

    if (!x.ok) {
      setError(
        "Unable to export register."
      );
      return;
    }

    const b = await x.blob();
    const u = URL.createObjectURL(b);

    const a = document.createElement("a");
    a.href = u;
    a.download =
      format === "csv"
        ? "voucher-register.csv"
        : "voucher-register.xls";

    a.click();

    URL.revokeObjectURL(u);
  }

  async function downloadSelected() {
    if (!selected.length) {
      return;
    }

    const x = await fetch(
      "/api/vouchers/pdf",
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/json",
        },
        body: JSON.stringify({
          voucherIds: selected,
        }),
      }
    );

    if (!x.ok) {
      setError(
        "Unable to generate PDF."
      );
      return;
    }

    const b = await x.blob();
    const u = URL.createObjectURL(b);

    const a = document.createElement("a");
    a.href = u;
    a.download =
      "payment-vouchers.pdf";

    a.click();

    URL.revokeObjectURL(u);
  }

  return (
    <main className="lux-page">
      <header className="lux-header">
        <div className="lux-shell flex items-center justify-between py-4">
          <div>
            <p className="text-[10px] uppercase tracking-[.24em] text-[#b8955a]">
              Payment Voucher
            </p>

            <p className="lux-serif text-lg">
              Voucher Register
            </p>
          </div>

          <div className="flex gap-2">
            <button
              className="lux-secondary"
              onClick={() =>
                r.push("/dashboard")
              }
            >
              Dashboard
            </button>

            <button
              className="lux-primary"
              onClick={() =>
                r.push("/vouchers/create")
              }
            >
              + Create
            </button>
          </div>
        </div>
      </header>

      <div className="lux-shell py-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[.28em] text-[#b8955a]">
            Payment records
          </p>

          <h1 className="lux-serif mt-2 text-4xl">
            {archived
              ? "Archived Vouchers"
              : "Vouchers"}
          </h1>
        </div>

        {/* Filters */}
        <div className="lux-card mt-7 p-4 md:p-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Search
              </label>

              <input
                aria-label="Search vouchers"
                className="lux-input"
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    load();
                  }
                }}
                placeholder="Voucher no., paid to, type, towards, amount or mode"
              />
            </div>

            <div className="flex gap-2 md:hidden">
              <button type="button" className="lux-primary flex-1 !px-3" onClick={() => load()}>
                Search
              </button>
              <button
                type="button"
                className="lux-secondary flex-1 !px-3"
                aria-expanded={filtersOpen}
                aria-controls="voucher-advanced-filters"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                {filtersOpen ? "Hide filters" : "Filters"}
                {advancedFilterCount > 0 && (
                  <span className="ml-1 rounded-full bg-[#f4ead7] px-1.5 py-0.5 text-xs">
                    {advancedFilterCount}
                  </span>
                )}
              </button>
              <button type="button" className="lux-secondary !px-3" onClick={() => {
                setFilterInputs(emptyFilters);
                load(emptyFilters);
              }}>
                Clear
              </button>
            </div>

            <div id="voucher-advanced-filters" className={filtersOpen ? "contents" : "hidden md:contents"}>
            <div className="grid gap-4 md:contents">
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                From
              </label>

              <input
                className="lux-input"
                type="date"
                value={from}
                onChange={(e) =>
                  setFrom(e.target.value)
                }
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                To
              </label>

              <input
                className="lux-input"
                type="date"
                value={to}
                onChange={(e) =>
                  setTo(e.target.value)
                }
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Type
              </label>

              <MultiSelect
                value={type}
                options={[...PAYEE_TYPES]}
                placeholder="All types"
                searchPlaceholder="Search type…"
                onChange={setType}
              />
            </div>
          </div>

          <div className="col-span-full grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Payee
              <input className="lux-input mt-2 normal-case tracking-normal" value={payee}
                onChange={(e) => setPayee(e.target.value)} placeholder="Payee name" />
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Minimum amount
              <input className="lux-input mt-2 normal-case tracking-normal" type="number" min="0" step="0.01"
                value={minAmount} onChange={(e) => setMinAmount(e.target.value)} placeholder="Any amount" />
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Maximum amount
              <input className="lux-input mt-2 normal-case tracking-normal" type="number" min="0" step="0.01"
                value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} placeholder="Any amount" />
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Bills
              <select className="lux-input mt-2 normal-case tracking-normal" value={bills} onChange={(e) => setBills(e.target.value)}>
                <option value="">All vouchers</option>
                <option value="present">Bills attached</option>
                <option value="missing">No bills attached</option>
              </select>
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Payment proof
              <select className="lux-input mt-2 normal-case tracking-normal" value={proof} onChange={(e) => setProof(e.target.value)}>
                <option value="">All vouchers</option>
                <option value="present">Proof attached</option>
                <option value="missing">No proof attached</option>
              </select>
            </label>
          </div>

          <div className="col-span-full flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-500">Quick dates:</span>
            {([["thisMonth", "This month"], ["lastMonth", "Last month"], ["financialYear", "Financial year"]] as const).map(([preset, label]) => (
              <button key={preset} type="button" className="lux-secondary !px-3 !py-1.5"
                onClick={() => {
                  const range = getPresetRange(preset);
                  setFrom(range.from); setTo(range.to);
                  load({ ...currentFilters, ...range });
                }}>{label}</button>
            ))}
          </div>

          <div className="col-span-full flex flex-wrap gap-3">
            <MultiSelect
              className="w-full max-w-xs"
              value={mode}
              options={[...PAYMENT_MODES]}
              placeholder="All payment modes"
              searchPlaceholder="Search mode…"
              onChange={setMode}
            />

            <button
              className="lux-primary hidden md:block"
              onClick={() => load()}
            >
              Search
            </button>

            <button
              className="lux-secondary hidden md:block"
              onClick={() => {
                setFilterInputs(emptyFilters);
                load(emptyFilters);
              }}
            >
              Clear
            </button>

          </div>
          <button type="button" className="lux-primary col-span-full md:hidden" onClick={() => load()}>
            Apply filters
          </button>
          </div>
          </div>
          {filterChips.length > 0 && (
            <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 text-sm md:flex-wrap md:overflow-visible md:pb-0">
              <span className="hidden text-slate-500 md:inline">Applied filters:</span>
              {filterChips.map((chip) => (
                <button key={`${chip.key}-${chip.value || ""}`} type="button"
                  aria-label={`Remove ${chip.label} filter`} onClick={() => removeFilter(chip.key, chip.value)}
                  className="shrink-0 whitespace-nowrap rounded-full bg-[#f4ead7] px-3 py-1 text-[#64502d] hover:bg-[#ead9ba]">
                  {chip.label} <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Register controls */}
        <div className="mt-5 flex flex-wrap justify-between gap-3">
          <p className="text-sm text-slate-500">
            <b className="text-slate-800">
              {sorted.length}
            </b>{" "}
            voucher
            {sorted.length === 1
              ? ""
              : "s"}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              className="lux-secondary"
              disabled={!selected.length}
              onClick={downloadSelected}
            >
              Download Selected (
              {selected.length})
            </button>

            <button
              className="lux-secondary"
              onClick={() =>
                exportFile("csv")
              }
            >
              Export CSV
            </button>

            <button
              className="lux-secondary"
              onClick={() =>
                exportFile("xls")
              }
            >
              Export Excel
            </button>

            <button
              className="lux-secondary"
              onClick={() =>
                setArchived((v) => !v)
              }
            >
              {archived
                ? "Active Vouchers"
                : "Archived"}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Voucher table */}
        <div className="lux-card mt-5 overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading vouchers…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left text-sm">
                <thead className="bg-[#fbf8f1]">
                  <tr>
                    <th className="px-4 py-4">
                      <input
                        type="checkbox"
                        checked={
                          selected.length ===
                            sorted.length &&
                          sorted.length > 0
                        }
                        onChange={toggleAll}
                      />
                    </th>

                    {([
                      [
                        "voucher_id",
                        "Voucher",
                      ],
                      [
                        "voucher_date",
                        "Date",
                      ],
                      ["payee", "Paid To"],
                      [
                        "type_of_payee",
                        "Type",
                      ],
                      [
                        "towards",
                        "Towards",
                      ],
                      ["amount", "Amount"],
                      [
                        "mode_of_payment",
                        "Mode",
                      ],
                    ] as [VoucherSortField, string][]).map(([k, h]) => (
                      <th
                        key={k}
                        scope="col"
                        aria-sort={sort.k === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
                        className="px-4 py-4 text-xs uppercase tracking-wider text-slate-500"
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort(k)}
                          aria-label={`Sort by ${h} ${sort.k === k && sort.dir === 1 ? "descending" : "ascending"}`}
                          className="inline-flex items-center gap-1 whitespace-nowrap text-left hover:text-[#8b6b38] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b8955a]"
                        >
                          {h}
                          <span aria-hidden="true" className={sort.k === k ? "text-[#8b6b38]" : "text-slate-400"}>
                            {sort.k === k ? (sort.dir === 1 ? "↑" : "↓") : "↕"}
                          </span>
                        </button>
                      </th>
                    ))}

                    <th className="px-4 py-4 text-right text-xs uppercase tracking-wider text-slate-500">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#eee9df]">
                  {sorted.map((v) => (
                    <tr
                      key={v.voucher_id}
                      className="hover:bg-[#fffdf8]"
                    >
                      <td className="px-4 py-4">
                        <input
                          type="checkbox"
                          checked={selected.includes(
                            v.voucher_id
                          )}
                          onChange={() =>
                            toggle(
                              v.voucher_id
                            )
                          }
                        />
                      </td>

                      <td className="px-4 py-4 font-semibold">
                        {formatVoucherNumber(
                          v.voucher_id,
                          v.voucher_date
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {date(v.voucher_date)}
                      </td>

                      <td className="px-4 py-4 font-semibold">
                        {v.payee}
                      </td>

                      <td className="px-4 py-4">
                        {v.type_of_payee ===
                        "Custom"
                          ? v.custom_payee_type
                          : v.type_of_payee}
                      </td>

                      <td className="max-w-xs px-4 py-4">
                        <span
                          className="block truncate"
                          title={v.towards}
                        >
                          {v.towards}
                        </span>
                      </td>

                      <td className="px-4 py-4 font-semibold">
                        ₹{" "}
                        {Number(
                          v.amount
                        ).toLocaleString(
                          "en-IN",
                          {
                            minimumFractionDigits: 2,
                          }
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {v.mode_of_payment}
                      </td>

                      {/* 3-dot action menu */}
                      <td className="px-4 py-4">
                        <div className="relative flex justify-end">
                          {archived ? (
                            <div className="flex items-center gap-3">
                            <button
                              className="lux-link"
                              onClick={() =>
                                restore(
                                  v.voucher_id
                                )
                              }
                            >
                              Restore
                            </button>
                            <button type="button" className="lux-link" onClick={() => setHistoryVoucherId(v.voucher_id)}>
                              History
                            </button>
                            <button type="button" className="lux-link" onClick={() => r.push(`/vouchers/create?copy=${v.voucher_id}`)}>
                              Copy
                            </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                aria-label={`Actions for voucher ${formatVoucherNumber(
                                  v.voucher_id,
                                  v.voucher_date
                                )}`}
                                aria-expanded={
                                  actionOpen ===
                                  v.voucher_id
                                }
                                className="action-menu-trigger"
                                onClick={(event) => toggleAction(event, v.voucher_id)}
                              >
                                ⋯
                              </button>

                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {actionOpen !== null && createPortal(
        <>
          <button type="button" className="fixed inset-0 z-10 cursor-default" aria-label="Close action menu" onClick={() => setActionOpen(null)} />
          <div ref={menuRef} className="action-menu" style={{ position: "fixed", top: menuPosition.top, left: menuPosition.left, right: "auto", maxHeight: `calc(100vh - ${menuPosition.top + 8}px)`, overflowY: "auto" }}>
            <button onClick={() => { setPreview(actionOpen); setActionOpen(null); }}>PDF Preview</button>
            <button onClick={() => { r.push(`/vouchers/${actionOpen}/edit`); setActionOpen(null); }}>Edit</button>
            <button onClick={() => { r.push(`/vouchers/create?copy=${actionOpen}`); setActionOpen(null); }}>Copy voucher</button>
            <button onClick={() => { setHistoryVoucherId(actionOpen); setActionOpen(null); }}>History</button>
            <button className="danger" onClick={() => { const id = actionOpen; setActionOpen(null); archive(id); }}>Archive</button>
          </div>
        </>, document.body
      )}

      <PdfPreviewModal
        voucherId={preview}
        onClose={() =>
          setPreview(null)
        }
      />
      {historyVoucherId !== null && (
        <VoucherHistoryModal voucherId={historyVoucherId} onClose={() => setHistoryVoucherId(null)} />
      )}
    </main>
  );
}
