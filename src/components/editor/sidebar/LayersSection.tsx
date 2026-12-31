"use client";

import { ArrowUp, ArrowDown, Scan, Eye, EyeOff, GripVertical, Copy, Trash2, MoreHorizontal, Pencil, Lock, LockOpen } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useEditorDesign } from "../EditorDesignContext";
import { type PrintLayer } from "@/lib/designDocument";

import type { PieceColors } from "@/lib/pieceColors";
import { gradientForPiece, sortGradientStops, gradientStopRgba, type FabricGradient } from "@/lib/fabricGradient";
import { PrintLayerGraphic } from "../sewing-pattern/PrintLayersOverlay";
import { PATTERN_PIECES } from "../sewing-pattern/patternData";

type PreviewProps = { onLayerSelect: (layer: PrintLayer, focus?: boolean) => void; pieceColors: PieceColors; colorMode: "solid" | "gradient"; fabricGradient: FabricGradient };

export function LayersSection(preview: PreviewProps) {
  const {
    layers,
    selectedLayerId,
    layerSelectionToken,
    selectLayer,
    reorderLayer,
    toggleLayerVisible,
    duplicateLayer,
    removeLayer,
    updateLayer,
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
        <ul className="bb-layer-rows flex flex-col gap-1">
          {sorted.map((layer, index) => (
            <LayerRow
              key={layer.id}
              layer={layer}
              title={layerTitle(layer)}
              meta={PATTERN_PIECES.find(piece => piece.id === layer.pieceId)?.label ?? layer.pieceId}
              preview={preview}
              onDuplicate={() => duplicateLayer(layer.id)}
              onDelete={() => removeLayer(layer.id)}
              onRename={name => updateLayer(layer.id, { name })}
              onLock={() => updateLayer(layer.id, { locked: !layer.locked })}
              selected={layer.id === selectedLayerId}
              isDragging={draggingId === layer.id}
              isDropTarget={
                dropTargetId === layer.id &&
                draggingId !== null &&
                draggingId !== layer.id
              }
              onSelect={() => { selectLayer(layer.id); preview.onLayerSelect(layer); }}
              onFocusLayer={() => { selectLayer(layer.id); preview.onLayerSelect(layer, true); }}
              selectionToken={layerSelectionToken}
              canMoveUp={index > 0}
              canMoveDown={index < sorted.length - 1}
              onMove={direction => {
                const neighbor = sorted[index + direction];
                if (neighbor) reorderLayer(layer.id, neighbor.id);
              }}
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
  onFocusLayer,
  onMove,
  selectionToken,
  canMoveUp,
  canMoveDown,
  onToggleVisible,
  onDragStart,
  onDragEnter,
  onDragLeave,
  onDragEnd,
  onDrop,
  preview,
  onDuplicate,
  onDelete,
  onRename,
  onLock,
}: {
  layer: PrintLayer;
  title: string;
  meta: string;
  preview: PreviewProps;
  onDuplicate: () => void;
  onDelete: () => void;
  onRename: (name: string) => void;
  onLock: () => void;
  selected: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  onSelect: () => void;
  onFocusLayer: () => void;
  selectionToken: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: number) => void;
  onToggleVisible: () => void;
  onDragStart: () => void;
  onDragEnter: () => void;
  onDragLeave: () => void;
  onDragEnd: () => void;
  onDrop: () => void;
}) {
  const row = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    if (!selected) return;
    const item = row.current;
    const list = item?.closest("#editor-layers");
    if (!item || !list) return;
    const rect = item.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (rect.top < bounds.top) list.scrollTop += rect.top - bounds.top;
    else if (rect.bottom > bounds.bottom) list.scrollTop += rect.bottom - bounds.bottom;
  }, [selected, layer.zIndex, selectionToken]);
  const hidden = !layer.visible;
  const layerType = layer.type === "text" ? "Text" : layer.type === "image" ? "Image" : "Shape";
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(title);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <li ref={row}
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
        selected ? "border-bb-muted bg-bb-surface" : "border-transparent",
        hidden && "bg-bb-surface/60",
        isDragging && "opacity-45",
        isDropTarget && "border-bb-accent/50 ring-1 ring-bb-accent/35",
      )}
    >
      <button
        type="button"
        aria-label={`Reorder ${title} with up and down arrow keys`}
        onKeyDown={event => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          onMove(event.key === "ArrowUp" ? -1 : 1);
        }}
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
        aria-label={`${layer.visible ? "Hide" : "Show"} ${title}`}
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
        aria-label={`${title} · ${layerType} · ${meta}`}
        className="group flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-bb-text focus-visible:outline-2 focus-visible:outline-bb-accent"
      >
        <LayerThumb layer={layer} hidden={hidden} preview={preview} />
        <LayerCopy
          layerType={layerType}
          title={title}
          meta={meta}
          hidden={hidden}
        />
      </button>
      {layer.locked && <Lock size={12} className="shrink-0 text-bb-muted" aria-label="Locked" />}
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger type="button" aria-label={`Actions for ${title}`} className="bb-button bb-quiet grid size-9 place-items-center">
          <MoreHorizontal size={16} />
        </PopoverTrigger>
        <PopoverContent data-keep-layer-selection className="bb-layer-menu max-h-[min(90dvh,var(--available-height,90dvh))] w-44 overflow-y-auto border-bb-border bg-bb-panel p-1 text-bb-text" align="end">
          {[
            { label: "Focus layer", icon: Scan, action: onFocusLayer, disabled: hidden },
            { label: "Move up", icon: ArrowUp, action: () => onMove(-1), disabled: !canMoveUp },
            { label: "Move down", icon: ArrowDown, action: () => onMove(1), disabled: !canMoveDown },
            { label: "Rename", icon: Pencil, action: () => { setDraft(title); setRenaming(true); } },
            { label: layer.locked ? "Unlock" : "Lock", icon: layer.locked ? LockOpen : Lock, action: onLock },
            { label: "Duplicate", icon: Copy, action: onDuplicate },
            { label: "Delete", icon: Trash2, action: onDelete, disabled: layer.locked },
          ].map(item => <button key={item.label} type="button" disabled={item.disabled} onClick={() => { item.action(); setMenuOpen(false); }}
            className={cn("bb-button flex w-full items-center gap-2 px-3 py-2 text-left text-xs", item.label === "Delete" && "text-bb-accent")}>
            <item.icon size={14} />{item.label}
          </button>)}
        </PopoverContent>
      </Popover>
      {renaming && <input autoFocus aria-label="Layer name" value={draft} className="h-9 w-full rounded-md border border-bb-border bg-bb-panel px-2 text-sm text-bb-text"
        onChange={event => setDraft(event.target.value)}
        onBlur={() => { if (draft.trim() && draft.trim() !== title) onRename(draft.trim()); setRenaming(false); }}
        onKeyDown={event => {
          event.stopPropagation();
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") { setRenaming(false); }
        }} />}

    </li>
  );
}

function LayerThumb({ layer, hidden, preview }: { layer: PrintLayer; hidden: boolean; preview: PreviewProps }) {
  const { colorMode, fabricGradient, pieceColors } = preview;
  const id = useId();
  const piece = PATTERN_PIECES.find(piece => piece.id === layer.pieceId)!;
  const gradient = colorMode === "gradient" ? gradientForPiece(fabricGradient, layer.pieceId) : null;
  const { widthMm, heightMm, yMm } = layer.transform;
  const color = pieceColors[layer.pieceId];
  // Keep the original image URL stable. Creating an encoded SVG with the entire
  // upload inside it on every move forced another decode for a 40px thumbnail.
  const artwork = { ...layer, id, transform: { ...layer.transform, xMm: 0, yMm: 0, rotationDeg: 0 } };
  return (
    <span className={cn("h-8 w-10 shrink-0 overflow-hidden rounded border border-bb-border", hidden && "opacity-40")}>
      <svg aria-hidden="true" viewBox={`-2 -2 ${widthMm + 4} ${heightMm + 4}`}
        className="h-full w-full" style={{ backgroundColor: color }}>
        {gradient && (
          <defs>
            <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={-yMm} y2={piece.heightCm * 10 - yMm}>
              {sortGradientStops(gradient.stops).map(stop => (
                <stop key={stop.id} offset={stop.position} stopColor={gradientStopRgba(stop, 1, 1)} />
              ))}
            </linearGradient>
          </defs>
        )}
        <rect x={-2} y={-2} width={widthMm + 4} height={heightMm + 4} fill={gradient ? `url(#${id})` : color} />
        <PrintLayerGraphic layer={artwork} dimmed={false} />
      </svg>
    </span>
  );
}

function LayerCopy({
  layerType,
  title,
  meta,
  hidden,
}: {
  title: string;
  meta: string;
  layerType: string;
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
        <p className="min-w-0 line-clamp-2 break-words text-[13px] font-medium [overflow-wrap:anywhere]">
          {title}
        </p>
      </div>
      <p className="mt-0.5 text-xs leading-tight text-bb-muted">{layerType} · {meta}</p>
    </div>
  );
}
