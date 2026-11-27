"use client";

import { Check } from "lucide-react";
import { PROFILES } from "@/lib/options";
import type { ProfileId } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ProfileSelectorProps {
  value: ProfileId | "";
  onChange: (profile: ProfileId) => void;
  compact?: boolean;
}

export function ProfileSelector({
  value,
  onChange,
  compact = false,
}: ProfileSelectorProps) {
  return (
    <div
      className={cn(
        "grid gap-2",
        compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
      )}
    >
      {PROFILES.map((profile) => {
        const selected = value === profile.id;
        return (
          <button
            key={profile.id}
            type="button"
            onClick={() => onChange(profile.id)}
            aria-pressed={selected}
            className={cn(
              "w-full text-left px-3.5 rounded-xl border transition-all duration-150 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.995]",
              compact ? "min-h-11 py-2.5" : "min-h-13 py-3",
              selected
                ? "border-[1.5px] border-brand bg-brand-tint shadow-[0_2px_8px_rgba(230,132,21,0.12)]"
                : "border-border bg-surface hover:border-brand/50 hover:bg-ivory/50",
            )}
          >
            <div className="min-w-0">
              <p
                className={cn(
                  "text-[14px] font-semibold leading-snug",
                  selected ? "text-ink" : "text-ink",
                )}
              >
                {profile.label}
              </p>
              {!compact && (
                <p className="text-xs text-slate mt-0.5 leading-snug">
                  {profile.description}
                </p>
              )}
            </div>
            <span
              className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors",
                selected
                  ? "bg-brand border-brand text-white"
                  : "border-border bg-ivory text-transparent",
              )}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
