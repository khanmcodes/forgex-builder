"use client";

import { useCallback, useMemo } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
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
import {
  MM_PER_CM,
  PATTERN_PIECES,
} from "../sewing-pattern/patternData";
import type {
  ImagePrintLayer,
  PatternPieceId,
  PrintLayer,
  PrintTransform,
  ShapePrintLayer,
  TextPrintLayer,
} from "@/lib/designDocument";
import { PLACE_AT_PRESETS, transformForPlaceAt } from "@/lib/placeAtPresets";

const FONT_FAMILIES = [
  { value: "Inter, system-ui, sans-serif", label: "Inter" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Arial, Helvetica, sans-serif", label: "Arial" },
  { value: '"Courier New", monospace', label: "Courier" },
  { value: "Impact, sans-serif", label: "Impact" },
];

const FONT_WEIGHTS = [
  { value: 400, label: "400 · Regular" },
  { value: 500, label: "500 · Medium" },
  { value: 600, label: "600 · Semi Bold" },
  { value: 700, label: "700 · Bold" },
  { value: 800, label: "800 · Extra Bold" },
  { value: 900, label: "900 · Black" },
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

function pieceSizeMm(pieceId: PatternPieceId) {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  return {
    pw: (piece?.widthCm ?? 53) * MM_PER_CM,
    ph: (piece?.heightCm ?? 73) * MM_PER_CM,
  };
}

type PieceAlign =
  | "left"
  | "hcenter"
  | "right"
  | "top"
  | "vcenter"
  | "bottom";

function alignOnPiece(
  transform: PrintTransform,
  pieceId: PatternPieceId,
  align: PieceAlign,
): Partial<PrintTransform> {
  const { pw, ph } = pieceSizeMm(pieceId);
  const { widthMm, heightMm } = transform;
  switch (align) {
    case "left":
      return { xMm: 0 };
    case "hcenter":
      return { xMm: Math.max(0, (pw - widthMm) / 2) };
    case "right":
      return { xMm: Math.max(0, pw - widthMm) };
    case "top":
      return { yMm: 0 };
    case "vcenter":
      return { yMm: Math.max(0, (ph - heightMm) / 2) };
    case "bottom":
      return { yMm: Math.max(0, ph - heightMm) };
  }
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

  const setWidth = useCallback(
    (widthMm: number) => {
      if (!selectedLayer) return;
      const w = Math.max(5, widthMm);
      if (isImage && aspect) {
        updateLayerTransform(selectedLayer.id, {
          widthMm: w,
          heightMm: w / aspect,
        });
      } else {
        updateLayerTransform(selectedLayer.id, { widthMm: w });
      }
    },
    [aspect, isImage, selectedLayer, updateLayerTransform],
  );

  const setHeight = useCallback(
    (heightMm: number) => {
      if (!selectedLayer) return;
      const h = Math.max(5, heightMm);
      if (isImage && aspect) {
        updateLayerTransform(selectedLayer.id, {
          heightMm: h,
          widthMm: h * aspect,
        });
      } else {
        updateLayerTransform(selectedLayer.id, { heightMm: h });
      }
    },
    [aspect, isImage, selectedLayer, updateLayerTransform],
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

  const align = (a: PieceAlign) => {
    updateLayerTransform(layer.id, alignOnPiece(t, layer.pieceId, a));
  };

  return (
    <section className="space-y-3 border-t border-bb-border pt-3">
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

      <div className="flex items-center justify-between gap-1 rounded-lg border border-bb-border bg-bb-surface p-1">
        {(
          [
            ["left", AlignLeft, "Align left"],
            ["hcenter", AlignCenter, "Align horizontal centre"],
            ["right", AlignRight, "Align right"],
            ["top", AlignVerticalJustifyStart, "Align top"],
            ["vcenter", AlignVerticalJustifyCenter, "Align vertical centre"],
            ["bottom", AlignVerticalJustifyEnd, "Align bottom"],
          ] as const
        ).map(([id, Icon, label]) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            title={label}
            onClick={() => align(id)}
            className="flex h-8 flex-1 items-center justify-center rounded-md text-bb-muted hover:bg-bb-surface-raised hover:text-bb-text"
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </button>
        ))}
      </div>

      {layer.type === "text" && (
        <TextStylePanel
          layer={layer}
          updateLayer={updateLayer}
          duplicateLayer={duplicateLayer}
          removeLayer={removeLayer}
          setActivePieceId={setActivePieceId}
        />
      )}
      {layer.type === "shape" && (
        <ShapeFields layer={layer} updateLayer={updateLayer} />
      )}
    </section>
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
  setActivePieceId,
}: {
  layer: TextPrintLayer;
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
  duplicateLayer: ReturnType<typeof useEditorDesign>["duplicateLayer"];
  removeLayer: ReturnType<typeof useEditorDesign>["removeLayer"];
  setActivePieceId: ReturnType<typeof useEditorDesign>["setActivePieceId"];
}) {
  const patch = useCallback(
    (p: Partial<TextPrintLayer>) => updateLayer(layer.id, p),
    [layer.id, updateLayer],
  );

  const lineHeight = layer.lineHeight ?? 1.2;
  const letterSpacing = layer.letterSpacing ?? 0;
  const isBold = layer.fontWeight >= 700;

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

  return (
    <div className="space-y-3 border-t border-bb-border pt-3">
      <h4 className="text-[13px] font-semibold text-bb-text">Text</h4>

      <textarea
        value={layer.text}
        onChange={(e) => patch({ text: e.target.value })}
        rows={3}
        className="w-full resize-y rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-[13px] text-bb-text outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
      />

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <select
          value={layer.fontFamily}
          onChange={(e) => patch({ fontFamily: e.target.value })}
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
          onChange={(e) => patch({ fontWeight: Number(e.target.value) })}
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
            min={8}
            value={layer.fontSize}
            onChange={(e) =>
              patch({ fontSize: Math.max(8, Number(e.target.value)) })
            }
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
            onClick={() => patch({ fontWeight: isBold ? 400 : 700 })}
          >
            <Bold className="h-3.5 w-3.5" />
          </IconToggle>
          <IconToggle
            active={!!layer.italic}
            label="Italic"
            onClick={() => patch({ italic: !layer.italic })}
          >
            <Italic className="h-3.5 w-3.5" />
          </IconToggle>
          <IconToggle
            active={!!layer.uppercase}
            label="Uppercase"
            onClick={() => patch({ uppercase: !layer.uppercase })}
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

      <SliderRow
        label="Line height"
        value={lineHeight}
        min={0.8}
        max={2.4}
        step={0.01}
        display={lineHeight.toFixed(2)}
        onChange={(v) => patch({ lineHeight: v })}
      />
      <SliderRow
        label="Letter spacing"
        value={letterSpacing}
        min={-2}
        max={20}
        step={0.1}
        display={letterSpacing.toFixed(2)}
        onChange={(v) => patch({ letterSpacing: v })}
      />

      <div className="grid grid-cols-3 gap-1.5">
        <ActionBtn onClick={() => patch({ mirrored: !layer.mirrored })}>
          Mirror
        </ActionBtn>
        <ActionBtn onClick={() => duplicateLayer(layer.id)}>Copy</ActionBtn>
        <ActionBtn danger onClick={() => removeLayer(layer.id)}>
          Delete
        </ActionBtn>
      </div>

      <button
        type="button"
        disabled
        className="w-full cursor-not-allowed rounded-lg border border-dashed border-bb-border px-2.5 py-2 text-left text-[12px] text-bb-muted-dim"
        title="Coming soon"
      >
        Wrap over seams
      </button>

      <div>
        <div className="mb-1.5 text-[11px] text-bb-muted">Place at</div>
        <div className="grid grid-cols-3 gap-1.5">
          {PLACE_AT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => placeAt(p.id)}
              className={cn(
                "rounded-md border border-bb-border bg-bb-surface px-1.5 py-1.5 text-[11px] text-bb-muted hover:border-bb-accent/50 hover:text-bb-text",
                layer.pieceId === p.pieceId &&
                  "border-bb-accent/50 text-bb-text",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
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

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[84px] shrink-0 text-[11px] text-bb-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 flex-1 cursor-pointer accent-bb-accent"
      />
      <span className="w-10 text-right text-[11px] tabular-nums text-bb-muted">
        {display}
      </span>
    </div>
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
