"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EditorDesignProvider, useEditorDesign } from "./EditorDesignContext";
import { TopHeader } from "./TopHeader";
import { SewingPatternPanel } from "./sewing-pattern/SewingPatternPanel";
import { Preview3DPanel } from "./preview-3d/Preview3DPanel";
import { DesignSidebar } from "./sidebar/DesignSidebar";
import { DEFAULT_MODEL_ID } from "./modelCatalog";
import {
  DEFAULT_PREVIEW_SCENE,
  normalizePreviewScene,
  type PreviewSceneState,
} from "@/lib/previewSceneSettings";
import {
  createDefaultFabricGradient,
  type FabricGradient,
} from "@/lib/fabricGradient";
import {
  factoryDefaults,
  loadSavedDefaults,
  saveDefaults,
  type SavedEditorDefaults,
} from "@/lib/editorDefaults";
import { runDesignExport } from "@/lib/export/runDesignExport";
import type { TurntableExportOverlayState } from "@/lib/export/turntableExport";
import { TurntableExportOverlay } from "./TurntableExportOverlay";
import { getModelById } from "./modelCatalog";
import { useTheme } from "@/components/theme/ThemeProvider";
import { normalizeHex } from "@/lib/color";
import {
  createUniformPieceColors,
  normalizePieceColors,
  pieceColorsAreUniform,
  type PieceColors,
} from "@/lib/pieceColors";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";
import {
  loadDefaultCustomizePanels,
  mergeCustomizePanels,
} from "@/lib/uvConfigurator/uvCustomizePersistence";

export type ViewMode = "sewing" | "split" | "3d";

const DARK_BACKDROP = "#34373C";
const LIGHT_BACKDROP = "#E8E8EC";
const DARK_BACKDROP_FALLBACK = "#121214";
const LIGHT_BACKDROP_FALLBACK = "#F3F3F5";

export function EditorWorkspace() {
  return (
    <EditorDesignProvider>
      <EditorWorkspaceInner />
    </EditorDesignProvider>
  );
}

function EditorWorkspaceInner() {
  const {
    layers,
    patternSide,
    undo,
    redo,
    canUndo,
    canRedo,
    selectLayer,
    selectedLayerId,
  } = useEditorDesign();

  /** Clicking chrome outside a selected print layer clears focus. */
  const onWorkspacePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!selectedLayerId) return;
      const el = e.target as HTMLElement | null;
      if (!el?.closest) return;
      // Keep selection when interacting with layer chrome / editors / file inputs.
      if (
        el.closest(
          "[data-print-layer], [data-keep-layer-selection], textarea, input, select, button, [role='slider'], [contenteditable='true']",
        )
      ) {
        return;
      }
      selectLayer(null);
    },
    [selectLayer, selectedLayerId],
  );

  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [designTab, setDesignTab] = useState<"design" | "scene">("design");
  const [previewView, setPreviewView] = useState<"front" | "back" | "side">(
    "front",
  );
  const [fabricColor, setFabricColorRaw] = useState("#8B3A3B");
  const [pieceColors, setPieceColorsRaw] = useState<PieceColors>(() =>
    createUniformPieceColors("#8B3A3B"),
  );
  const [colorMode, setColorMode] = useState<"solid" | "gradient">("solid");

  const setFabricColor = useCallback((hex: string) => {
    const normalized = normalizeHex(hex);
    setFabricColorRaw(normalized);
    setPieceColorsRaw(createUniformPieceColors(normalized));
  }, []);

  const setPieceColors = useCallback((colors: PieceColors) => {
    setPieceColorsRaw(colors);
    if (pieceColorsAreUniform(colors)) {
      setFabricColorRaw(colors.front);
    }
  }, []);
  const [fabricGradient, setFabricGradient] = useState<FabricGradient>(() =>
    createDefaultFabricGradient("#8B3A3B"),
  );
  const [uvPanelSeed, setUvPanelSeed] = useState<CustomizePanel[] | null>(null);
  const [uvCustomizeSaved, setUvCustomizeSaved] = useState<
    CustomizePanel[] | null
  >(null);

  useEffect(() => {
    void loadDefaultCustomizePanels().then(setUvPanelSeed);
  }, []);

  const uvCustomizePanels = useMemo(() => {
    if (!uvPanelSeed) return null;
    return mergeCustomizePanels(
      uvPanelSeed,
      uvCustomizeSaved,
      pieceColors,
      colorMode,
      fabricGradient,
    );
  }, [
    uvPanelSeed,
    uvCustomizeSaved,
    pieceColors,
    colorMode,
    fabricGradient,
  ]);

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
  const [labelColor, setLabelColor] = useState("#FFFFFF");
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_MODEL_ID);
  const [previewScene, setPreviewScene] = useState<PreviewSceneState>(
    DEFAULT_PREVIEW_SCENE,
  );
  const [view360, setView360] = useState(false);
  const { theme } = useTheme();

  useEffect(() => {
    setBackdropColor((current) => {
      const normalized = current.toUpperCase();
      if (theme === "light") {
        if (
          normalized === DARK_BACKDROP.toUpperCase() ||
          normalized === DARK_BACKDROP_FALLBACK.toUpperCase()
        ) {
          return LIGHT_BACKDROP;
        }
        return current;
      }
      if (
        normalized === LIGHT_BACKDROP.toUpperCase() ||
        normalized === LIGHT_BACKDROP_FALLBACK.toUpperCase()
      ) {
        return DARK_BACKDROP;
      }
      return current;
    });
  }, [theme]);

  const patchPreviewScene = useCallback((partial: Partial<PreviewSceneState>) => {
    setPreviewScene((scene) => ({ ...scene, ...partial }));
  }, []);

  const setView360Synced = useCallback(
    (value: boolean) => {
      setView360(value);
      patchPreviewScene({ autoRotate3d: value });
    },
    [patchPreviewScene],
  );

  const setPatternMarkings = useCallback(
    (patternMarkings: boolean) => {
      patchPreviewScene({ patternMarkings });
    },
    [patchPreviewScene],
  );

  const applyDefaults = useCallback((d: SavedEditorDefaults) => {
    setFabricColorRaw(d.fabricColor);
    setPieceColorsRaw(normalizePieceColors(d.pieceColors, d.fabricColor));
    setColorMode(d.colorMode);
    setFabricGradient(d.fabricGradient);
    setBackdropColor(d.backdropColor);
    setBackdropBrightness(d.backdropBrightness);
    setBackdropContrast(d.backdropContrast);
    setStudioBackdrop(d.studioBackdrop);
    setLabelColor(d.labelColor);
    setPreviewScene(normalizePreviewScene(d.previewScene));
    setView360Synced(d.previewScene.autoRotate3d);
    if (d.uvCustomizePanels?.length) {
      setUvCustomizeSaved(d.uvCustomizePanels);
    }
  }, [setView360Synced]);

  const onSaveDefaults = useCallback(() => {
    saveDefaults({
      fabricColor,
      pieceColors,
      colorMode,
      fabricGradient,
      backdropColor,
      backdropBrightness,
      backdropContrast,
      studioBackdrop,
      hangerColor: "#F5F5F5",
      showHanger: false,
      labelColor,
      previewScene,
      uvCustomizePanels: uvCustomizePanels ?? undefined,
    });
  }, [
    fabricColor,
    pieceColors,
    colorMode,
    fabricGradient,
    backdropColor,
    backdropBrightness,
    backdropContrast,
    studioBackdrop,
    labelColor,
    previewScene,
    uvCustomizePanels,
  ]);

  const onRestoreDefaults = useCallback(() => {
    const saved = loadSavedDefaults();
    if (saved) applyDefaults(saved);
  }, [applyDefaults]);

  const onRestoreFactory = useCallback(() => {
    applyDefaults(factoryDefaults());
  }, [applyDefaults]);

  const onExport = useCallback(
    async (exportId: string) => {
      const model = getModelById(selectedModelId);
      try {
        await runDesignExport(
          exportId,
          {
            modelName: model?.name ?? "Garment",
            layers,
            patternSide,
            fabricColor,
            pieceColors,
            colorMode,
            fabricGradient,
          },
          {
            setView360: setView360Synced,
            setTurntableOverlay: setTurntableOverlay,
          },
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Export failed.";
        window.alert(message);
      }
    },
    [
      selectedModelId,
      layers,
      patternSide,
      fabricColor,
      pieceColors,
      colorMode,
      fabricGradient,
      setView360Synced,
    ],
  );

  const [turntableOverlay, setTurntableOverlay] =
    useState<TurntableExportOverlayState | null>(null);

  const showSewing = viewMode === "sewing" || viewMode === "split";
  const show3d = viewMode === "3d" || viewMode === "split";

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden bg-bb-bg text-bb-text"
      onPointerDown={onWorkspacePointerDown}
    >
      <TurntableExportOverlay state={turntableOverlay} />
      <TopHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        selectedModelId={selectedModelId}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        saveDisabled
        onExport={onExport}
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
              fabricColor={fabricColor}
              pieceColors={pieceColors}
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
              pieceColors={pieceColors}
              colorMode={colorMode}
              fabricGradient={fabricGradient}
              backdropColor={
                studioBackdrop
                  ? backdropColor
                  : theme === "light"
                    ? LIGHT_BACKDROP_FALLBACK
                    : DARK_BACKDROP_FALLBACK
              }
              backdropBrightness={backdropBrightness}
              backdropContrast={backdropContrast}
              studioBackdrop={studioBackdrop}
              labelColor={labelColor}
              selectedModelId={selectedModelId}
              onModelChange={setSelectedModelId}
              previewScene={previewScene}
              view360={view360}
              onView360Change={setView360Synced}
              uvCustomizePanels={uvCustomizePanels}
            />
          )}
          <DesignSidebar
            className="w-[332px] shrink-0"
            activeTab={designTab}
            onTabChange={setDesignTab}
            fabricColor={fabricColor}
            onFabricColorChange={setFabricColor}
            pieceColors={pieceColors}
            onPieceColorsChange={setPieceColors}
            colorMode={colorMode}
            onColorModeChange={handleColorModeChange}
            fabricGradient={fabricGradient}
            onFabricGradientChange={setFabricGradient}
            backdropColor={backdropColor}
            onBackdropColorChange={setBackdropColor}
            studioBackdrop={studioBackdrop}
            onStudioBackdropChange={setStudioBackdrop}
            previewScene={previewScene}
            onPreviewScenePatch={patchPreviewScene}
            view360={view360}
            onView360Change={setView360Synced}
            onSaveDefaults={onSaveDefaults}
            onRestoreDefaults={onRestoreDefaults}
            onRestoreFactory={onRestoreFactory}
          />
        </div>
      </div>
    </div>
  );
}