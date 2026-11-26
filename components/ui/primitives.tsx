import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-forest text-white hover:bg-forest-dark active:bg-forest-dark border border-forest",
      secondary:
        "bg-forest-tint text-forest hover:bg-[#E2EBE7] border border-forest/20",
      outline:
        "bg-surface text-ink hover:bg-ivory border border-border",
      ghost:
        "bg-transparent text-slate hover:text-ink hover:bg-ivory border border-transparent",
      danger:
        "bg-danger text-white hover:bg-[#AD3B3B] border border-danger",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-9 px-3 text-xs font-medium rounded-md",
      md: "h-11 px-4 text-sm font-medium rounded-lg",
      lg: "min-h-12 px-5 py-3 text-[15px] font-semibold rounded-lg",
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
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
          "w-full h-11 px-3.5 rounded-lg bg-surface text-ink text-[15px] border transition-colors placeholder:text-slate/65 focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest",
          hasError ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border",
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
        "bg-surface border border-border rounded-[10px]",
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
    forest: "bg-forest-tint text-forest border-forest/20",
    gold: "bg-[#FAF4E8] text-gold-ink border-gold/40",
    success: "bg-[#EAF6F0] text-success border-success/25",
    warning: "bg-[#FBF4E7] text-[#9A6B1F] border-warning/30",
    danger: "bg-[#FCEEEE] text-danger border-danger/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md border",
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
      className={cn("rounded-md bg-[#EBEAE4] animate-pulse", className)}
      aria-hidden="true"
    />
  );
}
