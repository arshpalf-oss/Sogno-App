"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "gold";
  size?: "sm" | "md" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const variants: Record<string, string> = {
      primary:
        "bg-[#3D2418] text-[#FAF6F0] hover:bg-[#2A1A12] active:scale-[0.99] shadow-warm disabled:bg-[#8E7B70] disabled:opacity-60",
      secondary:
        "bg-[#F2EAE0] text-[#2A1A12] hover:bg-[#E7DAC9] border border-[#E4D8C7]",
      outline:
        "bg-transparent text-[#2A1A12] border border-[#CFC0AA] hover:bg-[#F2EAE0]",
      ghost: "bg-transparent text-[#4E3427] hover:bg-[#F2EAE0]/80",
      danger:
        "bg-[#A63D2F] text-[#FFFDF9] hover:bg-[#8D3125] disabled:opacity-60",
      gold:
        "bg-[#B68B4C] text-[#FFFDF9] hover:bg-[#9E7538] shadow-warm",
    };

    const sizes: Record<string, string> = {
      sm: "h-9 px-3.5 text-xs font-semibold rounded-full",
      md: "h-11 px-5 text-sm font-semibold rounded-full",
      lg: "h-12 px-7 text-base font-semibold rounded-full",
      icon: "h-10 w-10 rounded-full p-0",
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "w-full h-11 rounded-xl border border-[#D8CBB8] bg-[#FFFDF9] px-3.5 text-sm text-[#2A1A12] placeholder:text-[#8E7A6E] focus:border-[#B68B4C] focus:outline-none focus:ring-2 focus:ring-[#B68B4C]/25 disabled:opacity-60 disabled:bg-[#F2EAE0]",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full min-h-[84px] rounded-xl border border-[#D8CBB8] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#2A1A12] placeholder:text-[#8E7A6E] focus:border-[#B68B4C] focus:outline-none focus:ring-2 focus:ring-[#B68B4C]/25 disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "w-full h-11 rounded-xl border border-[#D8CBB8] bg-[#FFFDF9] px-3.5 text-sm text-[#2A1A12] focus:border-[#B68B4C] focus:outline-none focus:ring-2 focus:ring-[#B68B4C]/25 disabled:opacity-60",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export function Label({
  className,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("block text-xs font-semibold uppercase tracking-wide text-[#5C4437] mb-1.5", className)}
      {...props}
    >
      {children}
    </label>
  );
}

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#E4D8C7] bg-[#FFFDF9] shadow-warm",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  className,
  variant = "neutral",
  children,
}: {
  className?: string;
  variant?: "neutral" | "veg" | "gold" | "success" | "warning" | "danger" | "espresso";
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    neutral: "bg-[#F2EAE0] text-[#4E3427] border-[#E4D8C7]",
    veg: "bg-[#EBF5EE] text-[#1F7A3E] border-[#B9DFC5]",
    gold: "bg-[#FAF2E1] text-[#805B22] border-[#E6D0A7]",
    success: "bg-[#E9F3EE] text-[#266044] border-[#B7D7C7]",
    warning: "bg-[#FBF1E1] text-[#9B6010] border-[#E9CFA0]",
    danger: "bg-[#FCECE9] text-[#A63D2F] border-[#ECC2BA]",
    espresso: "bg-[#2A1A12] text-[#FAF6F0] border-[#2A1A12]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
        checked ? "bg-[#3D2418]" : "bg-[#D3C4B0]"
      )}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#FFFDF9] shadow transition-transform",
          checked ? "translate-x-5" : "translate-x-0"
        )}
      />
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2A1A12]/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          "w-full max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9] border border-[#E4D8C7] shadow-warm-lg",
          maxWidth
        )}
      >
        {(title || subtitle) && (
          <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#EFE6DA] bg-[#FFFDF9]/95 backdrop-blur px-5 py-4">
            <div>
              {title && (
                <h2 className="font-display text-2xl font-semibold text-[#2A1A12] leading-tight">
                  {title}
                </h2>
              )}
              {subtitle && <p className="text-xs text-[#725A4E] mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F2EAE0] text-[#4E3427] hover:bg-[#E4D8C7] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-[#EAE0D2]", className)} />;
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-[#E4D8C7]", className)} />;
}
