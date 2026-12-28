"use client";

import { Eye, EyeOff, GripVertical, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { useEditorDesign } from "../EditorDesignContext";
import { layerKindLabel, type PrintLayer } from "@/lib/designDocument";

export function LayersSection() {
  const {
    layers,
    selectedLayerId,
    selectLayer,
    reorderLayer,
    toggleLayerVisible,
    duplicateLayer,
    layerMeta,
    layerTitle,
  } = useEditorDesign();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const sorted = [...layers].sort((a, b) => b.zIndex - a.zIndex);

  const onAdd = () => {
    if (selectedLayerId) {
      duplicateLayer(selectedLayerId);
    }
  };

  return (
    <section data-keep-layer-selection>
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-bb-text">Layers</h3>
        <button
          type="button"
          aria-label="Duplicate selected layer"
          onClick={onAdd}
          disabled={!selectedLayerId}
          className="rounded p-0.5 text-bb-muted hover:bg-bb-surface hover:text-bb-text disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {sorted.length === 0 ? (
        <p className="text-[12px] text-bb-muted-dim">No layers yet. Add artwork above.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {sorted.map((layer) => (
            <LayerRow
              key={layer.id}
              layer={layer}
              title={layerTitle(layer)}
              meta={layerMeta(layer)}
              selected={layer.id === selectedLayerId}
              isDragging={draggingId === layer.id}
              isDropTarget={
                dropTargetId === layer.id &&
                draggingId !== null &&
                draggingId !== layer.id
              }
              onSelect={() => selectLayer(layer.id)}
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
}: {
  layer: PrintLayer;
  title: string;
  meta: string;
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
        "flex items-center gap-1.5 rounded-md border px-1.5 py-1.5 transition-[opacity,box-shadow,border-color]",
        selected
          ? "border-bb-accent/60 bg-bb-accent-muted/25"
          : "border-bb-border-subtle bg-bb-surface",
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
        className="cursor-grab touch-none rounded p-0.5 text-bb-muted-dim hover:bg-bb-surface-raised hover:text-bb-muted active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <button
        type="button"
        aria-label={layer.visible ? "Hide layer" : "Show layer"}
        onClick={onToggleVisible}
        className={cn(
          "shrink-0 rounded p-0.5 transition-colors",
          hidden
            ? "text-bb-muted-dim hover:text-bb-muted"
            : "text-bb-muted hover:bg-bb-surface-raised hover:text-bb-text",
        )}
      >
        {hidden ? (
          <EyeOff className="h-4 w-4" strokeWidth={1.75} />
        ) : (
          <Eye className="h-4 w-4" strokeWidth={1.75} />
        )}
      </button>

      <LayerThumb layer={layer} hidden={hidden} />

      <button
        type="button"
        data-tooltip={title}
        onClick={onSelect}
        className="min-w-0 flex-1 text-left"
      >
        <LayerCopy
          title={title}
          meta={meta}
          kind={layerKindLabel(layer)}
          hidden={hidden}
        />
      </button>
    </li>
  );
}

function LayerThumb({ layer, hidden }: { layer: PrintLayer; hidden: boolean }) {
  if (layer.type === "image") {
    return (
      <span
        className={cn(
          "h-8 w-8 shrink-0 overflow-hidden rounded border border-bb-border bg-white",
          hidden && "opacity-35",
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={layer.src}
          alt=""
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  if (layer.type === "text") {
    return (
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded border border-bb-border bg-white text-[13px] font-semibold text-[#333]",
          hidden && "opacity-35",
        )}
      >
        T
      </span>
    );
  }

  const glyph =
    layer.shapeKind === "circle"
      ? "○"
      : layer.shapeKind === "line"
        ? "―"
        : "▢";

  return (
    <span
      className={cn(
        "flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded border border-bb-border bg-white text-[#333]",
        hidden && "opacity-35",
      )}
    >
      <span className="text-[13px] leading-none">{glyph}</span>
      <span className="mt-0.5 text-[7px] font-medium uppercase leading-none text-bb-muted-dim">
        {layer.shapeKind}
      </span>
    </span>
  );
}

function LayerCopy({
  title,
  meta,
  kind,
  hidden,
}: {
  title: string;
  meta: string;
  kind: string;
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
        <span className="shrink-0 rounded bg-bb-surface-raised px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-bb-muted">
          {kind}
        </span>
        <p
          className={cn(
            "min-w-0 truncate text-[12px] font-medium",
            hidden ? "text-bb-muted" : "text-bb-text",
          )}
        >
          {title}
        </p>
      </div>
      <p className="mt-0.5 truncate text-[11px] text-bb-muted-dim">{meta}</p>
    </div>
  );
}