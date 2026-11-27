"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import * as React from "react";
import { COUNTRIES, getCountryName } from "@/lib/options";
import { cn } from "@/lib/utils";

interface CountryPickerProps {
  value: string;
  onChange: (code: string) => void;
  hasError?: boolean;
}

const QUICK_COUNTRIES = ["MG", "RE", "FR", "MU", "KM"];

export function CountryPicker({
  value,
  onChange,
  hasError,
}: CountryPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery("");
    }
  }, [open]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {QUICK_COUNTRIES.map((code) => {
          const selected = value === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => onChange(code)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-150 cursor-pointer",
                selected
                  ? "bg-obsidian text-white border-obsidian shadow-[0_1px_2px_rgba(17,18,20,0.12)]"
                  : "bg-surface text-ink border-border hover:border-brand/50 hover:bg-brand-tint/40",
              )}
            >
              {getCountryName(code)}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "w-full min-h-12 px-3.5 rounded-xl bg-surface border flex items-center justify-between gap-2 text-left text-[15px] cursor-pointer transition-all duration-150",
          hasError
            ? "border-danger"
            : "border-border hover:border-brand/70",
        )}
      >
        <span className={value ? "text-ink font-medium" : "text-slate"}>
          {value ? getCountryName(value) : "Sélectionner un pays..."}
        </span>
        <ChevronDown className="w-4 h-4 text-slate shrink-0" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choisir un pays"
        >
          <div className="bg-surface w-full sm:max-w-md rounded-t-[14px] sm:rounded-[12px] border border-border max-h-[82vh] flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-border flex items-center gap-2">
              <Search className="w-4 h-4 text-slate shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un pays..."
                className="flex-1 text-[15px] bg-transparent text-ink placeholder:text-slate/65 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="p-1.5 rounded-md text-slate hover:text-ink hover:bg-ivory cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-border/70">
              {filtered.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate">
                  Aucun pays trouvé pour « {query} ».
                </p>
              ) : (
                filtered.map((country) => {
                  const isSelected = value === country.code;
                  return (
                    <button
                      key={country.code}
                      type="button"
                      onClick={() => {
                        onChange(country.code);
                        setOpen(false);
                      }}
                      className={cn(
                        "w-full px-4 py-3.5 text-left flex items-center justify-between text-[15px] cursor-pointer transition-colors",
                        isSelected
                          ? "bg-brand-tint text-brand-ink font-semibold"
                          : "hover:bg-ivory text-ink",
                      )}
                    >
                      <span>{country.name}</span>
                      {isSelected && <Check className="w-4 h-4 text-brand" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
