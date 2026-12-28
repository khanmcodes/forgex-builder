"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { RulerDimensionLineIcon } from "@hugeicons/core-free-icons";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { usePatternViewport } from "./PatternViewportContext";

export function PatternFooter() {
  const {
    zoom,
    setZoomAnchored,
    showAnnotations,
    setShowAnnotations,
    fitToView,
  } = usePatternViewport();

  return (
    <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0 rounded-xl border border-bb-border bg-white px-1 py-1 shadow-lg dark:bg-bb-surface/95 dark:backdrop-blur-sm">
      <button
        type="button"
        className="rounded-lg p-1.5 text-bb-muted hover:bg-black/5 hover:text-bb-text dark:hover:bg-bb-surface-raised"
        onClick={() => setZoomAnchored((z) => z - 10)}
        aria-label="Zoom out"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="min-w-[44px] text-center text-[12px] font-medium tabular-nums text-bb-text">
        {zoom}%
      </span>
      <button
        type="button"
        className="rounded-lg p-1.5 text-bb-muted hover:bg-black/5 hover:text-bb-text dark:hover:bg-bb-surface-raised"
        onClick={() => setZoomAnchored((z) => z + 10)}
        aria-label="Zoom in"
      >
        <Plus className="h-4 w-4" />
      </button>
      <div className="mx-1 h-5 w-px bg-bb-border" />
      <button
        type="button"
        className="rounded-lg px-3 py-1 text-[12px] font-medium text-bb-text hover:bg-black/5 dark:hover:bg-bb-surface-raised"
        data-tooltip="Fit all pattern pieces"
        onClick={fitToView}
      >
        Fit
      </button>
      <div className="mx-1 h-5 w-px bg-bb-border" />
      <button
        type="button"
        aria-pressed={showAnnotations}
        onClick={() => setShowAnnotations(!showAnnotations)}
        className={cn(
          "rounded-lg p-1.5",
          showAnnotations
            ? "bg-black/5 text-bb-text dark:bg-bb-surface-raised"
            : "text-bb-muted hover:text-bb-text",
        )}
        aria-label="Toggle piece markings and dimensions"
      >
        <HugeiconsIcon icon={RulerDimensionLineIcon} size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}