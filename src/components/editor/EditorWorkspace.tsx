"use client";

import { useState } from "react";
import { TopHeader } from "./TopHeader";
import { SewingPatternPanel } from "./sewing-pattern/SewingPatternPanel";
import { Preview3DPanel } from "./preview-3d/Preview3DPanel";
import { DesignSidebar } from "./sidebar/DesignSidebar";
import { DEFAULT_MODEL_ID } from "./modelCatalog";

export type ViewMode = "sewing" | "split" | "3d";

export function EditorWorkspace() {
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [designTab, setDesignTab] = useState<"design" | "scene">("design");
  const [patternSide, setPatternSide] = useState<"outside" | "inside">("outside");
  const [previewView, setPreviewView] = useState<"front" | "back" | "side">(
    "front",
  );
  const [fabricColor, setFabricColor] = useState("#E8762A");
  const [colorMode, setColorMode] = useState<"solid" | "gradient">("solid");

  const [backdropColor, setBackdropColor] = useState("#34373C");
  const [backdropBrightness, setBackdropBrightness] = useState(1);
  const [backdropContrast, setBackdropContrast] = useState(1);
  const [studioBackdrop, setStudioBackdrop] = useState(true);
  const [hangerColor, setHangerColor] = useState("#F5F5F5");
  const [showHanger, setShowHanger] = useState(true);
  const [labelColor, setLabelColor] = useState("#FFFFFF");
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_MODEL_ID);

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
            backdropColor={studioBackdrop ? backdropColor : "#121214"}
            backdropBrightness={backdropBrightness}
            backdropContrast={backdropContrast}
            hangerColor={hangerColor}
            showHanger={showHanger}
            onShowHangerChange={setShowHanger}
            selectedModelId={selectedModelId}
            onModelChange={setSelectedModelId}
          />
        )}
        <DesignSidebar
          className="w-[332px] shrink-0"
          activeTab={designTab}
          onTabChange={setDesignTab}
          fabricColor={fabricColor}
          onFabricColorChange={setFabricColor}
          colorMode={colorMode}
          onColorModeChange={setColorMode}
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
        />
        </div>
      </div>
    </div>
  );
}