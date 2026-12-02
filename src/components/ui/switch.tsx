"use client";

import { cn } from "@/lib/utils";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled }: SwitchProps) {
  return (
    <label className={cn("flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2", disabled && "cursor-not-allowed opacity-60")}>
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        {description ? <span className="block text-sm text-muted">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn("relative h-8 w-14 shrink-0 rounded-full border-2 border-ink transition-colors", checked ? "bg-lime" : "bg-surface-2")}
      >
        <span className={cn("absolute top-0.5 size-6 rounded-full bg-ink transition-transform", checked ? "translate-x-[1.6rem]" : "translate-x-0.5")} />
      </button>
    </label>
  );
}
