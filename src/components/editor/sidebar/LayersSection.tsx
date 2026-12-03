"use client";

import { Eye, EyeOff, GripVertical, Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { cn } from "@/lib/cn";

type Layer = {
  id: string;
  title: string;
  meta: string;
  visible: boolean;
};

const initialLayers: Layer[] = [
  { id: "1", title: "Forgex Builder", meta: "image · inside", visible: true },
  {
    id: "2",
    title: "BUILD IT. NOT GENERATE IT.",
    meta: "image · inside",
    visible: true,
  },
  {
    id: "3",
    title: "BUILD IT. NOT GENERATE IT.",
    meta: "image · outside",
    visible: true,
  },
  {
    id: "4",
    title: "BUILD IT. NOT GENERATE IT.",
    meta: "text · inside",
    visible: false,
  },
];

export function LayersSection() {
  const [layers, setLayers] = useState(initialLayers);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const moveLayer = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    setLayers((prev) => {
      const from = prev.findIndex((l) => l.id === fromId);
      const to = prev.findIndex((l) => l.id === toId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  const toggleVisible = (id: string) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
    );
  };

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-bb-text">Layers</h3>
        <button
          type="button"
          aria-label="Add layer"
          className="rounded p-0.5 text-bb-muted hover:bg-bb-surface hover:text-bb-text"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <ul className="flex flex-col gap-1">
        {layers.map((layer) => (
          <LayerRow
            key={layer.id}
            layer={layer}
            isDragging={draggingId === layer.id}
            isDropTarget={
              dropTargetId === layer.id &&
              draggingId !== null &&
              draggingId !== layer.id
            }
            onToggleVisible={() => toggleVisible(layer.id)}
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
              if (draggingId) moveLayer(draggingId, layer.id);
              setDraggingId(null);
              setDropTargetId(null);
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function LayerRow({
  layer,
  isDragging,
  isDropTarget,
  onToggleVisible,
  onDragStart,
  onDragEnter,
  onDragLeave,
  onDragEnd,
  onDrop,
}: {
  layer: Layer;
  isDragging: boolean;
  isDropTarget: boolean;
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
        "flex items-center gap-1.5 rounded-md border border-bb-border-subtle bg-bb-surface px-1.5 py-1.5 transition-[opacity,box-shadow,border-color]",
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

      <span
        className={cn(
          "h-8 w-8 shrink-0 rounded border border-bb-border bg-white transition-opacity",
          hidden && "opacity-35",
        )}
        aria-hidden
      />

      <LayerCopy layer={layer} hidden={hidden} />
    </li>
  );
}

function LayerCopy({ layer, hidden }: { layer: Layer; hidden: boolean }) {
  return (
    <div
      className={cn(
        "min-w-0 flex-1 transition-opacity",
        hidden && "opacity-50",
      )}
    >
      <p
        className={cn(
          "truncate text-[12px] font-medium",
          hidden ? "text-bb-muted" : "text-bb-text",
        )}
      >
        {layer.title}
      </p>
      <p className="truncate text-[11px] text-bb-muted-dim">{layer.meta}</p>
    </div>
  );
}