"use client";

import { Eye, EyeOff, GripVertical, Copy, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { useEditorDesign } from "../EditorDesignContext";
import { type PrintLayer } from "@/lib/designDocument";

import type { PieceColors } from "@/lib/pieceColors";
import { gradientForPiece, sortGradientStops, gradientStopRgba, type FabricGradient } from "@/lib/fabricGradient";
import { standalonePrintLayerSvg } from "@/lib/export/printLayerMarkup";
import { PATTERN_PIECES } from "../sewing-pattern/patternData";

type PreviewProps = { onLayerSelect: (layer: PrintLayer) => void; pieceColors: PieceColors; colorMode: "solid" | "gradient"; fabricGradient: FabricGradient };

export function LayersSection(preview: PreviewProps) {
  const {
    layers,
    selectedLayerId,
    selectLayer,
    reorderLayer,
    toggleLayerVisible,
    duplicateLayer,
    removeLayer,
    layerTitle,
  } = useEditorDesign();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const sorted = [...layers].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <section data-keep-layer-selection>
      {sorted.length === 0 ? (
        <p className="text-[12px] text-bb-muted-dim">No layers yet. Add artwork above.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {sorted.map((layer) => (
            <LayerRow
              key={layer.id}
              layer={layer}
              title={layerTitle(layer)}
              meta={PATTERN_PIECES.find(piece => piece.id === layer.pieceId)?.label ?? layer.pieceId}
              preview={preview}
              onDuplicate={() => duplicateLayer(layer.id)}
              onDelete={() => removeLayer(layer.id)}
              selected={layer.id === selectedLayerId}
              isDragging={draggingId === layer.id}
              isDropTarget={
                dropTargetId === layer.id &&
                draggingId !== null &&
                draggingId !== layer.id
              }
              onSelect={() => { selectLayer(layer.id); preview.onLayerSelect(layer); }}
              onToggleVisible={() => toggleLayerVisible(layer.id)}
              onDragStart={() => setDraggingId(layer.id)}
              onDragEnter={() => setDropTargetId(layer.id)}
              onDragLeave={() =>
                setDropTargetId((id) => (id === layer.id ? null : id))
              }
              onDragEnd={() => {
                setDraggingId(null);
                setDropTargetId(null);
              }}
              onDrop={() => {
                if (draggingId) reorderLayer(draggingId, layer.id);
                setDraggingId(null);
                setDropTargetId(null);
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function LayerRow({
  layer,
  title,
  meta,
  selected,
  isDragging,
  isDropTarget,
  onSelect,
  onToggleVisible,
  onDragStart,
  onDragEnter,
  onDragLeave,
  onDragEnd,
  onDrop,
  preview,
  onDuplicate,
  onDelete,
}: {
  layer: PrintLayer;
  title: string;
  meta: string;
  preview: PreviewProps;
  onDuplicate: () => void;
  onDelete: () => void;
  selected: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  onSelect: () => void;
  onToggleVisible: () => void;
  onDragStart: () => void;
  onDragEnter: () => void;
  onDragLeave: () => void;
  onDragEnd: () => void;
  onDrop: () => void;
}) {
  const hidden = !layer.visible;

  return (
    <li
      onDragOver={(e) => {
        e.preventDefault();
        onDragEnter();
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          onDragLeave();
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      className={cn(
        "group/row flex flex-wrap items-center gap-1 rounded-lg border px-1.5 py-0.5 transition-[opacity,background-color,box-shadow,border-color] hover:bg-bb-surface-raised focus-within:bg-bb-surface-raised",
        selected ? "border-bb-accent bg-bb-surface" : "border-transparent",
        hidden && "bg-bb-surface/60",
        isDragging && "opacity-45",
        isDropTarget && "border-bb-accent/50 ring-1 ring-bb-accent/35",
      )}
    >
      <button
        type="button"
        aria-label="Reorder layer"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", layer.id);
          onDragStart();
        }}
        onDragEnd={onDragEnd}
        className="bb-button bb-quiet cursor-grab touch-manipulation p-1 active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <button
        type="button"
        aria-label={layer.visible ? "Hide layer" : "Show layer"}
        onClick={onToggleVisible}
        className="bb-button bb-quiet shrink-0 p-1"
      >
        {hidden ? (
          <EyeOff className="h-4 w-4" strokeWidth={1.75} />
        ) : (
          <Eye className="h-4 w-4" strokeWidth={1.75} />
        )}
      </button>



      <button
        type="button"
        data-tooltip={title}
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className="group flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-bb-text focus-visible:outline-2 focus-visible:outline-bb-accent"
      >
        <LayerThumb layer={layer} hidden={hidden} preview={preview} />
        <LayerCopy
          title={title}
          meta={meta}
          hidden={hidden}
        />
      </button>
      <div className="flex items-center">
        <button type="button" aria-label={`Duplicate ${title}`} onClick={onDuplicate}
          className="bb-button bb-quiet grid size-7 place-items-center"><Copy size={14} /></button>
        <button type="button" aria-label={`Delete ${title}`} onClick={onDelete}
          className="bb-button bb-quiet grid size-7 place-items-center"><Trash2 size={14} /></button>
      </div>
    </li>
  );
}

function LayerThumb({ layer, hidden, preview }: { layer: PrintLayer; hidden: boolean; preview: PreviewProps }) {
  const src = useMemo(() => {
    const piece = PATTERN_PIECES.find(piece => piece.id === layer.pieceId)!;
    const gradient = preview.colorMode === "gradient" ? gradientForPiece(preview.fabricGradient, layer.pieceId) : null;
    const { widthMm, heightMm, yMm } = layer.transform;
    // Use the same artwork renderer as manufacturing exports, on its fabric.
    let svg = standalonePrintLayerSvg({ ...layer, transform: { ...layer.transform, rotationDeg: 0, opacity: layer.transform.opacity } }, 2);
    const offset = svg.indexOf(">", svg.indexOf("<svg")) + 1;
    const stops = gradient ? sortGradientStops(gradient.stops).map(stop =>
      `<stop offset="${stop.position}" stop-color="${gradientStopRgba(stop, 1, 1)}"/>`).join("") : "";
    const backdrop = gradient
      ? `<defs><linearGradient id="fabric-thumb" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${2 - yMm}" y2="${2 - yMm + piece.heightCm * 10}">${stops}</linearGradient></defs><rect width="${widthMm + 4}" height="${heightMm + 4}" fill="url(#fabric-thumb)"/>`
      : `<rect width="${widthMm + 4}" height="${heightMm + 4}" fill="${preview.pieceColors[layer.pieceId]}"/>`;
    svg = svg.slice(0, offset) + backdrop + svg.slice(offset);
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }, [layer, preview]);
  return (
    <span className={cn("h-8 w-10 shrink-0 overflow-hidden rounded border border-bb-border", hidden && "opacity-40")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="h-full w-full object-contain" style={{ backgroundColor: preview.pieceColors[layer.pieceId] }} />
    </span>
  );
}

function LayerCopy({
  title,
  meta,
  hidden,
}: {
  title: string;
  meta: string;
  hidden: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 flex-1 transition-opacity",
        hidden && "opacity-50",
      )}
    >
      <div className="flex items-center gap-1.5">
        <p className="min-w-0 truncate text-xs font-medium">
          {title}
        </p>
      </div>
      <p className="mt-0.5 truncate text-[11px] text-bb-muted ">{meta}</p>
    </div>
  );
}