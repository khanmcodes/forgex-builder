"use client";

import { useCallback, useMemo } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CaseSensitive,
  Italic,
  Pipette,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { SidebarRow } from "./ui/SidebarControls";
import { useEditorDesign } from "../EditorDesignContext";
import type {
  ImagePrintLayer,
  PrintLayer,
  ShapePrintLayer,
  TextPrintLayer,
} from "@/lib/designDocument";
import {
  MM_PER_CM,
  PATTERN_PIECES,
} from "@/components/editor/sewing-pattern/patternData";
import { PLACE_AT_PRESETS, transformForPlaceAt } from "@/lib/placeAtPresets";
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

export function TransformSection() {
  const {
    selectedLayer,
    updateLayerTransform,
    updateLayer,
    duplicateLayer,
    removeLayer,
    setActivePieceId,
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
      setActivePieceId={setActivePieceId}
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
  setActivePieceId,
}: {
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
  setActivePieceId: ReturnType<typeof useEditorDesign>["setActivePieceId"];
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
      className="space-y-3 border-t border-bb-border pt-3"
    >
      <h3 className="text-[14px] font-semibold text-bb-text">Transform</h3>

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
      <p className="text-[11px] text-bb-muted">Or drag the rotate knob.</p>

      <PlaceAtPanel
        layer={layer}
        updateLayer={updateLayer}
        setActivePieceId={setActivePieceId}
      />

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
      {layer.type === "image" && (
        <div className="grid grid-cols-2 gap-1.5 border-t border-bb-border pt-3">
          <ActionBtn onClick={() => duplicateLayer(layer.id)}>Copy</ActionBtn>
          <ActionBtn danger onClick={() => removeLayer(layer.id)}>
            Delete
          </ActionBtn>
        </div>
      )}
    </section>
  );
}

const PLACE_AT_GROUPS: { title: string; ids: string[] }[] = [
  { title: "Front", ids: ["chest", "left-chest", "front-bottom"] },
  { title: "Back", ids: ["back", "back-neck"] },
  { title: "Sleeves", ids: ["sleeve-left", "sleeve-right"] },
  { title: "Neck", ids: ["label"] },
];

function PlaceAtPanel({
  layer,
  updateLayer,
  setActivePieceId,
}: {
  layer: PrintLayer;
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
  setActivePieceId: ReturnType<typeof useEditorDesign>["setActivePieceId"];
}) {
  const placeAt = useCallback(
    (presetId: string) => {
      const preset = PLACE_AT_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      const next = transformForPlaceAt(layer.transform, preset);
      updateLayer(layer.id, {
        pieceId: next.pieceId,
        transform: next.transform,
      });
      setActivePieceId(next.pieceId);
    },
    [layer.id, layer.transform, setActivePieceId, updateLayer],
  );

  const highlightedId = useMemo(() => {
    const onPiece = PLACE_AT_PRESETS.filter((p) => p.pieceId === layer.pieceId);
    if (!onPiece.length) return null;
    const piece = PATTERN_PIECES.find((p) => p.id === layer.pieceId);
    const ph = (piece?.heightCm ?? 73) * MM_PER_CM;
    const pw = (piece?.widthCm ?? 53) * MM_PER_CM;
    const cx =
      (layer.transform.xMm + layer.transform.widthMm / 2) / Math.max(1, pw);
    const cy =
      (layer.transform.yMm + layer.transform.heightMm / 2) / Math.max(1, ph);
    let best = onPiece[0];
    let bestD = Infinity;
    for (const p of onPiece) {
      const d = Math.hypot(p.cx - cx, p.cy - cy);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best.id;
  }, [layer.pieceId, layer.transform]);

  return (
    <div className="space-y-2.5 border-t border-bb-border pt-3">
      <div>
        <h4 className="text-[13px] font-semibold text-bb-text">Place on</h4>
        <p className="mt-0.5 text-[11px] text-bb-muted">
          Jump this artwork to a garment area
        </p>
      </div>
      <div className="space-y-2.5">
        {PLACE_AT_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="mb-1 text-[10px] font-medium uppercase tracking-wide text-bb-muted">
              {group.title}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {group.ids.map((id) => {
                const preset = PLACE_AT_PRESETS.find((p) => p.id === id);
                if (!preset) return null;
                const active = highlightedId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => placeAt(preset.id)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-bb-accent bg-bb-accent/15 text-bb-text"
                        : "border-bb-border bg-bb-surface text-bb-muted hover:border-bb-accent/40 hover:text-bb-text",
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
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
    <div className="space-y-3 border-t border-bb-border pt-3">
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
        <label className="relative flex h-[38px] w-[38px] cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-bb-border bg-bb-surface">
          <input
            type="color"
            value={layer.fill}
            onChange={(e) => patch({ fill: e.target.value })}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <span
            className="h-5 w-5 rounded border border-bb-border"
            style={{ backgroundColor: layer.fill }}
          />
          <Pipette className="pointer-events-none absolute bottom-0.5 right-0.5 h-2.5 w-2.5 text-bb-muted" />
        </label>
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
