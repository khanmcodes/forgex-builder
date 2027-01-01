"use client";

import { PaneDock, PaneHeader } from "../WorkspaceStage";

import { useCallback, useSyncExternalStore } from "react";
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

import { PreviewRecovery } from "./PreviewErrorBoundary";
import { subscribePreviewStatus, getPreviewStatus, getServerPreviewStatus } from "@/lib/previewExportBridge";

type Preview3DPanelProps = {
  onContinueIn2d: () => void;
  className?: string;
  thumbnail?: boolean;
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
];

export function Preview3DPanel({
  onContinueIn2d,
  className,
  thumbnail,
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

  const status = useSyncExternalStore(subscribePreviewStatus, getPreviewStatus, getServerPreviewStatus);
  const unavailable = status !== "ready";

  const toggleView360 = useCallback(() => {
    onView360Change(!view360);
  }, [onView360Change, view360]);

  return (
    <section data-thumbnail={thumbnail || undefined} inert={thumbnail || undefined}
      data-keep-layer-selection
      className={cn("bb-preview-panel flex min-h-0 flex-col bg-bb-panel", className)}
    >
      <PaneHeader view="3d" title="3D Preview" />

      <div
        className="bb-preview-stage relative min-h-0 flex-1 overflow-hidden"
        style={{ backgroundColor: backdropColor }}
      >
        <PreviewRecovery value={onContinueIn2d}><Preview3DSceneBridge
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
        /></PreviewRecovery>

        <fieldset
          disabled={unavailable}
          hidden={status === "unavailable"}
          className="disabled:pointer-events-none disabled:opacity-40 bb-preview-angles absolute right-3 top-3 z-20 max-w-[calc(100%-1.5rem)]"
        >
          <ViewToggles
            hoodie={selectedModelId === "hoodie"}
            previewView={view360 ? null : previewView}
            onPreviewViewChange={onPreviewViewChange}
          />
        </fieldset>

        <fieldset
          disabled={unavailable}
          className={status === "unavailable" ? "hidden" : "contents disabled:[&_button]:opacity-40 disabled:[&_button]:pointer-events-none"}
        >
          <PreviewControls
            loading={status === "loading"}
            view360={view360}
            onView360Change={toggleView360}
            onResetView={() => onPreviewViewChange("front")}
          />
        </fieldset>
      </div>
    </section>
  );
}

function ViewToggles({
  hoodie,
  previewView,
  onPreviewViewChange,
}: {
  hoodie: boolean;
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
          <PreviewPartIcon view={v.id} hoodie={hoodie} />
          {v.label}
        </button>
      ))}
    </div>
  );
}

function LivePreviewBadge() {
  return (
    <div className="bb-live-badge flex items-center gap-1.5 px-2 text-xs text-bb-muted">
      <span className="relative flex h-2 w-2">
        <span className="bb-pulse-dot absolute inline-flex h-full w-full rounded-full bg-bb-accent opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-bb-accent" />
      </span>
      Live preview
    </div>
  );
}

function PreviewControls({
  loading,
  view360,
  onView360Change,
  onResetView,
}: {
  loading: boolean;
  view360: boolean;
  onView360Change: () => void;
  onResetView: () => void;
}) {
  return (
    <PaneDock label="3D preview controls" className="bb-preview-controls">
      <div className="bb-preview-status flex items-center">
        {loading ? <span role="status" className="px-2 text-xs text-bb-muted">Loading preview…</span> : <LivePreviewBadge />}
        <div className="mx-1 h-5 w-px bg-bb-border" />
      </div>
      <button
        type="button"
        aria-pressed={view360}
        data-tooltip={view360 ? "Stop rotation" : "Rotate the full garment"}
        onClick={onView360Change}
        className="bb-button bb-quiet flex items-center gap-1.5 py-1.5 text-xs"
      >
        <HugeiconsIcon icon={RotateThreeDIcon} className="h-4 w-4" />
        360°
      </button>
      <div className="mx-1 h-5 w-px bg-bb-border" />
      <button
        type="button"
        data-tooltip="Return to the front view"
        onClick={onResetView}
        className="bb-button px-3 py-1 text-xs"
      >
        Reset view
      </button>
    </PaneDock>
  );
}
