"use client";

import { useCallback, useState } from "react";
import { TopHeader } from "./TopHeader";
import { SewingPatternPanel } from "./sewing-pattern/SewingPatternPanel";
import { Preview3DPanel } from "./preview-3d/Preview3DPanel";
import { DesignSidebar } from "./sidebar/DesignSidebar";
import { DEFAULT_MODEL_ID } from "./modelCatalog";
import {
  DEFAULT_PREVIEW_SCENE,
  type PreviewSceneState,
} from "@/lib/previewSceneSettings";
import {
  createDefaultFabricGradient,
  type FabricGradient,
} from "@/lib/fabricGradient";

export type ViewMode = "sewing" | "split" | "3d";

export function EditorWorkspace() {
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [designTab, setDesignTab] = useState<"design" | "scene">("design");
  const [patternSide, setPatternSide] = useState<"outside" | "inside">("outside");
  const [previewView, setPreviewView] = useState<"front" | "back" | "side">(
    "front",
  );
  const [fabricColor, setFabricColor] = useState("#8B3A3B");
  const [colorMode, setColorMode] = useState<"solid" | "gradient">("solid");
  const [fabricGradient, setFabricGradient] = useState<FabricGradient>(() =>
    createDefaultFabricGradient("#8B3A3B"),
  );

  const handleColorModeChange = useCallback(
    (mode: "solid" | "gradient") => {
      setColorMode(mode);
      if (mode === "gradient") {
        setFabricGradient(createDefaultFabricGradient(fabricColor));
      }
    },
    [fabricColor],
  );

  const [backdropColor, setBackdropColor] = useState("#34373C");
  const [backdropBrightness, setBackdropBrightness] = useState(1);
  const [backdropContrast, setBackdropContrast] = useState(1);
  const [studioBackdrop, setStudioBackdrop] = useState(true);
  const [hangerColor, setHangerColor] = useState("#F5F5F5");
  const [showHanger, setShowHanger] = useState(true);
  const [labelColor, setLabelColor] = useState("#FFFFFF");
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_MODEL_ID);
  const [previewScene, setPreviewScene] = useState<PreviewSceneState>(
    DEFAULT_PREVIEW_SCENE,
  );
  const [view360, setView360] = useState(false);

  const patchPreviewScene = useCallback((partial: Partial<PreviewSceneState>) => {
    setPreviewScene((scene) => ({ ...scene, ...partial }));
  }, []);

  const setView360Synced = useCallback((value: boolean) => {
    setView360(value);
    patchPreviewScene({ autoRotate3d: value });
  }, [patchPreviewScene]);

  const setPatternMarkings = useCallback(
    (patternMarkings: boolean) => {
      patchPreviewScene({ patternMarkings });
    },
    [patchPreviewScene],
  );

  const showSewing = viewMode === "sewing" || viewMode === "split";
  const show3d = viewMode === "3d" || viewMode === "split";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-bb-bg text-bb-text">
      <TopHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        selectedModelId={selectedModelId}
      />
      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <div className="flex h-full min-h-0 min-w-[1260px]">
          {showSewing && (
            <SewingPatternPanel
              className={
                viewMode === "sewing"
                  ? "min-w-0 flex-1"
                  : "min-w-0 w-[44%] max-w-[54%] shrink-0 border-r border-bb-border"
              }
              patternSide={patternSide}
              onPatternSideChange={setPatternSide}
              fabricColor={fabricColor}
              colorMode={colorMode}
              fabricGradient={fabricGradient}
              patternMarkings={previewScene.patternMarkings}
              onPatternMarkingsChange={setPatternMarkings}
            />
          )}
          {show3d && (
            <Preview3DPanel
              className={
                viewMode === "3d"
                  ? "min-w-0 flex-1"
                  : "min-w-0 flex-1 border-r border-bb-border"
              }
              previewView={previewView}
              onPreviewViewChange={setPreviewView}
              fabricColor={fabricColor}
              colorMode={colorMode}
              fabricGradient={fabricGradient}
              backdropColor={studioBackdrop ? backdropColor : "#121214"}
              backdropBrightness={backdropBrightness}
              backdropContrast={backdropContrast}
              studioBackdrop={studioBackdrop}
              hangerColor={hangerColor}
              labelColor={labelColor}
              showHanger={showHanger}
              onShowHangerChange={setShowHanger}
              selectedModelId={selectedModelId}
              onModelChange={setSelectedModelId}
              previewScene={previewScene}
              view360={view360}
              onView360Change={setView360Synced}
            />
          )}
          <DesignSidebar
            className="w-[332px] shrink-0"
            activeTab={designTab}
            onTabChange={setDesignTab}
            fabricColor={fabricColor}
            onFabricColorChange={setFabricColor}
            colorMode={colorMode}
            onColorModeChange={handleColorModeChange}
            fabricGradient={fabricGradient}
            onFabricGradientChange={setFabricGradient}
            backdropColor={backdropColor}
            onBackdropColorChange={setBackdropColor}
            backdropBrightness={backdropBrightness}
            onBackdropBrightnessChange={setBackdropBrightness}
            backdropContrast={backdropContrast}
            onBackdropContrastChange={setBackdropContrast}
            studioBackdrop={studioBackdrop}
            onStudioBackdropChange={setStudioBackdrop}
            hangerColor={hangerColor}
            onHangerColorChange={setHangerColor}
            showHanger={showHanger}
            onShowHangerChange={setShowHanger}
            labelColor={labelColor}
            onLabelColorChange={setLabelColor}
            previewScene={previewScene}
            onPreviewScenePatch={patchPreviewScene}
            view360={view360}
            onView360Change={setView360Synced}
          />
        </div>
      </div>
    </div>
  );
}