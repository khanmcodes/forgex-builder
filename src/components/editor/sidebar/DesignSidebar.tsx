"use client";

import { cn } from "@/lib/cn";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";
import type { FabricGradient } from "@/lib/fabricGradient";
import { ArtworkSection } from "./ArtworkSection";
import { TransformSection } from "./TransformSection";
import { LayersSection } from "./LayersSection";
import { FabricSection } from "./FabricSection";
import { AppearanceSection } from "./AppearanceSection";
import { SceneTabContent } from "./scene/SceneTabContent";

type DesignSidebarProps = {
  className?: string;
  activeTab: "design" | "scene";
  onTabChange: (tab: "design" | "scene") => void;
  fabricColor: string;
  onFabricColorChange: (color: string) => void;
  colorMode: "solid" | "gradient";
  onColorModeChange: (mode: "solid" | "gradient") => void;
  fabricGradient: FabricGradient;
  onFabricGradientChange: (gradient: FabricGradient) => void;
  backdropColor: string;
  onBackdropColorChange: (color: string) => void;
  backdropBrightness: number;
  onBackdropBrightnessChange: (n: number) => void;
  backdropContrast: number;
  onBackdropContrastChange: (n: number) => void;
  studioBackdrop: boolean;
  onStudioBackdropChange: (v: boolean) => void;
  hangerColor: string;
  onHangerColorChange: (color: string) => void;
  showHanger: boolean;
  onShowHangerChange: (v: boolean) => void;
  labelColor: string;
  onLabelColorChange: (color: string) => void;
  previewScene: PreviewSceneState;
  onPreviewScenePatch: (partial: Partial<PreviewSceneState>) => void;
  view360: boolean;
  onView360Change: (value: boolean) => void;
  onSaveDefaults: () => void;
  onRestoreDefaults: () => void;
  onRestoreFactory: () => void;
};

export function DesignSidebar({
  className,
  activeTab,
  onTabChange,
  fabricColor,
  onFabricColorChange,
  colorMode,
  onColorModeChange,
  fabricGradient,
  onFabricGradientChange,
  backdropColor,
  onBackdropColorChange,
  backdropBrightness,
  onBackdropBrightnessChange,
  backdropContrast,
  onBackdropContrastChange,
  studioBackdrop,
  onStudioBackdropChange,
  hangerColor,
  onHangerColorChange,
  showHanger,
  onShowHangerChange,
  labelColor,
  onLabelColorChange,
  previewScene,
  onPreviewScenePatch,
  view360,
  onView360Change,
  onSaveDefaults,
  onRestoreDefaults,
  onRestoreFactory,
}: DesignSidebarProps) {
  return (
    <aside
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
                ? "text-white"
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

      <div className="bb-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {activeTab === "design" ? (
          <div className="flex flex-col gap-4">
            <ArtworkSection />
            <TransformSection />
            <LayersSection />
            <FabricSection
              fabricColor={fabricColor}
              onFabricColorChange={onFabricColorChange}
              colorMode={colorMode}
              onColorModeChange={onColorModeChange}
              fabricGradient={fabricGradient}
              onFabricGradientChange={onFabricGradientChange}
              wash={previewScene.wash}
              onWashChange={(wash) => onPreviewScenePatch({ wash })}
              washStrength={previewScene.washStrength}
              onWashStrengthChange={(washStrength) =>
                onPreviewScenePatch({ washStrength })
              }
              washSpotSize={previewScene.washSpotSize}
              onWashSpotSizeChange={(washSpotSize) =>
                onPreviewScenePatch({ washSpotSize })
              }
              washPrintsToo={previewScene.washPrintsToo}
              onWashPrintsTooChange={(washPrintsToo) =>
                onPreviewScenePatch({ washPrintsToo })
              }
            />
            <AppearanceSection
              scene={previewScene}
              onPatch={onPreviewScenePatch}
            />
          </div>
        ) : (
          <SceneTabContent
            scene={previewScene}
            onPatch={onPreviewScenePatch}
            backdropColor={backdropColor}
            onBackdropColorChange={onBackdropColorChange}
            backdropBrightness={backdropBrightness}
            onBackdropBrightnessChange={onBackdropBrightnessChange}
            backdropContrast={backdropContrast}
            onBackdropContrastChange={onBackdropContrastChange}
            studioBackdrop={studioBackdrop}
            onStudioBackdropChange={onStudioBackdropChange}
            hangerColor={hangerColor}
            onHangerColorChange={onHangerColorChange}
            showHanger={showHanger}
            onShowHangerChange={onShowHangerChange}
            labelColor={labelColor}
            onLabelColorChange={onLabelColorChange}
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