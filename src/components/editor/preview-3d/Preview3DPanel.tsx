"use client";

import { useCallback } from "react";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import { HugeiconsIcon } from "@hugeicons/react";
import { RotateThreeDIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/cn";
import { getGlbUrlForModel } from "../modelCatalog";
import type { GarmentPreviewView } from "@/lib/garmentPreview";
import { PreviewPartIcon } from "./PreviewPartIcon";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";
import { Preview3DSceneBridge } from "./Preview3DSceneBridge";

type Preview3DPanelProps = {
  className?: string;
  resetToken: number;
  previewView: GarmentPreviewView;
  onPreviewViewChange: (v: GarmentPreviewView) => void;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  studioBackdrop: boolean;
  labelColor: string;
  selectedModelId: string;
  previewScene: PreviewSceneState;
  view360: boolean;
  onView360Change: (value: boolean) => void;
  uvCustomizePanels?: CustomizePanel[] | null;
};

const views = [
  { id: "front" as const, label: "Front" },
  { id: "back" as const, label: "Back" },
  { id: "right" as const, label: "Right" },
  { id: "left" as const, label: "Left" },
  { id: "collar" as const, label: "Collar" },
];

export function Preview3DPanel({
  className,
  resetToken,
  previewView,
  onPreviewViewChange,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
  backdropColor,
  backdropBrightness,
  backdropContrast,
  studioBackdrop,
  labelColor,
  selectedModelId,
  previewScene,
  view360,
  onView360Change,
  uvCustomizePanels = null,
}: Preview3DPanelProps) {

  const toggleView360 = useCallback(() => {
    onView360Change(!view360);
  }, [onView360Change, view360]);

  return (
    <section
      data-keep-layer-selection
      className={cn("bb-preview-panel flex min-h-0 flex-col bg-bb-panel", className)}
    >
      <div className="bb-pane-title flex h-11 shrink-0 items-center justify-between border-b border-bb-border px-4">
        <h2 className="text-[14px] font-semibold text-bb-text">3D Preview</h2>
      </div>

      <div
        className="bb-preview-stage relative min-h-0 flex-1 overflow-hidden"
        style={{ backgroundColor: backdropColor }}
      >
        <Preview3DSceneBridge
          selectedModelId={selectedModelId}
          glbUrl={getGlbUrlForModel(selectedModelId)}
          fabricColor={fabricColor}
          pieceColors={pieceColors}
          colorMode={colorMode}
          fabricGradient={fabricGradient}
          backdropColor={backdropColor}
          backdropBrightness={backdropBrightness}
          backdropContrast={backdropContrast}
          studioBackdrop={studioBackdrop}
          labelColor={labelColor}
          previewView={previewView}
          view360={view360}
          resetToken={resetToken}
          previewScene={previewScene}
          uvCustomizePanels={uvCustomizePanels}
        />

        <div className="bb-preview-angles absolute right-3 top-3 z-20 max-w-[calc(100%-1.5rem)]">
          <ViewToggles
            previewView={view360 ? null : previewView}
            onPreviewViewChange={onPreviewViewChange}
          />
        </div>

        <LivePreviewBadge />

        <PreviewControls
          view360={view360}
          onView360Change={toggleView360}
          onResetView={() => onPreviewViewChange("front")}
        />
      </div>
    </section>
  );
}

function ViewToggles({
  previewView,
  onPreviewViewChange,
}: {
  previewView: GarmentPreviewView | null;
  onPreviewViewChange: (v: GarmentPreviewView) => void;
}) {
  return (
    <div role="group" aria-label="Preview angle" className="flex gap-0.5 rounded-xl border border-bb-border bg-bb-panel/95 p-1 shadow-sm backdrop-blur-md">
      {views.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onPreviewViewChange(v.id)}
          aria-pressed={previewView === v.id}
          className="bb-button bb-quiet preview-view-button flex min-w-12 flex-col items-center gap-1 px-2.5 py-2 text-[11px]"
        >
          <PreviewPartIcon view={v.id} />
          {v.label}
        </button>
      ))}
    </div>
  );
}

function LivePreviewBadge() {
  return (
    <div className="bb-live-badge absolute bottom-4 left-3 z-20 flex items-center gap-1.5 rounded-lg border border-bb-border bg-white/90 px-2.5 py-1.5 text-[12px] text-bb-text shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-black/45 dark:text-white/90 dark:shadow-none">
      <span className="relative flex h-2 w-2">
        <span className="bb-pulse-dot absolute inline-flex h-full w-full rounded-full bg-bb-accent opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-bb-accent" />
      </span>
      Live preview
    </div>
  );
}

function PreviewControls({
  view360,
  onView360Change,
  onResetView,
}: {
  view360: boolean;
  onView360Change: () => void;
  onResetView: () => void;
}) {
  const buttonClass = "bb-button bb-surface-button bb-floating flex items-center gap-1.5 px-2.5 py-1.5 text-xs";

  return (
    <div className="bb-preview-controls absolute bottom-4 right-3 z-20 flex items-center gap-2">
      <button
        type="button"
        aria-pressed={view360}
        data-tooltip={view360 ? "Stop rotation" : "Rotate the full garment"}
        onClick={onView360Change}
        className={buttonClass}
      >
        <HugeiconsIcon icon={RotateThreeDIcon} className="h-4 w-4" />
        360°
      </button>
      <button
        type="button"
        data-tooltip="Return to the front view"
        onClick={onResetView}
        className={buttonClass}
      >
        Reset view
      </button>
    </div>
  );
}
