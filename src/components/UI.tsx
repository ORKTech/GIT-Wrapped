import React from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary:
      "bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm active:scale-[0.98]",
    secondary:
      "bg-surface-elevated border border-line text-ink hover:bg-surface-subtle",
    ghost: "text-ink-muted hover:text-ink hover:bg-surface-subtle",
    danger:
      "bg-rose-500/12 border border-rose-500/30 text-rose-400 hover:bg-rose-500/20",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-5 py-3 text-sm font-semibold",
  };
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl bg-surface-elevated border border-line p-5 ${className}`}
    >
      {children}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-2xl border border-dashed border-line bg-surface-elevated/40">
      <div className="w-14 h-14 rounded-2xl bg-violet-500/10 text-violet-400 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-ink mb-2">{title}</h3>
      <p className="text-sm text-ink-muted max-w-md mb-6">{description}</p>
      {action}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex items-start justify-between gap-4 cursor-pointer py-2">
      <div>
        <div className="text-sm font-medium text-ink">{label}</div>
        {description && (
          <div className="text-xs text-ink-muted mt-0.5">{description}</div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
          checked ? "bg-violet-500" : "bg-surface-subtle border border-line"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}

export function ToastBanner({
  error,
  notice,
  onClearError,
}: {
  error: string | null;
  notice: string | null;
  onClearError: () => void;
}) {
  if (!error && !notice) return null;
  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-md">
      {error && (
        <div className="flex items-start gap-3 rounded-xl bg-rose-950/90 border border-rose-500/40 px-4 py-3 text-sm text-rose-100 shadow-2xl backdrop-blur">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          <button
            onClick={onClearError}
            className="text-rose-300 hover:text-white"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2.5 rounded-xl bg-emerald-950/90 border border-emerald-500/40 px-4 py-3 text-sm text-emerald-100 shadow-2xl backdrop-blur">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}

export function ProgressOverlay({
  message,
  percent,
  onCancel,
}: {
  message: string;
  percent: number;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6">
      <div className="w-full max-w-md rounded-2xl bg-surface-elevated border border-line p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-ink">
            Analyzing local Git history
          </h3>
          <span className="text-xs font-mono text-violet-400">
            {Math.round(percent)}%
          </span>
        </div>
        <p className="text-xs text-ink-muted mb-4">{message}</p>
        <div className="h-2.5 rounded-full bg-surface-subtle overflow-hidden mb-5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-orange-400 transition-all duration-300"
            style={{ width: `${Math.max(4, Math.min(100, percent))}%` }}
          />
        </div>
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
