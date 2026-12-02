import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

const variants = {
  primary: "bg-coral text-[#16121F] hover:brightness-105 active:brightness-95 shadow-[0_3px_0_0_#16121F]",
  dark: "bg-ink text-bg hover:opacity-90",
  lime: "bg-lime text-[#16121F] hover:brightness-105 shadow-[0_3px_0_0_#16121F]",
  outline: "border-2 border-ink/80 text-ink hover:bg-ink/5",
  ghost: "text-ink hover:bg-ink/5",
  soft: "bg-surface-2 text-ink hover:bg-surface-3",
  danger: "bg-danger text-white hover:brightness-110",
} as const;

const sizes = {
  sm: "h-11 px-4 text-sm gap-1.5 min-w-11",
  md: "h-12 px-5 text-[15px] gap-2 min-w-12",
  lg: "h-14 px-7 text-base gap-2.5 min-w-14",
  icon: "h-11 w-11 p-0",
} as const;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, block, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex select-none items-center justify-center rounded-full font-bold transition-[transform,filter,opacity,background-color] duration-150 active:translate-y-px whitespace-nowrap disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-3 disabled:text-muted disabled:shadow-none disabled:brightness-100",
        variants[variant],
        sizes[size],
        block && "w-full",
        className,
      )}
      {...props}
    >
      {loading ? <Spinner className="size-5" /> : null}
      {children}
    </button>
  );
});

export function buttonClass(variant: keyof typeof variants = "primary", size: keyof typeof sizes = "md", extra?: string) {
  return cn(
    "inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-bold transition-[transform,filter,opacity,background-color] duration-150 active:translate-y-px",
    variants[variant],
    sizes[size],
    extra,
  );
}
