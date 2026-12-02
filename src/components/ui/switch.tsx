"use client";

import { cn } from "@/lib/utils";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

/**
 * Track 52×32 (2px border → 48×28 inside), knob 24px anchored at left 2px.
 * Off: knob left on a neutral track. On: knob slides 20px right on lime.
 */
export function Switch({ checked, onChange, label, description, disabled }: SwitchProps) {
  return (
    <label className={cn("flex min-h-14 cursor-pointer items-center justify-between gap-4 py-3", disabled && "cursor-not-allowed opacity-60")}>
      <span className="min-w-0">
        <span className="block font-semibold leading-snug">{label}</span>
        {description ? <span className="mt-0.5 block text-sm leading-snug text-muted">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 transition-colors duration-200",
          checked ? "border-[#16121F] bg-lime" : "border-line bg-surface-3",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-0.5 top-0.5 size-6 rounded-full shadow-[0_1px_3px_rgb(0_0_0/0.3)] transition-transform duration-200 ease-out",
            checked ? "translate-x-5 bg-[#16121F]" : "translate-x-0 bg-ink",
          )}
        />
      </button>
    </label>
  );
}
