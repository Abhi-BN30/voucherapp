"use client";

import { useEffect, useId, useRef, useState } from "react";

type Props = {
  value: string[];
  options: readonly string[];
  placeholder: string;
  searchPlaceholder: string;
  onChange: (value: string[]) => void;
  className?: string;
};

export default function MultiSelect({
  value, options, placeholder, searchPlaceholder, onChange, className = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = options.filter((option) =>
    option.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div ref={rootRef} className={`relative ${className}`} onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
        setQuery("");
        buttonRef.current?.focus();
      }
    }}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setOpen((current) => !current);
          if (open) setQuery("");
        }}
        aria-label={`${placeholder}: ${value.length ? value.join(", ") : "none selected"}`}
        aria-expanded={open}
        aria-controls={panelId}
        className="lux-input flex w-full items-center justify-between text-left"
      >
        <span className={`min-w-0 truncate ${value.length ? "text-[#18202d]" : "text-slate-400"}`} title={value.join(", ")}>
          {value.length ? value.join(", ") : placeholder}
        </span>
        <span aria-hidden="true" className={`ml-3 text-xs text-[#b8955a] transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
      </button>
      {open && (
        <div id={panelId} className="absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-2xl border border-[#e6e0d5] bg-[#fffdf8] shadow-[0_18px_45px_rgba(16,24,39,.14)]">
          <div className="border-b border-[#eee9df] p-2">
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)}
              aria-label={searchPlaceholder} placeholder={searchPlaceholder}
              className="lux-input !rounded-xl !py-2.5 text-sm" />
          </div>
          <div className="max-h-60 overflow-y-auto p-1.5" role="group" aria-label={placeholder}>
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-sm text-slate-500">No matches found.</div>
            ) : filtered.map((option) => (
              <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${value.includes(option) ? "bg-[#f4ead7] font-semibold text-[#101827]" : "text-slate-700 hover:bg-[#fbf7ee]"}`}>
                <input type="checkbox" checked={value.includes(option)}
                  onChange={() => onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option])} />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {value.length > 0 && (
            <div className="border-t border-[#eee9df] p-2">
              <button type="button" onClick={() => onChange([])} className="px-3 py-1 text-sm font-semibold text-[#8b6b38] hover:underline">
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
