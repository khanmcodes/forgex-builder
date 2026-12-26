"use client";

import { useId, useRef, useState } from "react";
import {
  AlignCenter, AlignCenterHorizontal, AlignCenterVertical, ArrowLeft,
  ChevronDown, ChevronUp, Copy, FlipHorizontal2, FlipVertical2, Link2,
  MoveHorizontal, MoveVertical, Trash2, Type, ArrowUpDown, ArrowLeftRight,
  type LucideIcon,
  AlignLeft,
  AlignRight,
  Bold,
  CaseSensitive,
  Italic,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
import { SidebarRow } from "./ui/SidebarControls";
import { useEditorDesign } from "../EditorDesignContext";
import type {
  PrintLayer,
  ShapePrintLayer,
  TextPrintLayer,
} from "@/lib/designDocument";
import { presetCenter, presetsForLayer, transformForPlaceAt, type PlaceAtPreset } from "@/lib/placeAtPresets";
import { PATTERN_PIECES, MM_PER_CM } from "../sewing-pattern/patternData";
import { fitTextTransformToContent } from "@/lib/textLayerMeasure";

const FONT_FAMILIES = [
  { value: "Inter, system-ui, sans-serif", label: "Inter" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Arial, Helvetica, sans-serif", label: "Arial" },
  { value: '"Courier New", monospace', label: "Courier" },
  { value: "Impact, sans-serif", label: "Impact" },
];

const FONT_WEIGHTS = [
  { value: 400, label: "Regular" },
  { value: 500, label: "Medium" },
  { value: 600, label: "Semi Bold" },
  { value: 700, label: "Bold" },
  { value: 800, label: "Extra Bold" },
  { value: 900, label: "Black" },
];

type PresetProps = {
  onPresetApplied: (pieceId: PlaceAtPreset["pieceId"]) => void;
};

export function TransformSection({ onPresetApplied }: PresetProps) {
  const {
    selectedLayer: layer,
    selectLayer,
    updateLayer,
    updateLayerTransform,
    duplicateLayer,
    removeLayer,
  } = useEditorDesign();
  const opacityDrag = useRef<"idle" | "start" | "dragging">("idle");
  if (!layer) return null;

  const t = layer.transform;
  const piece = PATTERN_PIECES.find(p => p.id === layer.pieceId)!;
  const patch = (change: Partial<PrintLayer["transform"]>) => updateLayerTransform(layer.id, change);
  const percentage = Math.round(t.opacity * 100);
  const linked = layer.type !== "shape";

  const resize = (axis: "widthMm" | "heightMm", cm: number) => {
    const mm = cm * MM_PER_CM;
    if (layer.type === "shape") return patch({ [axis]: mm });
    if (layer.type === "text") {
      const fontSize = Math.max(1, Math.round(layer.fontSize * mm / t[axis] * 10) / 10);
      const box = fitTextTransformToContent({ ...layer, fontSize });
      updateLayer(layer.id, { fontSize, transform: { ...t, ...box } });
      return;
    }
    const { w, h } = layer.naturalSize;
    const aspect = layer.crop || w <= 0 || h <= 0 ? t.widthMm / t.heightMm : w / h;
    const widthMm = axis === "widthMm" ? mm : mm * aspect;
    const heightMm = widthMm / aspect;
    patch({
      widthMm,
      heightMm,
      xMm: t.xMm + (t.widthMm - widthMm) / 2,
      yMm: t.yMm + (t.heightMm - heightMm) / 2,
    });
  };

  return (
    <section data-keep-layer-selection className="-mt-2 min-w-0 space-y-3">
      <div className="sticky -top-4 z-10 -mx-1 flex items-center gap-0.5 border-b border-bb-border bg-bb-panel px-1 py-2">
        <button type="button" onClick={() => selectLayer(null)}
          className="mr-auto flex items-center gap-1 whitespace-nowrap rounded-md py-1.5 text-xs text-bb-muted hover:text-bb-text">
          <ArrowLeft size={14} /> Back to fabric
        </button>
        {linked && (
          <ToolButton label={layer.type === "text" ? "Mirror text" : "Flip horizontally"}
            icon={FlipHorizontal2} pressed={!!layer.mirrored}
            onClick={() => updateLayer(layer.id, { mirrored: !layer.mirrored })} />
        )}
        {layer.type === "image" && (
          <ToolButton label="Flip vertically" icon={FlipVertical2} pressed={!!layer.flippedVertical}
            onClick={() => updateLayer(layer.id, { flippedVertical: !layer.flippedVertical })} />
        )}
        <span className="mx-1 h-4 w-px bg-bb-border" />
        <ToolButton label="Duplicate layer" icon={Copy} onClick={() => duplicateLayer(layer.id)} />
        <ToolButton label="Delete layer" icon={Trash2} danger onClick={() => removeLayer(layer.id)} />
      </div>

      {layer.type !== "shape" && (
        <PlaceAtPanel layer={layer} updateLayer={updateLayer} onPresetApplied={onPresetApplied} />
      )}
      {layer.type === "text" && <TextStylePanel layer={layer} updateLayer={updateLayer} />}
      {layer.type === "shape" && <ShapeFields layer={layer} updateLayer={updateLayer} />}

      <div className="space-y-3 border-t border-bb-border pt-3">
        {layer.type === "image" && (
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="size-9 shrink-0 rounded-lg border border-bb-border bg-bb-surface bg-contain bg-center bg-no-repeat"
              style={{ backgroundImage: `url(${JSON.stringify(layer.src)})` }} />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-bb-text" title={layer.name}>{layer.name}</p>
              <span className={caption}>{layer.naturalSize.w} × {layer.naturalSize.h} px</span>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-bb-text">Transform</h3>
          {linked && <span className="flex items-center gap-1 text-[11px] text-bb-muted"><Link2 size={13} /> Proportional</span>}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <NumberField icon={MoveHorizontal} label="Width" unit="cm" min={0.5}
            value={t.widthMm / MM_PER_CM} onChange={v => resize("widthMm", v)} />
          <NumberField icon={MoveVertical} label="Height" unit="cm" min={0.5}
            value={t.heightMm / MM_PER_CM} onChange={v => resize("heightMm", v)} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <NumberField label="Position X" unit="cm" value={t.xMm / MM_PER_CM}
            onChange={v => patch({ xMm: v * MM_PER_CM })} />
          <NumberField label="Position Y" unit="cm" value={t.yMm / MM_PER_CM}
            onChange={v => patch({ yMm: v * MM_PER_CM })} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <NumberField label="Rotation" unit="°" step={1} value={t.rotationDeg} onChange={rotationDeg => patch({ rotationDeg })} />
          <div className="space-y-1">
            <div className={caption}>Rotate &amp; center</div>
            <div className={cn(fieldClass,"flex h-9 items-center justify-evenly")}>
              <ToolButton label="Rotate left 90°" icon={RotateCcw} onClick={() => patch({rotationDeg: t.rotationDeg - 90})} />
              <ToolButton label="Rotate right 90°" icon={RotateCw} onClick={() => patch({rotationDeg: t.rotationDeg + 90})} />
              <span className="h-4 w-px bg-bb-border" />
              <ToolButton label="Center horizontally" icon={AlignCenterHorizontal}
                onClick={() => patch({ xMm: (piece.widthCm * MM_PER_CM - t.widthMm) / 2 })} />
              <ToolButton label="Center vertically" icon={AlignCenterVertical}
                onClick={() => patch({ yMm: (piece.heightCm * MM_PER_CM - t.heightMm) / 2 })} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={caption}>Opacity</span>
          <input aria-label="Adjust opacity" type="range" min={0} max={100} value={percentage}
            className="h-8 min-w-0 flex-1 cursor-pointer accent-bb-accent"
            onPointerDown={() => { opacityDrag.current = "start"; }}
            onChange={e => {
              updateLayerTransform(layer.id, {opacity: Number(e.target.value) / 100}, opacityDrag.current !== "dragging");
              if (opacityDrag.current === "start") opacityDrag.current = "dragging";
            }}
            onPointerUp={() => { opacityDrag.current = "idle"; }}
            onPointerCancel={() => { opacityDrag.current = "idle"; }}
            onBlur={() => { opacityDrag.current = "idle"; }}
          />
          <div className="w-24">
            <NumberField label="Opacity" hideLabel unit="%" value={percentage} min={0} max={100} step={1}
              onChange={v => patch({opacity: v / 100})} />
          </div>
        </div>
      </div>
    </section>
  );
}

function PlacementIcon({ preset }: { preset: PlaceAtPreset }) {
  const { pieceId, mark, cx, cy } = preset;
  const sleeve = pieceId === "sleeve-left" || pieceId === "sleeve-right";
  const x = sleeve ? 24 : 13 + 22 * cx;
  const y = sleeve ? 6 + cy * 28 : 5 + 37 * cy;

  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-8 shrink-0" strokeLinejoin="round">
      <g stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity=".06">
        {sleeve ? (
          <path d="M6 21Q14 7 24 7T42 21L41 36H7Z" />
        ) : (
          <path d={pieceId === "back"
            ? "M18 5Q24 8 30 5L38 8L46 20L37 25L35 21V42H13V21L11 25L2 20L10 8Z"
            : "M18 5C18 14 30 14 30 5L38 8L46 20L37 25L35 21V42H13V21L11 25L2 20L10 8Z"} />
        )}
      </g>
      <g transform={`translate(${x} ${y})`} fill="var(--bb-accent)">
        {mark === "panel" && <path d={pieceId === "back"
          ? "M-9-16Q0-12 9-16V16H-9Z"
          : "M-9-16C-7-9 7-9 9-16V16H-9Z"} />}
        {mark === "number" && <path fillRule="evenodd" d="M-8-4L-5-6H-3V6H-6V-2L-8-1ZM0-6H8V6H0ZM3-3V3H5V-3Z" />}
        {mark === "name" && <path d="M-8 0Q0-4 8 0" stroke="var(--bb-accent)" strokeWidth="3.5" fill="none" />}
        {mark === "logo" && <path d="M-4-4H4V0Q4 3 0 5Q-4 3-4 0Z" />}
        {mark === "text" && <path d="M-8-3H8V0H-8ZM-5 2H5V4H-5Z" />}
        {mark === "label" && <rect x="-4" y="-2" width="8" height="4" rx="1" />}
      </g>
    </svg>
  );
}

function PlaceAtPanel({
  layer,
  updateLayer,
  onPresetApplied,
}: PresetProps & {
  layer: PrintLayer;
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
}) {
  return (
    <div className="space-y-2">
      <h4 className="text-[13px] font-semibold text-bb-text">Placement presets</h4>
      <div className="grid grid-cols-2 gap-1.5 [&>button:last-child:nth-child(odd)]:col-span-2">
        {presetsForLayer(layer).map(preset => {
          const center = presetCenter(preset);
          const active = layer.pieceId === preset.pieceId &&
            Math.abs(layer.transform.xMm + layer.transform.widthMm / 2 - center.x) < 0.5 &&
            Math.abs(layer.transform.yMm + layer.transform.heightMm / 2 - center.y) < 0.5;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => {
                updateLayer(layer.id, transformForPlaceAt(layer, preset));
                onPresetApplied(preset.pieceId);
              }}
              className={cn(
                "flex min-h-10 items-center gap-1.5 rounded-lg border px-1.5 py-0.5 text-left text-xs font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-bb-accent",
                active
                  ? "border-bb-accent bg-bb-accent/10 text-bb-text"
                  : "border-bb-border bg-bb-surface text-bb-muted hover:border-bb-accent/40 hover:text-bb-text",
              )}
            >
              <PlacementIcon preset={preset} />
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ShapeFields({
  layer,
  updateLayer,
}: {
  layer: ShapePrintLayer;
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
}) {
  return (
    <div className="space-y-1 border-t border-bb-border pt-3">
      <SidebarRow label="Fill" className="py-2">
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={layer.fill === "transparent" ? "#ffffff" : layer.fill}
            onChange={(e) => updateLayer(layer.id, { fill: e.target.value })}
            className="h-8 w-14 cursor-pointer rounded border border-bb-border bg-bb-surface"
          />
          <button
            type="button"
            onClick={() =>
              updateLayer(layer.id, {
                fill:
                  layer.fill === "transparent" ? "#FFFFFF" : "transparent",
              })
            }
            className="rounded-md border border-bb-border px-2 py-1 text-[11px] text-bb-muted hover:text-bb-text"
          >
            {layer.fill === "transparent" ? "Solid" : "No fill"}
          </button>
        </div>
      </SidebarRow>
      <SidebarRow label="Border" className="py-2">
        <input
          type="color"
          value={layer.stroke}
          onChange={(e) => updateLayer(layer.id, { stroke: e.target.value })}
          className="h-8 w-14 cursor-pointer rounded border border-bb-border bg-bb-surface"
        />
      </SidebarRow>
      <SidebarRow label="Border width" className="py-1.5">
        <input
          type="number"
          value={layer.strokeWidth}
          step={0.5}
          onChange={(e) =>
            updateLayer(layer.id, {
              strokeWidth: Math.max(0, Number(e.target.value)),
            })
          }
          className="w-full max-w-[100px] rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-right text-[13px] text-bb-text outline-none"
        />
      </SidebarRow>
    </div>
  );
}

const fieldClass = "min-w-0 rounded-lg border border-bb-border bg-bb-surface text-[13px] text-bb-text transition-colors hover:border-bb-muted/50 focus-within:border-bb-accent focus-within:ring-2 focus-within:ring-bb-accent/15";
const caption = "flex items-center gap-1.5 text-[11px] font-medium text-bb-muted";

function ToolButton({ label, icon: Icon, onClick, pressed, danger }: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  pressed?: boolean;
  danger?: boolean;
}) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-bb-accent",
        pressed ? "bg-bb-accent/10 text-bb-text ring-1 ring-inset ring-bb-accent/50"
          : "text-bb-muted hover:bg-bb-surface-raised hover:text-bb-text",
        danger && "hover:bg-bb-accent/10 hover:text-bb-accent",
      )}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}

function NumberField({ label, value, onChange, unit, step = 0.1, min = -Infinity, max = Infinity, icon: Icon, hideLabel }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  icon?: LucideIcon;
  hideLabel?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const inputId = useId();
  const shown = Number(value.toFixed(2));
  const apply = (n: number) => {
    setDraft(null);
    if (!Number.isFinite(n)) return;
    const next = Math.min(max, Math.max(min, Number(n.toFixed(2))));
    if (next !== shown) onChange(next);
  };
  return (
    <div className="min-w-0 space-y-1">
      {!hideLabel && <label htmlFor={inputId} className={caption}>
        {Icon && <Icon size={13} aria-hidden="true" />}
        {label}
      </label>}
      <div className={cn(fieldClass, "flex h-9 items-center gap-1.5 pl-2.5 tabular-nums")}>
        <input
          type="text"
          id={inputId}
          inputMode="decimal"
          aria-label={label}
          value={draft ?? shown}
          onFocus={e => e.currentTarget.select()}
          onChange={e => setDraft(e.target.value)}
          onBlur={e => {
            if (draft == null) return;
            const raw = e.currentTarget.value.trim();
            if (raw) apply(Number(raw.replace(",", ".")));
            else setDraft(null);
          }}
          onKeyDown={e => {
            if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
            if (e.key === "Escape") {
              e.stopPropagation();
              e.currentTarget.select();
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const parsed = Number(e.currentTarget.value.replace(",", "."));
              const base = Number.isFinite(parsed) ? parsed : shown;
              apply(base + (e.key === "ArrowUp" ? step : -step) * (e.shiftKey ? 10 : 1));
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent outline-none"
        />
        {unit && <span className="text-[11px] text-bb-muted">{unit}</span>}
        <div className="grid h-full w-6 shrink-0 overflow-hidden rounded-r-lg border-l border-bb-border">
          {[1, -1].map(dir => {
            const Arrow = dir === 1 ? ChevronUp : ChevronDown;
            return (
              <button key={dir} type="button" aria-label={`${dir === 1 ? "Increase" : "Decrease"} ${label}`}
                disabled={dir === 1 ? value >= max : value <= min}
                onClick={() => apply(shown + dir * step)}
                className="grid place-items-center text-bb-muted hover:bg-bb-surface-raised hover:text-bb-text disabled:opacity-30">
                <Arrow size={13} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TextStylePanel({ layer, updateLayer }: {
  layer: TextPrintLayer;
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
}) {
  const fit = (patch: Partial<TextPrintLayer>) => {
    const box = fitTextTransformToContent({ ...layer, ...patch });
    updateLayer(layer.id, { ...patch, transform: { ...layer.transform, ...box } });
  };
  const bold = layer.fontWeight >= 700;

  return (
    <div className="space-y-3 border-t border-bb-border pt-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-bb-text">Text</h3>
        <ColorWheelTrigger title="Text colour" value={layer.fill} onApply={fill => updateLayer(layer.id, { fill })}
          className="gap-1.5 text-xs font-medium text-bb-text [&>span:first-child]:size-6">
          <span className="font-mono text-[11px] uppercase">{layer.fill}</span>
        </ColorWheelTrigger>
      </div>
      <textarea aria-label="Text content" value={layer.text} placeholder="Enter text" rows={2}
        onChange={e => fit({ text: e.target.value })}
        className={cn(fieldClass, "block min-h-16 w-full resize-y px-3 py-2 leading-relaxed outline-none")} />
      <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-2">
        <label className="min-w-0 space-y-1">
          <span className={caption}><Type size={13} />Font family</span>
          <select value={layer.fontFamily} onChange={e => fit({ fontFamily: e.target.value })}
            style={{ fontFamily: layer.fontFamily }} className={cn(fieldClass, "h-9 w-full cursor-pointer truncate px-2 outline-none")}>
            {FONT_FAMILIES.map(f => <option key={f.value} value={f.value} style={{fontFamily: f.value}}>{f.label}</option>)}
          </select>
        </label>
        <NumberField label="Font size" value={layer.fontSize} min={1} step={1} onChange={fontSize => fit({fontSize})} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 space-y-1">
          <span className={caption}>Weight</span>
          <select value={layer.fontWeight} onChange={e => fit({fontWeight: Number(e.target.value)})}
            className={cn(fieldClass, "h-9 w-full cursor-pointer px-2 outline-none")}>
            {FONT_WEIGHTS.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
          </select>
        </label>
        <div className="space-y-1">
          <span className={caption}>Style</span>
          <div className={cn(fieldClass,"flex h-9 items-center justify-evenly")}>
            <ToolButton icon={Bold} label="Bold" pressed={bold} onClick={() => fit({fontWeight: bold ? 400 : 700})} />
            <ToolButton icon={Italic} label="Italic" pressed={!!layer.italic} onClick={() => fit({italic: !layer.italic})} />
            <ToolButton icon={CaseSensitive} label="Uppercase" pressed={!!layer.uppercase} onClick={() => fit({uppercase: !layer.uppercase})} />
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className={cn(caption,"flex-1")}>Alignment</span>
        <div className={cn(fieldClass,"flex h-9 w-[calc(50%_-_4px)] items-center justify-evenly")}>
          {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([align, Icon]) => (
            <ToolButton key={align} label={`Align ${align}`} icon={Icon}
              pressed={layer.align === align} onClick={() => updateLayer(layer.id, { align })} />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberField icon={ArrowUpDown} label="Line height" value={layer.lineHeight ?? 1.2}
          min={1.2} max={2.4} step={0.05} unit="×" onChange={lineHeight => fit({lineHeight})} />
        <NumberField icon={ArrowLeftRight} label="Letter spacing" value={layer.letterSpacing ?? 0}
          min={-2} max={20} unit="mm" onChange={letterSpacing => fit({letterSpacing})} />
      </div>
    </div>
  );
}
