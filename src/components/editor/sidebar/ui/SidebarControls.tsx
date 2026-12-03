"use client";

import { ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";

export function SidebarRow({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 py-3",
        className,
      )}
    >
      <span className="min-w-0 max-w-[52%] shrink text-[13px] leading-snug text-bb-muted">
        {label}
      </span>
      <div className="flex min-w-0 flex-1 justify-end">{children}</div>
    </div>
  );
}

export function SidebarSelect({
  value,
  onChange,
  options,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  className?: string;
}) {
  return (
    <div className={cn("relative w-full max-w-[172px]", className)}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full cursor-pointer appearance-none rounded-lg border border-bb-border bg-bb-surface py-2 pl-3 pr-9 text-[13px] text-bb-text outline-none hover:bg-bb-surface-raised focus:border-ring focus:ring-2 focus:ring-ring/30"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <ChevronsUpDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-bb-muted" />
    </div>
  );
}

export function SidebarSegmented({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex max-w-[172px] rounded-lg border border-bb-border bg-bb-surface p-0.5 text-[12px] font-medium">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "flex-1 rounded-[6px] px-3 py-1.5 capitalize transition-colors",
            value === opt.value
              ? "bg-bb-surface-raised text-white"
              : "text-bb-muted hover:text-bb-text",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function SidebarToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <Switch
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
    />
  );
}

export function SidebarSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <div className="flex items-center gap-2.5 py-3">
      <span className="w-[118px] shrink-0 text-[13px] leading-snug text-bb-muted">
        {label}
      </span>
      <Slider
        className="min-w-0 flex-1"
        min={min}
        max={max}
        step={step}
        value={value}
        onValueChange={(next) => {
          const n = Array.isArray(next) ? next[0] : next;
          onChange(n);
        }}
      />
      <span className="w-11 shrink-0 text-right text-[13px] tabular-nums text-bb-muted">
        {format(value)}
      </span>
    </div>
  );
}