"use client";

import { Activity, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { GarmentPreviewView } from "@/lib/garmentPreview";
import type { PlaceAtPreset } from "@/lib/placeAtPresets";
import { EditorDesignProvider, useEditorDesign } from "./EditorDesignContext";
import { TopHeader } from "./TopHeader";
import { WorkspaceStage } from "./WorkspaceStage";
import { SewingPatternPanel } from "./sewing-pattern/SewingPatternPanel";
import { Preview3DPanel } from "./preview-3d/Preview3DPanel";
import { DesignSidebar, type EditorTool } from "./sidebar/DesignSidebar";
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
  createDefaultPieceColors,
  normalizePieceColors,
  pieceColorsAreUniform,
  type PieceColors,
} from "@/lib/pieceColors";
import { DEFAULT_FABRIC_COLOR } from "@/lib/kitFabricColors";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";
import {
  loadDefaultCustomizePanels,
  mergeCustomizePanels,
} from "@/lib/uvConfigurator/uvCustomizePersistence";

export type ViewMode = "sewing" | "split" | "3d";

const DARK_BACKDROP = "#191a1c";
const LIGHT_BACKDROP = "#f6f6f6";
const DARK_BACKDROP_FALLBACK = "#121214";
const LIGHT_BACKDROP_FALLBACK = "#f6f6f6";

/** Colours the theme toggle is allowed to swap (defaults + prior defaults). */
const THEME_LINKED_BACKDROPS = new Set(
  [
    DARK_BACKDROP,
    LIGHT_BACKDROP,
    DARK_BACKDROP_FALLBACK,
    LIGHT_BACKDROP_FALLBACK,
    "#34373C",
  ].map((hex) => normalizeHex(hex).toUpperCase()),
);

function backdropForTheme(theme: "light" | "dark") {
  return theme === "light" ? LIGHT_BACKDROP : DARK_BACKDROP;
}

function isThemeLinkedBackdrop(hex: string) {
  return THEME_LINKED_BACKDROPS.has(normalizeHex(hex).toUpperCase());
}

// Compact layouts share the stage with a collapsible inspector.
const compactQuery = "(max-width: 699px), (max-width: 959px) and (max-height: 639px)";

function subscribeToLayout(notify: () => void) {
  const query = window.matchMedia(compactQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function isCompactLayout() {
  return window.matchMedia(compactQuery).matches;
}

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
    selectedLayer,
    setActivePieceId,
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

  const [focusLayerRequest, setFocusLayerRequest] = useState<{ id: string; token: number; onlyIfZoomed?: boolean } | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [activeTool, setActiveTool] = useState<EditorTool>("color");
  const [collapsed, setCollapsed] = useState(false);
  const [lastSelection, setLastSelection] = useState(selectedLayerId);
  // Follow canvas and layer-list selections once. Users can then inspect other tools.
  if (lastSelection !== selectedLayerId) {
    setLastSelection(selectedLayerId);
    if (selectedLayer) {
      setActiveTool(selectedLayer.type === "text" ? "text" : "image");
      setCollapsed(false);
    }
  }
  const compact = useSyncExternalStore(subscribeToLayout, isCompactLayout, () => false);
  const [toolsOpen, setToolsOpen] = useState(false);

  // Safari can resize only the visual viewport while the keyboard is open.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const syncKeyboard = () => {
      const keyboard = viewport.scale === 1 && window.innerHeight - viewport.height > 100;
      root.toggleAttribute("data-keyboard", keyboard);
      if (keyboard) {
        root.style.setProperty("--editor-height", viewport.height + "px");
        root.style.setProperty("--editor-offset", viewport.offsetTop + "px");
      } else {
        root.style.removeProperty("--editor-height");
        root.style.removeProperty("--editor-offset");
      }
    };
    syncKeyboard();
    viewport.addEventListener("resize", syncKeyboard);
    viewport.addEventListener("scroll", syncKeyboard);
    return () => {
      viewport.removeEventListener("resize", syncKeyboard);
      viewport.removeEventListener("scroll", syncKeyboard);
      root.removeAttribute("data-keyboard");
      root.style.removeProperty("--editor-height");
      root.style.removeProperty("--editor-offset");
    };
  }, []);

  // On a phone, keep one full canvas beside the tools. Closing them restores Split.
  const editingArtwork = activeTool === "text" || activeTool === "image";
  const toolsView = editingArtwork ? "sewing" : "3d";
  const expanded = compact ? toolsOpen : !collapsed;
  const visibleMode = compact && toolsOpen && viewMode === "split" ? toolsView : viewMode;

  function changeView(mode: ViewMode) {
    setViewMode(mode);
    if (mode === "split") setToolsOpen(false);
  }

  function closeTools() {
    if (compact) setToolsOpen(false);
    else setCollapsed(true);
  }

  function changeTool(tool: EditorTool) {
    setActiveTool(tool);
    if (compact) {
      setToolsOpen(true);
      if (tool === "scene" && viewMode === "sewing") setViewMode("3d");
      if ((tool === "text" || tool === "image") && viewMode === "3d") setViewMode("sewing");
    } else {
      setCollapsed(false);
    }
  }

  const [previewView, setPreviewView] = useState<GarmentPreviewView>("front");
  const [resetToken, setResetToken] = useState(0);
  const [fabricColor, setFabricColorRaw] = useState(DEFAULT_FABRIC_COLOR);
  const [pieceColors, setPieceColorsRaw] = useState<PieceColors>(() =>
    createDefaultPieceColors(DEFAULT_FABRIC_COLOR),
  );
  const [colorMode, setColorMode] = useState<"solid" | "gradient">("solid");

  const setPieceColors = useCallback((colors: PieceColors) => {
    setPieceColorsRaw(colors);
    if (pieceColorsAreUniform(colors)) {
      setFabricColorRaw(colors.front);
    }
  }, []);
  const [fabricGradient, setFabricGradient] = useState<FabricGradient>(() =>
    createDefaultFabricGradient(DEFAULT_FABRIC_COLOR),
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

  const handleColorModeChange = useCallback((mode: "solid" | "gradient") => {
    setColorMode(mode);
  }, []);

  const [customBackdrop, setCustomBackdrop] = useState(DARK_BACKDROP);
  /** When true, theme toggles drive the studio backdrop colour. */
  const [backdropFollowsTheme, setBackdropFollowsTheme] = useState(true);
  const [backdropBrightness, setBackdropBrightness] = useState(1);
  const [backdropContrast, setBackdropContrast] = useState(1);
  const [studioBackdrop, setStudioBackdrop] = useState(true);
  const [labelColor, setLabelColor] = useState("#FFFFFF");
  const selectedModelId = DEFAULT_MODEL_ID;
  const [previewScene, setPreviewScene] = useState<PreviewSceneState>(
    DEFAULT_PREVIEW_SCENE,
  );
  const [view360, setView360] = useState(false);
  const { theme } = useTheme();

  const backdropColor = backdropFollowsTheme ? backdropForTheme(theme) : customBackdrop;

  const onBackdropColorChange = useCallback((color: string) => {
    setBackdropFollowsTheme(false);
    setCustomBackdrop(normalizeHex(color));
  }, []);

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

  const selectPreviewView = (view: GarmentPreviewView) => {
    if (view360) setView360Synced(false);
    setPreviewView(view);
    // Reframe even when the user manually orbited away from the selected side.
    setResetToken(token => token + 1);
  };

  const onPresetApplied = (pieceId: PlaceAtPreset["pieceId"]) => {
    if (selectedLayerId) {
      setFocusLayerRequest(previous => ({
        id: selectedLayerId,
        token: (previous?.token ?? 0) + 1,
        onlyIfZoomed: true,
      }));
    }
    setActivePieceId(pieceId);
    if (compact) {
      setViewMode("3d");
      setToolsOpen(false);
    }
    selectPreviewView(pieceId === "sleeve-left" ? "left" : pieceId === "sleeve-right" ? "right" : pieceId);
  };

  const setPatternMarkings = useCallback(
    (patternMarkings: boolean) => {
      patchPreviewScene({ patternMarkings });
    },
    [patchPreviewScene],
  );

  const applyDefaults = useCallback(
    (d: SavedEditorDefaults) => {
      setFabricColorRaw(d.fabricColor);
      setPieceColorsRaw(normalizePieceColors(d.pieceColors, d.fabricColor));
      setColorMode(d.colorMode);
      setFabricGradient(d.fabricGradient);
      const linked = isThemeLinkedBackdrop(d.backdropColor);
      setBackdropFollowsTheme(linked);
      setCustomBackdrop(normalizeHex(d.backdropColor));
      setBackdropBrightness(d.backdropBrightness);
      setBackdropContrast(d.backdropContrast);
      setStudioBackdrop(d.studioBackdrop);
      setLabelColor(d.labelColor);
      setPreviewScene(normalizePreviewScene(d.previewScene));
      setView360Synced(d.previewScene.autoRotate3d);
      if (d.uvCustomizePanels?.length) {
        setUvCustomizeSaved(d.uvCustomizePanels);
      }
    },
    [setView360Synced],
  );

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

  const [turntableOverlay, setTurntableOverlay] =
    useState<TurntableExportOverlayState | null>(null);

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

  const showSewing = visibleMode === "sewing" || visibleMode === "split";
  const show3d = visibleMode === "3d" || visibleMode === "split";

  return (
    <div
      className="bb-editor flex min-h-0 flex-col overflow-hidden bg-bb-bg text-bb-text"
      data-compact={compact || undefined}
      data-tools-open={expanded || undefined}
      onPointerDown={onWorkspacePointerDown}
    >
      <TurntableExportOverlay state={turntableOverlay} />
      <TopHeader
        viewMode={visibleMode}
        onViewModeChange={changeView}
        selectedModelId={selectedModelId}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        saveDisabled
        onExport={onExport}
      />
      <div className="bb-workspace">
        <DesignSidebar
          onLayerSelect={layer => {
            setActivePieceId(layer.pieceId);
            selectPreviewView(layer.pieceId === "sleeve-left" ? "left" : layer.pieceId === "sleeve-right" ? "right" : layer.pieceId === "back" ? "back" : "front");
            if (viewMode === "3d") setViewMode("split");
            setFocusLayerRequest(previous => ({ id: layer.id, token: (previous?.token ?? 0) + 1 }));
          }}
          onPresetApplied={onPresetApplied}
          className="bb-inspector"
          open={expanded}
          onClose={closeTools}
          activeTool={activeTool}
          onToolChange={changeTool}
          pieceColors={pieceColors}
          onPieceColorsChange={setPieceColors}
          colorMode={colorMode}
          onColorModeChange={handleColorModeChange}
          fabricGradient={fabricGradient}
          onFabricGradientChange={setFabricGradient}
          backdropColor={backdropColor}
          onBackdropColorChange={onBackdropColorChange}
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
        <WorkspaceStage mode={visibleMode}>
          {/* Keep the pattern tool, units and viewport when a phone switches to 3D. */}
          <Activity mode={showSewing ? "visible" : "hidden"}>
            <SewingPatternPanel
              focusLayerRequest={focusLayerRequest}
              className="min-w-0 flex-1"
              fabricColor={fabricColor}
              pieceColors={pieceColors}
              colorMode={colorMode}
              fabricGradient={fabricGradient}
              patternMarkings={previewScene.patternMarkings}
              onPatternMarkingsChange={setPatternMarkings}
            />
          </Activity>
          {show3d && (
            <Preview3DPanel
              className="min-w-0 flex-1"
              previewView={previewView}
              resetToken={resetToken}
              onPreviewViewChange={selectPreviewView}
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
              previewScene={previewScene}
              view360={view360}
              onView360Change={setView360Synced}
              uvCustomizePanels={uvCustomizePanels}
            />
          )}
        </WorkspaceStage>
      </div>
    </div>
  );
}