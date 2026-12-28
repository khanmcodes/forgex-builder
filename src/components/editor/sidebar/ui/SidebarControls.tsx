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
  children,
  className,
  ...props
}: Omit<React.ComponentProps<"select">, "onChange" | "value"> & {
  value: string | number;
  onChange: (value: string) => void;
  options?: readonly string[];
}) {
  return (
    <span className={cn("relative block w-full max-w-[172px]", className)}>
      <select
        {...props}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="block h-9 w-full cursor-pointer appearance-none truncate rounded-md border border-bb-border bg-bb-surface pl-3 pr-8 text-[13px] text-bb-text outline-none transition-colors hover:border-bb-muted/60 hover:bg-bb-surface-raised focus-visible:border-bb-accent focus-visible:ring-2 focus-visible:ring-bb-accent/20"
      >
        {children ?? options?.map(option => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
      <ChevronsUpDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-bb-muted" />
    </span>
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
    <div className="flex max-w-[172px] gap-0.5 rounded-md border border-bb-border bg-bb-surface p-0.5 text-[12px] font-medium">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className="bb-button bb-quiet flex-1 rounded-[5px] px-3 py-1.5 capitalize"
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
