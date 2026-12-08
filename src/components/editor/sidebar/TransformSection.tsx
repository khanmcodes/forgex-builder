"use client";

import { useCallback, useMemo } from "react";
import { SidebarRow, SidebarSlider } from "./ui/SidebarControls";
import { useEditorDesign } from "../EditorDesignContext";
import type {
  ImagePrintLayer,
  PrintLayer,
  ShapePrintLayer,
  TextPrintLayer,
} from "@/lib/designDocument";
import { fitTextTransformToContent } from "@/lib/textLayerMeasure";

export function TransformSection() {
  const { selectedLayer, updateLayerTransform, updateLayer } = useEditorDesign();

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
      setWidth={setWidth}
      setHeight={setHeight}
      updateLayerTransform={updateLayerTransform}
      updateLayer={updateLayer}
    />
  );
}

function TransformSectionBody({
  layer,
  setWidth,
  setHeight,
  updateLayerTransform,
  updateLayer,
}: {
  layer: PrintLayer;
  setWidth: (widthMm: number) => void;
  setHeight: (heightMm: number) => void;
  updateLayerTransform: ReturnType<
    typeof useEditorDesign
  >["updateLayerTransform"];
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
}) {
  const t = layer.transform;

  return (
    <section>
      <h3 className="mb-2.5 text-[14px] font-semibold text-bb-text">
        Transform
      </h3>
      <NumRow label="Width (mm)" value={t.widthMm} onChange={setWidth} />
      <NumRow label="Height (mm)" value={t.heightMm} onChange={setHeight} />
      <NumRow
        label="Rotation (°)"
        value={t.rotationDeg}
        onChange={(v) => updateLayerTransform(layer.id, { rotationDeg: v })}
        step={1}
      />
      <SidebarSlider
        label="Opacity"
        value={Math.round(t.opacity * 100)}
        min={0}
        max={100}
        step={1}
        onChange={(v) => updateLayerTransform(layer.id, { opacity: v / 100 })}
        format={(v) => `${Math.round(v)}%`}
      />
      {layer.type === "text" && (
        <TextFields layer={layer} updateLayer={updateLayer} />
      )}
      {layer.type === "shape" && (
        <ShapeFields layer={layer} updateLayer={updateLayer} />
      )}
    </section>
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
    <>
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
      <NumRow
        label="Border width"
        value={layer.strokeWidth}
        onChange={(v) =>
          updateLayer(layer.id, { strokeWidth: Math.max(0, v) })
        }
        step={0.5}
      />
    </>
  );
}

function TextFields({
  layer,
  updateLayer,
}: {
  layer: TextPrintLayer;
  updateLayer: ReturnType<typeof useEditorDesign>["updateLayer"];
}) {
  const refit = useCallback(
    (patch: Partial<TextPrintLayer>) => {
      const next = { ...layer, ...patch } as TextPrintLayer;
      const box = fitTextTransformToContent(next);
      updateLayer(layer.id, {
        ...patch,
        transform: {
          ...layer.transform,
          ...box,
        },
      });
    },
    [layer, updateLayer],
  );

  return (
    <>
      <SidebarRow label="Content" className="items-start py-1.5">
        <textarea
          value={layer.text}
          onChange={(e) => refit({ text: e.target.value })}
          rows={3}
          className="w-full max-w-[172px] resize-y rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-[13px] text-bb-text outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
        />
      </SidebarRow>
      <NumRow
        label="Font size"
        value={layer.fontSize}
        onChange={(v) => refit({ fontSize: Math.max(8, v) })}
        step={1}
      />
      <SidebarRow label="Colour" className="py-2">
        <input
          type="color"
          value={layer.fill}
          onChange={(e) => updateLayer(layer.id, { fill: e.target.value })}
          className="h-8 w-14 cursor-pointer rounded border border-bb-border bg-bb-surface"
        />
      </SidebarRow>
      <p className="pb-1 text-[11px] text-bb-muted">
        Box auto-fits the text. Drag corners on the pattern to override.
      </p>
    </>
  );
}

function NumRow({
  label,
  value,
  onChange,
  step = 0.5,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <SidebarRow label={label} className="py-1.5">
      <input
        type="number"
        value={Math.round(value * 10) / 10}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full max-w-[172px] rounded-lg border border-bb-border bg-bb-surface px-2.5 py-2 text-right text-[13px] text-bb-text outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
      />
    </SidebarRow>
  );
}