"use client";

import { useCallback, useState } from "react";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import { HugeiconsIcon } from "@hugeicons/react";
import { RotateThreeDIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/cn";
import { getGlbUrlForModel } from "../modelCatalog";
import { ModelSelector } from "../ModelSelector";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";
import { Preview3DSceneBridge } from "./Preview3DSceneBridge";

type Preview3DPanelProps = {
  className?: string;
  previewView: "front" | "back" | "side";
  onPreviewViewChange: (v: "front" | "back" | "side") => void;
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
  onModelChange: (id: string) => void;
  previewScene: PreviewSceneState;
  view360: boolean;
  onView360Change: (value: boolean) => void;
  uvCustomizePanels?: CustomizePanel[] | null;
};

const views = [
  { id: "front" as const, label: "Front" },
  { id: "back" as const, label: "Back" },
  { id: "side" as const, label: "Side" },
];

export function Preview3DPanel({
  className,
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
  onModelChange,
  previewScene,
  view360,
  onView360Change,
  uvCustomizePanels = null,
}: Preview3DPanelProps) {
  const [resetToken, setResetToken] = useState(0);

  const toggleView360 = useCallback(() => {
    onView360Change(!view360);
  }, [onView360Change, view360]);

  return (
    <section className={cn("flex min-h-0 flex-col bg-bb-panel", className)}>
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-bb-border px-4">
        <h2 className="text-[14px] font-semibold text-bb-text">3D Preview</h2>
        <div className="flex items-center gap-2">
          <ViewToggles
            previewView={previewView}
            onPreviewViewChange={onPreviewViewChange}
          />
        </div>
      </div>

      <div
        className="relative min-h-0 flex-1 overflow-hidden"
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

        <ModelSelector
          className="absolute right-3 top-3 z-20"
          selectedId={selectedModelId}
          onSelect={onModelChange}
        />

        <LivePreviewBadge />

        <PreviewControls
          view360={view360}
          onView360Change={toggleView360}
          onResetView={() => {
            onPreviewViewChange("front");
            onView360Change(false);
            setResetToken((t) => t + 1);
          }}
        />
      </div>
    </section>
  );
}

function ViewToggles({
  previewView,
  onPreviewViewChange,
}: {
  previewView: "front" | "back" | "side";
  onPreviewViewChange: (v: "front" | "back" | "side") => void;
}) {
  return (
    <div className="flex rounded-md border border-bb-border bg-bb-surface p-0.5">
      {views.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onPreviewViewChange(v.id)}
          className={cn(
            "rounded-[4px] px-2 py-0.5 text-[12px] font-medium",
            previewView === v.id
              ? "bg-bb-accent text-white"
              : "text-bb-muted hover:text-bb-text",
          )}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}

function LivePreviewBadge() {
  return (
    <div className="absolute bottom-4 left-3 z-20 flex items-center gap-1.5 rounded-lg border border-bb-border bg-white/90 px-2.5 py-1.5 text-[12px] text-bb-text shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-black/45 dark:text-white/90 dark:shadow-none">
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
  return (
    <div className="absolute bottom-4 right-3 z-20 flex items-center gap-2">
      <button
        type="button"
        onClick={onView360Change}
        className={cn(
          "flex items-center gap-1.5 rounded-lg border border-bb-border bg-white/90 px-2.5 py-1.5 text-[12px] font-medium shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-black/45 dark:shadow-none",
          view360 ? "text-bb-accent" : "text-bb-text",
        )}
      >
        <HugeiconsIcon icon={RotateThreeDIcon} className="h-4 w-4" />
        360°
      </button>
      <button
        type="button"
        onClick={onResetView}
        className="rounded-lg border border-bb-border bg-white/90 px-2.5 py-1.5 text-[12px] font-medium text-bb-text shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-black/45 dark:shadow-none"
      >
        Reset view
      </button>
    </div>
  );
}