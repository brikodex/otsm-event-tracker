import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "amber" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-obsidian text-white hover:bg-[#23252A] active:scale-[0.99] border border-obsidian shadow-[0_1px_2px_rgba(17,18,20,0.08)]",
      amber:
        "bg-brand text-obsidian hover:bg-sun active:scale-[0.99] border border-brand font-semibold shadow-[0_1px_2px_rgba(230,132,21,0.18)]",
      secondary:
        "bg-brand-tint text-brand-ink hover:bg-[#FCE8C7] active:scale-[0.99] border border-brand/25",
      outline:
        "bg-surface text-ink hover:bg-ivory active:scale-[0.99] border border-border",
      ghost:
        "bg-transparent text-slate hover:text-ink hover:bg-ivory border border-transparent",
      danger:
        "bg-danger text-white hover:bg-[#AC3434] active:scale-[0.99] border border-danger",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-9 px-3 text-xs font-medium rounded-lg",
      md: "h-11 px-4 text-sm font-medium rounded-xl",
      lg: "min-h-12 px-5 py-3 text-[15px] font-semibold rounded-xl",
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-2 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "w-full h-11 px-3.5 rounded-xl bg-surface text-ink text-[15px] border transition-all duration-150 placeholder:text-slate/60 focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand",
          hasError
            ? "border-danger focus:border-danger focus:ring-danger/20"
            : "border-border hover:border-[#D5CEC0]",
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export function Label({
  className,
  children,
  required,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      className={cn("block text-sm font-medium text-ink mb-1.5", className)}
      {...props}
    >
      {children}
      {required && (
        <span className="text-danger ml-1" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "bg-surface border border-border rounded-2xl shadow-[0_1px_3px_rgba(17,18,20,0.03)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: "neutral" | "forest" | "gold" | "success" | "warning" | "danger";
  className?: string;
}) {
  const styles: Record<string, string> = {
    neutral: "bg-ivory text-ink border-border",
    forest: "bg-brand-tint text-brand-ink border-brand/25",
    gold: "bg-[#FEF6E6] text-brand-ink border-sun/45",
    success: "bg-[#EAF7F1] text-success border-success/25",
    warning: "bg-[#FBF4E7] text-[#9A5B13] border-warning/30",
    danger: "bg-[#FCEEEE] text-danger border-danger/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full border",
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("rounded-lg bg-[#EDE7DC] animate-pulse", className)}
      aria-hidden="true"
    />
  );
}
