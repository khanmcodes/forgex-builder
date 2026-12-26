"use client";

import { useCallback, useMemo } from "react";
import {
  AlignCenter,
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
  ImagePrintLayer,
  PrintLayer,
  ShapePrintLayer,
  TextPrintLayer,
} from "@/lib/designDocument";
import { presetCenter, presetsForLayer, transformForPlaceAt, type PlaceAtPreset } from "@/lib/placeAtPresets";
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

function mmToDisplay(mm: number, unit: "mm" | "cm" | "in") {
  if (unit === "cm") return Math.round((mm / 10) * 10) / 10;
  if (unit === "in") return Math.round((mm / 25.4) * 100) / 100;
  return Math.round(mm * 10) / 10;
}

function displayToMm(v: number, unit: "mm" | "cm" | "in") {
  if (unit === "cm") return v * 10;
  if (unit === "in") return v * 25.4;
  return v;
}

type PresetProps = {
  onPresetApplied: (pieceId: PlaceAtPreset["pieceId"]) => void;
};

export function TransformSection({ onPresetApplied }: PresetProps) {
  const {
    selectedLayer,
    updateLayerTransform,
    updateLayer,
    duplicateLayer,
    removeLayer,
  } = useEditorDesign();

  // Sidebar is outside PatternViewportProvider — use cm like BlankBuilder.
  const unit = "cm" as const;

  const isImage = selectedLayer?.type === "image";

  const aspect = useMemo(() => {
    if (!selectedLayer || selectedLayer.type !== "image") return null;
    const img = selectedLayer as ImagePrintLayer;
    if (img.naturalSize.w <= 0) return null;
    return img.naturalSize.w / img.naturalSize.h;
  }, [selectedLayer]);

  /** Text boxes scale uniformly around their centre, taking the font with them. */
  const scaleTextLayer = useCallback(
    (layer: TextPrintLayer, scale: number) => {
      if (!Number.isFinite(scale) || scale <= 0) return;
      const fontSize = Math.max(1, Math.round(layer.fontSize * scale * 10) / 10);
      const box = fitTextTransformToContent({ ...layer, fontSize });
      updateLayer(layer.id, {
        fontSize,
        transform: { ...layer.transform, ...box },
      });
    },
    [updateLayer],
  );

  const setWidth = useCallback(
    (widthMm: number) => {
      if (!selectedLayer) return;
      const w = Math.max(5, widthMm);
      if (selectedLayer.type === "text") {
        scaleTextLayer(selectedLayer, w / selectedLayer.transform.widthMm);
        return;
      }
      if (isImage && aspect) {
        updateLayerTransform(selectedLayer.id, {
          widthMm: w,
          heightMm: w / aspect,
        });
      } else {
        updateLayerTransform(selectedLayer.id, { widthMm: w });
      }
    },
    [aspect, isImage, scaleTextLayer, selectedLayer, updateLayerTransform],
  );

  const setHeight = useCallback(
    (heightMm: number) => {
      if (!selectedLayer) return;
      const h = Math.max(5, heightMm);
      if (selectedLayer.type === "text") {
        scaleTextLayer(selectedLayer, h / selectedLayer.transform.heightMm);
        return;
      }
      if (isImage && aspect) {
        updateLayerTransform(selectedLayer.id, {
          heightMm: h,
          widthMm: h * aspect,
        });
      } else {
        updateLayerTransform(selectedLayer.id, { heightMm: h });
      }
    },
    [aspect, isImage, scaleTextLayer, selectedLayer, updateLayerTransform],
  );

  if (!selectedLayer) return null;

  return (
    <TransformSectionBody
      layer={selectedLayer}
      unit={unit}
      setWidth={setWidth}
      setHeight={setHeight}
      updateLayerTransform={updateLayerTransform}
      updateLayer={updateLayer}
      duplicateLayer={duplicateLayer}
      removeLayer={removeLayer}
      onPresetApplied={onPresetApplied}
    />
  );
}

function TransformSectionBody({
  layer,
  unit,
  setWidth,
  setHeight,
  updateLayerTransform,
  updateLayer,
  duplicateLayer,
  removeLayer,
  onPresetApplied,
}: PresetProps & {
  layer: PrintLayer;
  unit: "mm" | "cm" | "in";
  setWidth: (widthMm: number) => void;
  setHeight: (heightMm: number) => void;
  updateLayerTransform: ReturnType<
    typeof useEditorDesign
  >["updateLayerTransform"];
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
  duplicateLayer: ReturnType<typeof useEditorDesign>["duplicateLayer"];
  removeLayer: ReturnType<typeof useEditorDesign>["removeLayer"];
}) {
  const t = layer.transform;
  const unitLabel = unit;

  const rotateBy = (delta: number) => {
    updateLayerTransform(layer.id, {
      rotationDeg: Math.round((t.rotationDeg + delta) * 10) / 10,
    });
  };

  return (
    <section
      data-keep-layer-selection
      className="space-y-3"
    >
      {layer.type === "text" && (
        <TextStylePanel
          layer={layer}
          updateLayer={updateLayer}
          duplicateLayer={duplicateLayer}
          removeLayer={removeLayer}
        />
      )}
      {layer.type === "shape" && (
        <ShapeFields layer={layer} updateLayer={updateLayer} />
      )}
      {layer.type === "image" && <h3 className="truncate text-sm font-semibold">Image · {layer.name}</h3>}


      <h3 className="text-[14px] font-semibold text-bb-text border-t border-bb-border pt-3">Transform</h3>

      <div className="grid grid-cols-2 gap-2">
        <UnitField
          label="Width"
          unit={unitLabel}
          value={mmToDisplay(t.widthMm, unit)}
          onChange={(v) => setWidth(displayToMm(v, unit))}
        />
        <UnitField
          label="Height"
          unit={unitLabel}
          value={mmToDisplay(t.heightMm, unit)}
          onChange={(v) => setHeight(displayToMm(v, unit))}
        />
        <UnitField
          label="Rotation"
          unit="°"
          value={Math.round(t.rotationDeg * 10) / 10}
          onChange={(v) =>
            updateLayerTransform(layer.id, { rotationDeg: v })
          }
          step={1}
        />
        <UnitField
          label="Opacity"
          unit="%"
          value={Math.round(t.opacity * 100)}
          onChange={(v) =>
            updateLayerTransform(layer.id, {
              opacity: Math.min(100, Math.max(0, v)) / 100,
            })
          }
          step={1}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => rotateBy(-90)}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-bb-border bg-bb-surface px-2 py-2 text-[12px] font-medium text-bb-text hover:bg-bb-surface-raised"
        >
          <RotateCcw className="h-3.5 w-3.5 text-bb-muted" />
          90°
        </button>
        <button
          type="button"
          onClick={() => rotateBy(90)}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-bb-border bg-bb-surface px-2 py-2 text-[12px] font-medium text-bb-text hover:bg-bb-surface-raised"
        >
          <RotateCw className="h-3.5 w-3.5 text-bb-muted" />
          90°
        </button>
      </div>
      {layer.type === "image" && (
        <div className="grid grid-cols-2 gap-1.5 border-t border-bb-border pt-3">
          <ActionBtn onClick={() => duplicateLayer(layer.id)}>Copy</ActionBtn>
          <ActionBtn danger onClick={() => removeLayer(layer.id)}>
            Delete
          </ActionBtn>
        </div>
      )}

      <PlaceAtPanel
        layer={layer}
        updateLayer={updateLayer}
        onPresetApplied={onPresetApplied}
      />
    </section>
  );
}

function PlacementIcon({ preset }: { preset: PlaceAtPreset }) {
  const { pieceId, mark, cx, cy } = preset;
  const sleeve = pieceId === "sleeve-left" || pieceId === "sleeve-right";
  const x = sleeve ? 24 : 13 + 22 * cx;
  const y = sleeve ? 6 + cy * 28 : 5 + 37 * cy;

  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-9 shrink-0" strokeLinejoin="round">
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
    <div className="space-y-2 border-t border-bb-border pt-3">
      <h4 className="text-[13px] font-semibold text-bb-text">Placement presets</h4>
      <div className="grid grid-cols-2 gap-1.5">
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
                "flex min-h-12 items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left text-[11px] font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-bb-accent",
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

function UnitField({
  label,
  unit,
  value,
  onChange,
  step = 0.1,
}: {
  label: string;
  unit: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-bb-muted">{label}</span>
      <div className="relative">
        <input
          type="number"
          value={value}
          step={step}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full rounded-lg border border-bb-border bg-bb-surface py-2 pl-2.5 pr-8 text-[13px] text-bb-text outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
        />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-bb-muted">
          {unit}
        </span>
      </div>
    </label>
  );
}

function TextStylePanel({
  layer,
  updateLayer,
  duplicateLayer,
  removeLayer,
}: {
  layer: TextPrintLayer;
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
  duplicateLayer: ReturnType<typeof useEditorDesign>["duplicateLayer"];
  removeLayer: ReturnType<typeof useEditorDesign>["removeLayer"];
}) {
  const patch = useCallback(
    (p: Partial<TextPrintLayer>) => updateLayer(layer.id, p),
    [layer.id, updateLayer],
  );

  /** For edits that change the text's size: grow/shrink the box to fit, keeping its centre. */
  const patchAndFit = useCallback(
    (p: Partial<TextPrintLayer>) => {
      const box = fitTextTransformToContent({ ...layer, ...p });
      updateLayer(layer.id, { ...p, transform: { ...layer.transform, ...box } });
    },
    [layer, updateLayer],
  );

  const lineHeight = layer.lineHeight ?? 1.2;
  const letterSpacing = layer.letterSpacing ?? 0;
  const isBold = layer.fontWeight >= 700;

  return (
    <div className="space-y-3">
      <h4 className="text-[13px] font-semibold text-bb-text">Text</h4>

      <textarea
        value={layer.text}
        onChange={(e) => patchAndFit({ text: e.target.value })}
        rows={3}
        className="w-full resize-y rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-[13px] text-bb-text outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
      />

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <select
          value={layer.fontFamily}
          onChange={(e) => patchAndFit({ fontFamily: e.target.value })}
          className="w-full cursor-pointer rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-[12px] text-bb-text outline-none"
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <ColorWheelTrigger title="Text colour" value={layer.fill} onApply={fill => patch({fill})} className="size-9" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={layer.fontWeight}
          onChange={(e) => patchAndFit({ fontWeight: Number(e.target.value) })}
          className="w-full cursor-pointer rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-[12px] text-bb-text outline-none"
        >
          {FONT_WEIGHTS.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </select>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-bb-muted">Size</span>
          <input
            type="number"
            min={1}
            step={0.1}
            value={layer.fontSize}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v > 0) patchAndFit({ fontSize: v });
            }}
            className="w-full rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-[13px] text-bb-text outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
          />
        </label>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[11px] text-bb-muted">Style</span>
          <IconToggle
            active={isBold}
            label="Bold"
            onClick={() => patchAndFit({ fontWeight: isBold ? 400 : 700 })}
          >
            <Bold className="h-3.5 w-3.5" />
          </IconToggle>
          <IconToggle
            active={!!layer.italic}
            label="Italic"
            onClick={() => patchAndFit({ italic: !layer.italic })}
          >
            <Italic className="h-3.5 w-3.5" />
          </IconToggle>
          <IconToggle
            active={!!layer.uppercase}
            label="Uppercase"
            onClick={() => patchAndFit({ uppercase: !layer.uppercase })}
          >
            <CaseSensitive className="h-3.5 w-3.5" />
          </IconToggle>
        </div>
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[11px] text-bb-muted">Align</span>
          {(
            [
              ["left", AlignLeft],
              ["center", AlignCenter],
              ["right", AlignRight],
            ] as const
          ).map(([align, Icon]) => (
            <IconToggle
              key={align}
              active={layer.align === align}
              label={`Align ${align}`}
              onClick={() => patch({ align })}
            >
              <Icon className="h-3.5 w-3.5" />
            </IconToggle>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <CounterField
          label="Line height"
          value={lineHeight}
          min={1.2}
          max={2.4}
          step={0.05}
          decimals={2}
          onChange={(v) => patchAndFit({ lineHeight: v })}
        />
        <CounterField
          label="Letter spacing"
          value={letterSpacing}
          min={-2}
          max={20}
          step={0.1}
          decimals={1}
          unit="mm"
          onChange={(v) => patchAndFit({ letterSpacing: v })}
        />
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <ActionBtn onClick={() => patch({ mirrored: !layer.mirrored })}>
          Mirror
        </ActionBtn>
        <ActionBtn onClick={() => duplicateLayer(layer.id)}>Copy</ActionBtn>
        <ActionBtn danger onClick={() => removeLayer(layer.id)}>
          Delete
        </ActionBtn>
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

function IconToggle({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md border",
        active
          ? "border-bb-accent/50 bg-bb-accent/15 text-bb-text"
          : "border-bb-border bg-bb-surface text-bb-muted hover:text-bb-text",
      )}
    >
      {children}
    </button>
  );
}

function CounterField({
  label,
  value,
  min,
  max,
  step,
  decimals,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  const clamp = (n: number) =>
    Math.min(max, Math.max(min, Math.round(n * 10 ** decimals) / 10 ** decimals));

  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-bb-muted">{label}</span>
      <div className="flex h-[38px] overflow-hidden rounded-lg border border-bb-border bg-bb-surface">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(value - step))}
          className="flex w-8 shrink-0 items-center justify-center text-bb-muted hover:bg-bb-surface-raised hover:text-bb-text"
        >
          −
        </button>
        <div className="relative min-w-0 flex-1 border-x border-bb-border">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number(value.toFixed(decimals))}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) onChange(clamp(n));
            }}
            className={cn(
              "h-full w-full bg-transparent text-center text-[13px] tabular-nums text-bb-text outline-none",
              unit && "pr-7",
            )}
          />
          {unit ? (
            <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-bb-muted">
              {unit}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(value + step))}
          className="flex w-8 shrink-0 items-center justify-center text-bb-muted hover:bg-bb-surface-raised hover:text-bb-text"
        >
          +
        </button>
      </div>
    </label>
  );
}

function ActionBtn({
  children,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg border border-bb-border bg-bb-surface px-2 py-2 text-[12px] font-medium hover:bg-bb-surface-raised",
        danger ? "text-[#e85d5d]" : "text-bb-text",
      )}
    >
      {children}
    </button>
  );
}
