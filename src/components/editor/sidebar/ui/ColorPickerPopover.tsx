"use client";

import { useState } from "react";
import { Plus, Pipette, X } from "lucide-react";
import { HexColorPicker } from "react-colorful";
import { cn } from "@/lib/utils";
import {
  hexToRgb,
  normalizeHex,
  pickScreenColor,
  rgbToHex,
} from "@/lib/color";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEFAULT_SAVED = [
  "#7DBA8E",
  "#E8E4B0",
  "#6B2838",
  "#F5F0E6",
  "#3D5244",
  "#4A4A4E",
  "#E8C4C4",
];

type ColorWheelTriggerProps = {
  className?: string;
  title: string;
  value: string;
  onApply: (hex: string) => void;
};

export function ColorWheelTrigger({
  className,
  title,
  value,
  onApply,
}: ColorWheelTriggerProps) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setSession((s) => s + 1);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
      <PopoverTrigger
        type="button"
        className={cn(
          "flex items-center justify-center rounded-full border border-bb-border transition-transform hover:scale-105",
          className,
        )}
        style={{
          background:
            "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
        }}
        aria-label="Open colour picker"
      />
      {open ? (
        <PopoverContent
          side="left"
          align="start"
          sideOffset={12}
          className="w-[min(320px,calc(100vw-1.5rem))] gap-0 rounded-xl border-bb-border bg-bb-panel p-0 shadow-xl ring-bb-border"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ColorPickerPanel
            key={session}
            title={title}
            initialHex={normalizeHex(value)}
            onCancel={() => setOpen(false)}
            onApply={(hex) => {
              onApply(hex);
              setOpen(false);
            }}
          />
        </PopoverContent>
      ) : null}
    </Popover>
  );
}

function ColorPickerPanel({
  title,
  initialHex,
  onCancel,
  onApply,
}: {
  title: string;
  initialHex: string;
  onCancel: () => void;
  onApply: (hex: string) => void;
}) {
  const [hex, setHex] = useState(initialHex);
  const [hexInput, setHexInput] = useState(initialHex);
  const [rgb, setRgb] = useState(() => hexToRgb(initialHex));
  const [saved, setSaved] = useState(DEFAULT_SAVED);

  const applyHex = (raw: string) => {
    const next = normalizeHex(raw.startsWith("#") ? raw : `#${raw}`);
    setHex(next);
    setHexInput(next);
    setRgb(hexToRgb(next));
  };

  const applyRgb = (channel: "r" | "g" | "b", n: number) => {
    const clamped = Math.min(255, Math.max(0, n));
    const next = { ...rgb, [channel]: clamped };
    setRgb(next);
    applyHex(rgbToHex(next));
  };

  const eyedropper = async () => {
    const picked = await pickScreenColor();
    if (picked) applyHex(picked);
  };

  return (
    <div className="forgex-color-picker flex flex-col">
      <div className="flex items-start justify-between border-b border-bb-border px-3.5 py-3">
        <div>
          <p className="text-[15px] font-semibold text-bb-text">{title}</p>
          <p className="text-[12px] text-bb-muted">Choose a colour</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md p-1 text-bb-muted hover:bg-bb-surface hover:text-bb-text"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 px-3.5 py-3">
        <HexColorPicker color={hex} onChange={applyHex} />

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="shrink-0 border-bb-border bg-bb-surface"
              onClick={eyedropper}
              aria-label="Pick colour from screen"
            >
              <Pipette className="h-4 w-4" />
            </Button>
            <span
              className="h-9 w-9 shrink-0 rounded-full border border-bb-border"
              style={{ backgroundColor: hex }}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <Label className="text-[10px] uppercase tracking-wide text-bb-muted">
                Hex
              </Label>
              <Input
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                onBlur={() => applyHex(hexInput)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyHex(hexInput);
                }}
                className="h-7 border-bb-border bg-bb-surface font-mono text-[12px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["r", "g", "b"] as const).map((ch) => (
              <div key={ch} className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium uppercase text-bb-muted">
                  {ch}
                </span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={rgb[ch]}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                    if (digits === "") return;
                    applyRgb(ch, parseInt(digits, 10));
                  }}
                  className="h-7 border-bb-border bg-bb-surface pl-7 pr-2 text-[12px] tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-medium text-bb-text">
              Saved colours
            </span>
            <button
              type="button"
              onClick={() => {
                if (!saved.some((c) => c.toUpperCase() === hex.toUpperCase())) {
                  setSaved((s) => [...s, hex]);
                }
              }}
              className="rounded-md p-1 text-bb-muted hover:bg-bb-surface hover:text-bb-text"
              aria-label="Save current colour"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {saved.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => applyHex(color)}
                className={cn(
                  "h-7 w-7 rounded-full border-2 transition-transform hover:scale-105",
                  hex.toUpperCase() === color.toUpperCase()
                    ? "border-bb-accent"
                    : "border-transparent",
                )}
                style={{ backgroundColor: color }}
                aria-label={`Saved ${color}`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-bb-border p-3.5">
        <Button
          type="button"
          variant="outline"
          className="h-9 border-bb-border bg-bb-surface text-bb-text hover:bg-bb-surface-raised"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="button"
          className="h-9 font-semibold"
          onClick={() => onApply(hex)}
        >
          Apply colour
        </Button>
      </div>
    </div>
  );
}