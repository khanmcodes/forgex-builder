"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { RulerDimensionLineIcon } from "@hugeicons/core-free-icons";
import { Minus, Plus } from "lucide-react";
import { PatternUnits } from "./PatternToolbar";
import { PATTERN_ZOOM_MIN, PATTERN_ZOOM_MAX, usePatternViewport } from "./PatternViewportContext";

export function PatternFooter() {
  const {
    zoom,
    smoothZoomAnchored,
    showAnnotations,
    setShowAnnotations,
    fitToView,
  } = usePatternViewport();

  return (
    <div
      role="group"
      aria-label="Pattern view controls"
      data-keep-layer-selection
      className="bb-pattern-zoom absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-bb-border bg-bb-panel/95 p-1 shadow-sm backdrop-blur-md">
      <PatternUnits />
      <div className="mx-1 h-5 w-px bg-bb-border" />
      <button
        type="button"
        className="bb-button bb-quiet p-1.5"
        onClick={() => smoothZoomAnchored((z) => z - 10)}
        disabled={zoom <= PATTERN_ZOOM_MIN}
        aria-label="Zoom out"
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="min-w-[44px] text-center text-[12px] font-medium tabular-nums text-bb-text">
        {Math.round(zoom)}%
      </span>
      <button
        type="button"
        className="bb-button bb-quiet p-1.5"
        onClick={() => smoothZoomAnchored((z) => z + 10)}
        disabled={zoom >= PATTERN_ZOOM_MAX}
        aria-label="Zoom in"
      >
        <Plus className="h-4 w-4" />
      </button>
      <div className="mx-1 h-5 w-px bg-bb-border" />
      <button
        type="button"
        className="bb-button px-3 py-1 text-xs"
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
        className="bb-button bb-quiet p-1.5"
        aria-label="Toggle piece markings and dimensions"
      >
        <HugeiconsIcon icon={RulerDimensionLineIcon} size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}