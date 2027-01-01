"use client";

import { useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Plus, Pipette, X } from "lucide-react";
import { HexColorPicker } from "react-colorful";
import { createEditorSampler } from "@/lib/sampleEditorColor";
import { cn } from "@/lib/utils";
import {
  hexToRgb,
  normalizeHex,
  pickScreenColor,
  rgbToHex,
} from "@/lib/color";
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
  children?: React.ReactNode;
  title: string;
  value: string;
  onApply: (hex: string) => void;
};

export function ColorWheelTrigger({
  className,
  children,
  title,
  value,
  onApply,
}: ColorWheelTriggerProps) {
  const [sampling, setSampling] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={next => { setOpen(next); setSampling(false); }}>
      <Dialog.Trigger type="button" aria-label={`Open color picker for ${title}`} data-tooltip={title}
        className={cn("flex items-center gap-3 text-left", children ? "bb-button bb-surface-button" : "bb-swatch", className)}
      >
        <span className={cn("block shrink-0 rounded-full border border-bb-border p-1", children ? "size-9" : "size-full")}
          style={{ background: "conic-gradient(red,yellow,lime,aqua,blue,magenta,red)" }}>
          <span className="block size-full rounded-full border border-bb-panel" style={{backgroundColor:value}} />
        </span>
        {children}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50" />
        <Dialog.Popup data-keep-layer-selection
          className={sampling
            ? "fixed inset-0 z-50 text-bb-text"
            : "fixed left-2 top-[calc(var(--editor-offset,0px)+var(--editor-height,100dvh)/2)] z-50 max-h-[calc(var(--editor-height,100dvh)-1.5rem)] w-[min(320px,92vw)] -translate-y-1/2 overflow-auto overscroll-contain max-sm:left-1/2 max-sm:-translate-x-1/2 rounded-xl border border-bb-border bg-bb-panel text-bb-text shadow-xl"}>
          {open && (
            <ColorPickerPanel sampling={sampling} setSampling={setSampling} title={title} initialHex={normalizeHex(value)}
              onCancel={() => setOpen(false)} onChange={onApply} />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ColorPickerPanel({
  sampling,
  setSampling,
  title,
  initialHex,
  onCancel,
  onChange,
}: {
  title: string;
  sampling: boolean;
  setSampling: (active: boolean) => void;
  initialHex: string;
  onCancel: () => void;
  onChange: (hex: string) => void;
}) {
  const [hex, setHex] = useState(initialHex);
  const [hexInput, setHexInput] = useState(initialHex);
  const [rgb, setRgb] = useState(() => hexToRgb(initialHex));
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("forgex-swatches") ?? "null");
      if (Array.isArray(stored)) return stored.filter(c => /^#[0-9a-f]{6}$/i.test(c));
    } catch { /* Storage may be disabled. */ }
    return DEFAULT_SAVED;
  });


  const applyHex = (raw: string) => {
    if (!/^#?([a-f0-9]{3}|[a-f0-9]{6})$/i.test(raw.trim())) {
      setHexInput(hex);
      return;
    }
    const next = normalizeHex(raw.trim());
    setHex(next);
    setHexInput(next);
    setRgb(hexToRgb(next));
    if (next !== hex) onChange(next);
  };

  const applyRgb = (channel: "r" | "g" | "b", n: number) => {
    const clamped = Math.min(255, Math.max(0, n));
    const next = { ...rgb, [channel]: clamped };
    setRgb(next);
    applyHex(rgbToHex(next));
  };

  const native = "EyeDropper" in window;
  const eyedropper = async () => {
    if (!native) {
      setSampling(true);
      return;
    }
    const picked = await pickScreenColor();
    if (picked) applyHex(picked);
  };

  if (sampling) return (
    <DesignEyedropper onCancel={() => setSampling(false)} onPick={color => {
      applyHex(color);
      setSampling(false);
    }} />
  );

  return (
    <div className="forgex-color-picker flex flex-col">
      <div className="flex items-start justify-between border-b border-bb-border px-3.5 py-3">
        <div>
          <Dialog.Title className="text-[15px] font-semibold text-bb-text">{title}</Dialog.Title>
          <p className="text-[12px] text-bb-muted">Choose a color</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="bb-button bb-quiet grid size-9 place-items-center"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 px-3.5 py-3">
        <HexColorPicker color={hex} onChange={applyHex} />

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <button type="button"
              className="bb-button bb-surface-button grid size-8 shrink-0 place-items-center"
              onClick={eyedropper} aria-label={native ? "Pick color from screen" : "Pick color from design"}>
              <Pipette className="h-4 w-4" />
            </button>
            <span
              className="h-9 w-9 shrink-0 rounded-full border border-bb-border"
              style={{ backgroundColor: hex }}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <Label className="text-[10px] uppercase tracking-wide text-bb-muted">
                Hex
              </Label>
              <Input
                aria-label="Hex color" value={hexInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setHexInput(raw);
                  if (/^#?[a-f0-9]{6}$/i.test(raw)) applyHex(raw);
                }}
                onBlur={() => applyHex(hexInput)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyHex(hexInput);
                }}
                className="h-9 border-bb-border bg-bb-surface font-mono text-[12px]"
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
                  aria-label={{ r: "Red", g: "Green", b: "Blue" }[ch]}
                  value={rgb[ch]}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                    if (digits === "") return;
                    applyRgb(ch, parseInt(digits, 10));
                  }}
                  className="h-9 border-bb-border bg-bb-surface pl-7 pr-2 text-[12px] tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-medium text-bb-text">
              Saved colors
            </span>
            <button
              type="button"
              onClick={() => {
                if (!saved.some((c) => c.toUpperCase() === hex.toUpperCase())) {
                  const next = [...saved, hex];
                  setSaved(next);
                  try { localStorage.setItem("forgex-swatches", JSON.stringify(next)); } catch { /* Session only. */ }
                }
              }}
              className="bb-button bb-quiet p-1"
              aria-label="Save current color"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {saved.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => { if (hex === color) onChange(color); else applyHex(color); }}
                aria-pressed={hex.toUpperCase() === color.toUpperCase()}
                className="bb-swatch relative size-9 border-2 border-bb-border aria-pressed:after:absolute aria-pressed:after:inset-0 aria-pressed:after:rounded-full aria-pressed:after:border-2 aria-pressed:after:border-white aria-pressed:after:shadow-[0_0_0_1px_black]"
                style={{ backgroundColor: color }}
                aria-label={`Saved color ${color}`} data-tooltip={`Saved color · ${color}`}
              />
            ))}
          </div>
        </div>
        <button type="button" onClick={onCancel} className="bb-button bb-primary w-full py-2 text-sm">Done</button>
      </div>
    </div>
  );
}

function DesignEyedropper({ onCancel, onPick }: {
  onCancel: () => void;
  onPick: (color: string) => void;
}) {
  const [sample] = useState(createEditorSampler);
  const [color, setColor] = useState<string | null>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const request = useRef(0);

  const inspect = async (x: number, y: number, commit: boolean) => {
    const id = ++request.current;
    const picked = await sample(x, y, lens.current).catch(() => null);
    if (id !== request.current || !preview.current) return;
    if (commit && picked) return onPick(picked);
    preview.current.style.left = (x + 152 > window.innerWidth ? x - 146 : x + 18) + "px";
    preview.current.style.top = (y + 178 > window.innerHeight ? y - 172 : y + 18) + "px";
    setColor(picked);
  };

  return (
    <div className="absolute inset-0 cursor-crosshair touch-none"
      onPointerMove={e => void inspect(e.clientX, e.clientY, false)}
      onClick={e => void inspect(e.clientX, e.clientY, true)}
      onKeyDown={e => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onCancel();
        }
      }}>
      <div ref={preview} hidden={!color} className="pointer-events-none absolute overflow-hidden rounded-xl border border-bb-border bg-bb-panel shadow-xl">
        <div className="relative">
          <canvas ref={lens} width={11} height={11} className="block size-[121px] [image-rendering:pixelated]" />
          <span className="absolute inset-0 m-auto size-[11px] border border-white outline outline-black" />
        </div>
        <div className="flex items-center justify-center gap-2 py-1.5 font-mono text-xs text-bb-text">
          <span className="size-4 rounded-full border border-bb-border" style={{ backgroundColor: color ?? undefined }} />
          {color}
        </div>
      </div>
      <Dialog.Title className="sr-only">Pick a color from the pattern or 3D preview</Dialog.Title>
      <button type="button" className="bb-button bb-surface-button absolute right-4 bottom-4 px-3 py-2 text-[13px]"
        onClick={e => {
          e.stopPropagation();
          onCancel();
        }}>Cancel</button>
    </div>
  );
}
