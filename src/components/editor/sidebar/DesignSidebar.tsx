"use client";

import { useEditorDesign } from "../EditorDesignContext";
import { useRef, useLayoutEffect } from "react";
import { cn } from "@/lib/cn";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import type { PlaceAtPreset } from "@/lib/placeAtPresets";
import { TransformSection } from "./TransformSection";
import { LayersSection } from "./LayersSection";
import { FabricSection } from "./FabricSection";
import { AppearanceSection } from "./AppearanceSection";
import { SceneTabContent } from "./scene/SceneTabContent";

type DesignSidebarProps = {
  onPresetApplied: (pieceId: PlaceAtPreset["pieceId"]) => void;
  className?: string;
  activeTab: "design" | "scene";
  onTabChange: (tab: "design" | "scene") => void;
  fabricColor: string;
  onFabricColorChange: (color: string) => void;
  pieceColors: PieceColors;
  onPieceColorsChange: (colors: PieceColors) => void;
  colorMode: "solid" | "gradient";
  onColorModeChange: (mode: "solid" | "gradient") => void;
  fabricGradient: FabricGradient;
  onFabricGradientChange: (gradient: FabricGradient) => void;
  backdropColor: string;
  onBackdropColorChange: (color: string) => void;
  studioBackdrop: boolean;
  onStudioBackdropChange: (v: boolean) => void;
  previewScene: PreviewSceneState;
  onPreviewScenePatch: (partial: Partial<PreviewSceneState>) => void;
  view360: boolean;
  onView360Change: (value: boolean) => void;
  onSaveDefaults: () => void;
  onRestoreDefaults: () => void;
  onRestoreFactory: () => void;
};

export function DesignSidebar({
  onPresetApplied,
  className,
  activeTab,
  onTabChange,
  fabricColor,
  onFabricColorChange,
  pieceColors,
  onPieceColorsChange,
  colorMode,
  onColorModeChange,
  fabricGradient,
  onFabricGradientChange,
  backdropColor,
  onBackdropColorChange,
  studioBackdrop,
  onStudioBackdropChange,
  previewScene,
  onPreviewScenePatch,
  view360,
  onView360Change,
  onSaveDefaults,
  onRestoreDefaults,
  onRestoreFactory,
}: DesignSidebarProps) {
  const {selectedLayerId, layers, selectLayer} = useEditorDesign();
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { scroll.current?.scrollTo(0, 0); }, [activeTab, selectedLayerId]);
  return (
    <aside data-keep-layer-selection
      className={cn(
        "flex min-h-0 flex-col border-l border-bb-border bg-bb-panel",
        className,
      )}
    >
      <div className="flex shrink-0 border-b border-bb-border">
        {(["design", "scene"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onTabChange(tab)}
            className={cn(
              "relative flex-1 py-3 text-center text-[14px] font-medium capitalize",
              activeTab === tab
                ? "text-bb-text"
                : "text-bb-muted hover:text-bb-text",
            )}
          >
            {tab}
            {activeTab === tab && (
              <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-bb-accent" />
            )}
          </button>
        ))}
      </div>

      <div ref={scroll} className="bb-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {activeTab === "design" ? (
          <div className="flex flex-col gap-4">
            {selectedLayerId && <button type="button" onClick={() => selectLayer(null)} className="text-left text-xs text-bb-muted hover:text-bb-text">← Back to fabric</button>}
            <TransformSection key={selectedLayerId} onPresetApplied={onPresetApplied} />
            {selectedLayerId && <LayersSection />}
            <div hidden={!!selectedLayerId}>
            <FabricSection
              fabricColor={fabricColor}
              onFabricColorChange={onFabricColorChange}
              pieceColors={pieceColors}
              onPieceColorsChange={onPieceColorsChange}
              colorMode={colorMode}
              onColorModeChange={onColorModeChange}
              fabricGradient={fabricGradient}
              onFabricGradientChange={onFabricGradientChange}
            />
            <AppearanceSection
              scene={previewScene}
              onPatch={onPreviewScenePatch}
            />
            </div>
            {!selectedLayerId && layers.length > 0 && <LayersSection />}
          </div>
        ) : (
          <SceneTabContent
            scene={previewScene}
            onPatch={onPreviewScenePatch}
            backdropColor={backdropColor}
            onBackdropColorChange={onBackdropColorChange}
            studioBackdrop={studioBackdrop}
            onStudioBackdropChange={onStudioBackdropChange}
            view360={view360}
            onView360Change={onView360Change}
            onSaveDefaults={onSaveDefaults}
            onRestoreDefaults={onRestoreDefaults}
            onRestoreFactory={onRestoreFactory}
          />
        )}
      </div>
    </aside>
  );
}
