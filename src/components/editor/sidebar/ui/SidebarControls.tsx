"use client";

import { useRef } from "react";
import { ChevronsUpDown, type LucideIcon } from "lucide-react";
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

export const sidebarButtonState = cn(
  "text-bb-muted transition-colors focus-visible:outline-2 focus-visible:outline-bb-accent",
  "hover:bg-bb-surface-raised hover:text-bb-text",
  "aria-pressed:bg-bb-accent/10 aria-pressed:text-bb-text aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-bb-accent/60",
);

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
          aria-pressed={value === opt.value}
          className={cn("flex-1 rounded-md px-3 py-1.5 capitalize", sidebarButtonState)}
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
  icon: Icon,
  valueControl,
  action,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number, recordHistory: boolean) => void;
  format: (value: number) => string;
  icon?: LucideIcon;
  valueControl?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const dragging = useRef(false);
  const displayValue = format(value);

  return (
    <div className="py-1">
      <div className="flex min-h-6 items-center gap-2 text-[13px] leading-snug">
        <span className="mr-auto flex items-center gap-1.5 text-bb-muted">
          {Icon && <Icon size={15} aria-hidden="true" />}
          {label}
        </span>
        {valueControl ?? (
          <span className="text-xs font-medium tabular-nums text-bb-text">{displayValue}</span>
        )}
        {action}
      </div>
      <Slider
        aria-label={label}
        aria-valuetext={displayValue}
        min={min}
        max={max}
        step={step}
        value={value}
        onValueChange={(next, { reason }) => {
          // Record one undo step for the entire track press and drag.
          const pointer = reason === "track-press" || reason === "drag";
          onChange(Array.isArray(next) ? next[0] : next, !pointer || !dragging.current);
          dragging.current = pointer;
        }}
        onValueCommitted={() => { dragging.current = false; }}
      />
    </div>
  );
}
