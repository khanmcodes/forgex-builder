"use client";

import { useCallback, useState } from "react";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";
import type { FabricGradient } from "@/lib/fabricGradient";
import { HugeiconsIcon } from "@hugeicons/react";
import { HangerIcon, RotateThreeDIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/cn";
import { getGlbUrlForModel } from "../modelCatalog";
import { ModelSelector } from "../ModelSelector";
import { Preview3DSceneBridge } from "./Preview3DSceneBridge";

type Preview3DPanelProps = {
  className?: string;
  previewView: "front" | "back" | "side";
  onPreviewViewChange: (v: "front" | "back" | "side") => void;
  fabricColor: string;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  studioBackdrop: boolean;
  hangerColor: string;
  labelColor: string;
  showHanger: boolean;
  onShowHangerChange: (v: boolean) => void;
  selectedModelId: string;
  onModelChange: (id: string) => void;
  previewScene: PreviewSceneState;
  view360: boolean;
  onView360Change: (value: boolean) => void;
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
  colorMode,
  fabricGradient,
  backdropColor,
  backdropBrightness,
  backdropContrast,
  studioBackdrop,
  hangerColor,
  labelColor,
  showHanger,
  onShowHangerChange,
  selectedModelId,
  onModelChange,
  previewScene,
  view360,
  onView360Change,
}: Preview3DPanelProps) {
  const [resetToken, setResetToken] = useState(0);

  const toggleView360 = useCallback(() => {
    onView360Change(!view360);
  }, [onView360Change, view360]);

  return (
    <section className={cn("flex min-h-0 flex-col bg-bb-panel", className)}>
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-bb-border px-4">
        <h2 className="text-[14px] font-semibold text-white">3D Preview</h2>
        <div className="flex items-center gap-2">
          {/* <button
            type="button"
            className="flex items-center gap-1 rounded-md border border-bb-border bg-bb-surface px-2 py-0.5 text-[12px] text-bb-muted hover:text-bb-text"
          >
            <RefreshCw className="h-4 w-4" />
            Adaptive
            <ChevronDown className="h-4 w-4 opacity-60" />
          </button> */}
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
          colorMode={colorMode}
          fabricGradient={fabricGradient}
          backdropColor={backdropColor}
          backdropBrightness={backdropBrightness}
          backdropContrast={backdropContrast}
          studioBackdrop={studioBackdrop}
          hangerColor={hangerColor}
          labelColor={labelColor}
          showHanger={showHanger}
          previewView={previewView}
          view360={view360}
          resetToken={resetToken}
          previewScene={previewScene}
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
          showHanger={showHanger}
          onShowHangerChange={onShowHangerChange}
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
              ? "bg-bb-surface-raised text-white"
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
    <div className="absolute bottom-4 left-3 z-20 flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/45 px-2.5 py-1.5 text-[12px] text-white/90 backdrop-blur-md">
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
  showHanger,
  onShowHangerChange,
  onResetView,
}: {
  view360: boolean;
  onView360Change: () => void;
  showHanger: boolean;
  onShowHangerChange: (v: boolean) => void;
  onResetView: () => void;
}) {
  const toggleSurface = (active: boolean) =>
    cn(
      "rounded-lg p-2 transition-colors",
      active
        ? "bg-bb-accent-muted text-white"
        : "text-white/50 hover:bg-white/10 hover:text-white/80",
    );

  return (
    <div className="absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-white/10 bg-black/55 px-1.5 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
      <button
        type="button"
        aria-pressed={view360}
        aria-label={view360 ? "Turn off 360 view" : "Turn on 360 view"}
        onClick={onView360Change}
        className={toggleSurface(view360)}
      >
        <HugeiconsIcon icon={RotateThreeDIcon} size={18} strokeWidth={1.75} />
      </button>

      <button
        type="button"
        onClick={onResetView}
        className="rounded-lg px-5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-white/10"
      >
        Reset view
      </button>

      <button
        type="button"
        aria-pressed={showHanger}
        aria-label={showHanger ? "Hide hanger" : "Show hanger"}
        onClick={() => onShowHangerChange(!showHanger)}
        className={toggleSurface(showHanger)}
      >
        <HugeiconsIcon icon={HangerIcon} size={18} strokeWidth={1.75} />
      </button>
    </div>
  );
}