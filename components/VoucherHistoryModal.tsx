"use client";

import { useEffect, useState } from "react";

type AuditEvent = {
  audit_id: string | number;
  action: string;
  occurred_at: string;
  actor_name: string;
  actor_username: string;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  details: { bills_added?: string[]; bills_removed?: string[]; proof_action?: string | null };
};

const labels: Record<string, string> = {
  voucher_date: "Voucher date", payee: "Payee", amount: "Amount",
  amount_in_words: "Amount in words", type_of_payee: "Type",
  custom_payee_type: "Custom type", mode_of_payment: "Payment mode",
  towards: "Towards", payee_pan: "PAN", tds: "TDS",
  attachment_file_name: "Payment proof file", attachment_mime_type: "Payment proof type",
};
const display = (value: unknown) => value == null || value === "" ? "—" : String(value);

export default function VoucherHistoryModal({ voucherId, onClose }: { voucherId: number; onClose: () => void }) {
  const [history, setHistory] = useState<AuditEvent[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setHistory(null);
    setError("");
    fetch(`/api/vouchers/${voucherId}/history`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load voucher history.");
        setHistory(data.history);
      })
      .catch((error) => { if (error.name !== "AbortError") setError(error.message || "Unable to load voucher history."); });
    return () => controller.abort();
  }, [voucherId]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#101827]/70 p-4"
      role="dialog" aria-modal="true" aria-labelledby="voucher-history-title"
      onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[#fffdf8] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#e6e0d5] p-5">
          <h2 id="voucher-history-title" className="lux-serif text-xl">Voucher #{voucherId} history</h2>
          <button autoFocus type="button" className="lux-secondary" onClick={onClose}>Close</button>
        </div>
        <div className="overflow-y-auto p-5">
          <p className="mb-4 text-sm text-slate-500">History records changes made through the app after audit tracking was enabled.</p>
          {error ? <p className="text-sm text-red-700">{error}</p> : history === null ? (
            <p className="text-sm text-slate-500">Loading history…</p>
          ) : history.length === 0 ? (
            <p className="text-sm text-slate-500">No recorded history for this voucher.</p>
          ) : (
            <ol className="space-y-4">
              {history.map((event) => {
                const changedFields = event.before_data && event.after_data
                  ? Object.keys(labels).filter((key) => event.before_data?.[key] !== event.after_data?.[key])
                  : [];
                return (
                  <li key={String(event.audit_id)} className="rounded-xl border border-[#e6e0d5] p-4 text-sm">
                    <p className="font-semibold capitalize">{event.action} by {event.actor_name} ({event.actor_username})</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(event.occurred_at).toLocaleString()}</p>
                    {changedFields.map((key) => (
                      <p key={key} className="mt-2 break-words"><b>{labels[key]}:</b> {display(event.before_data?.[key])} → {display(event.after_data?.[key])}</p>
                    ))}
                    {event.details?.proof_action && <p className="mt-2">Payment proof {event.details.proof_action}.</p>}
                    {!!event.details?.bills_added?.length && <p className="mt-2 break-words">Bills added: {event.details.bills_added.join(", ")}</p>}
                    {!!event.details?.bills_removed?.length && <p className="mt-2 break-words">Bills removed: {event.details.bills_removed.join(", ")}</p>}
                    {event.action === "updated" && !changedFields.length && !event.details?.proof_action &&
                      !event.details?.bills_added?.length && !event.details?.bills_removed?.length && <p className="mt-2 text-slate-500">No visible field changes.</p>}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
