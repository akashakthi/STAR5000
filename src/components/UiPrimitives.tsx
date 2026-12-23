import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { DcrStatus } from "../types/structural";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  children: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-1.5 font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500/40 select-none whitespace-nowrap";
  const sz = size === "sm" ? "h-7 px-2.5 text-[12px] rounded-lg" : "h-9 px-3.5 text-[13px] rounded-[9px]";
  const styles = {
    primary: "btn-primary-machined",
    secondary: "btn-secondary-machined",
    danger: "btn-danger-machined",
    ghost:
      "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 active:bg-slate-200/90 transition-colors",
  }[variant];

  return (
    <button type="button" className={`${base} ${sz} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: "safe" | "low" | "warn" | "fail" | "info" | "neutral";
}) {
  const map = {
    safe: "bg-emerald-50 text-emerald-700 border-emerald-200 shadow-[inset_0_1px_0_#fff]",
    low: "bg-sky-50 text-sky-700 border-sky-200 shadow-[inset_0_1px_0_#fff]",
    warn: "bg-amber-50 text-amber-700 border-amber-200 shadow-[inset_0_1px_0_#fff]",
    fail: "bg-red-50 text-red-700 border-red-200 shadow-[inset_0_1px_0_#fff]",
    info: "bg-blue-50 text-blue-700 border-blue-200 shadow-[inset_0_1px_0_#fff]",
    neutral: "bg-slate-100 text-slate-600 border-slate-200 shadow-[inset_0_1px_0_#fff]",
  }[tone];
  const dot = {
    safe: "bg-emerald-500 shadow-[0_0_6px_rgba(34,197,94,0.65)]",
    low: "bg-sky-500 shadow-[0_0_6px_rgba(2,132,199,0.55)]",
    warn: "bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.65)]",
    fail: "bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.7)]",
    info: "bg-blue-500 shadow-[0_0_6px_rgba(37,99,235,0.6)]",
    neutral: "bg-slate-400",
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${map}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

export function dcrStatusToTone(status: DcrStatus): "safe" | "low" | "warn" | "fail" {
  if (status === "FAIL") return "fail";
  if (status === "NEAR_LIMIT") return "warn";
  if (status === "SAFE") return "safe";
  return "low";
}

export function dcrStatusLabel(status: DcrStatus): string {
  if (status === "FAIL") return "FAIL";
  if (status === "NEAR_LIMIT") return "NEAR LIMIT";
  if (status === "SAFE") return "SAFE";
  return "LOW UTIL";
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className="flex w-full items-center justify-between py-1 text-left text-[12px] text-slate-700 hover:text-slate-900 cursor-pointer"
    >
      <span>{label}</span>
      <span
        className={`relative inline-flex h-[18px] w-[32px] items-center rounded-full border transition-all duration-150 ${
          checked
            ? "bg-gradient-to-b from-blue-500 to-blue-600 border-blue-700 shadow-[0_2px_6px_rgba(37,99,235,0.32),inset_0_1px_0_rgba(255,255,255,0.28)]"
            : "bg-slate-200 border-slate-300 shadow-[inset_0_1px_3px_rgba(15,23,42,0.12)]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.25)] transition-transform duration-150 ${
            checked ? "translate-x-[15px]" : "translate-x-[2px]"
          }`}
        />
      </span>
    </button>
  );
}

export function DcrMeter({ label, dcr, limitText }: { label: string; dcr: number; limitText?: string }) {
  const pct = Math.min(100, Math.max(2, dcr * 100));
  const bar =
    dcr > 1.0
      ? "from-red-500 to-red-600"
      : dcr >= 0.85
        ? "from-amber-400 to-amber-500"
        : dcr >= 0.50
          ? "from-emerald-400 to-emerald-600"
          : "from-sky-400 to-sky-600";
  const textCol =
    dcr > 1.0
      ? "text-red-600"
      : dcr >= 0.85
        ? "text-amber-700"
        : dcr >= 0.50
          ? "text-emerald-700"
          : "text-sky-700";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-slate-600">{label}</span>
        <span className={`font-mono font-semibold tabular-nums ${textCol}`}>
          {dcr.toFixed(3)} {limitText ? <span className="text-slate-400 font-normal">{limitText}</span> : null}
        </span>
      </div>
      <div className="h-[7px] w-full overflow-hidden rounded-full bg-slate-200/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.12)]">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${bar} transition-all duration-300`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
