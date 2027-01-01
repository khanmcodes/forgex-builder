"use client";

import { Activity, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { TriangleAlert, Layers, PanelLeftClose } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { layerTitle } from "@/lib/designDocument";
import { needsStitchReview } from "./sewing-pattern/printBounds";
import type { GarmentPreviewView } from "@/lib/garmentPreview";
import type { PlaceAtPreset } from "@/lib/placeAtPresets";
import { EditorDesignProvider, useEditorDesign } from "./EditorDesignContext";
import { LayersSection } from "./sidebar/LayersSection";
import { TopHeader } from "./TopHeader";
import { WorkspaceStage } from "./WorkspaceStage";
import { SewingPatternPanel } from "./sewing-pattern/SewingPatternPanel";
import { Preview3DPanel } from "./preview-3d/Preview3DPanel";
import { SidebarResizer } from "./sidebar/SidebarResizer";
import { DesignSidebar, type EditorTool } from "./sidebar/DesignSidebar";
import { usePatternUnit, useSelectedModel } from "./editorPreferences";
import { AVAILABLE_MODELS, DEFAULT_MODEL_ID } from "./modelCatalog";
import { DEFAULT_PREVIEW_SCENE } from "@/lib/previewSceneSettings";
import { subscribePreviewStatus, getPreviewStatus, getServerPreviewStatus } from "@/lib/previewExportBridge";
import { runDesignExport } from "@/lib/export/runDesignExport";
import type { TurntableExportOverlayState } from "@/lib/export/turntableExport";
import { TurntableExportOverlay } from "./TurntableExportOverlay";
import { getModelById } from "./modelCatalog";
import { useTheme } from "@/components/theme/ThemeProvider";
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

function backdropForTheme(theme: "light" | "dark") {
  return theme === "light" ? LIGHT_BACKDROP : DARK_BACKDROP;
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
  const [selectedModelId, setSelectedModelId] = useSelectedModel();
  // Keep each design and undo stack alive, but mount only one WebGL scene.
  return AVAILABLE_MODELS.map(({ id }) => (
    <EditorDesignProvider key={id} modelId={id} active={selectedModelId === id}>
      {selectedModelId === id && <EditorWorkspaceInner selectedModelId={id} onModelChange={setSelectedModelId} />}
    </EditorDesignProvider>
  ));
}

function viewForPiece(id: string): GarmentPreviewView {
  if (id === "hood-left" || id === "hood-right") return "back";
  if (id.endsWith("left")) return "left";
  if (id.endsWith("right")) return "right";
  return id.endsWith("back") ? "back" : "front";
}

function EditorWorkspaceInner({ selectedModelId, onModelChange }: {
  selectedModelId: string;
  onModelChange: (id: string) => void;
}) {
  const {
    layers,
    appearance,
    updateAppearance,
    saveStatus,
    saveDraft,
    clearDesign,
    imageImportStatus,
    clearImageImportStatus,
    patternSide,
    undo,
    redo,
    canUndo,
    canRedo,
    selectLayer,
    selectedLayerId,
    acceptClipping,
    patternPieces,
    layerSelectionToken,
    pieceSelectionToken,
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

  const [fitRequest, setFitRequest] = useState(0);
  const [focusLayerRequest, setFocusLayerRequest] = useState<{ id: string; token: number; onlyIfZoomed?: boolean } | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [activeTool, setActiveTool] = useState<EditorTool>(selectedLayer?.type === "text" ? "text" : selectedLayer?.type === "image" ? "image" : "color");
  const [layersCollapsed, setLayersCollapsed] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const compact = useSyncExternalStore(subscribeToLayout, isCompactLayout, () => false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [lastSelection, setLastSelection] = useState({ id: selectedLayerId, token: layerSelectionToken });
  // Follow canvas and layer-list selections once. Users can then inspect other tools.
  if (lastSelection.id !== selectedLayerId || lastSelection.token !== layerSelectionToken) {
    setLastSelection({ id: selectedLayerId, token: layerSelectionToken });
    if (selectedLayer) {
      setActiveTool(selectedLayer.type === "text" ? "text" : "image");
      if (compact) setToolsOpen(true);
      setCollapsed(false);
    }
  }
  const [inspectingPiece, setInspectingPiece] = useState(false);
  const [lastPiece, setLastPiece] = useState(pieceSelectionToken);
  if (lastPiece !== pieceSelectionToken) {
    setLastPiece(pieceSelectionToken);
    if (!selectedLayer) {
      setInspectingPiece(true);
      setActiveTool("color");
      if (compact) setToolsOpen(true);
      setCollapsed(false);
    }
  }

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
  const previewStatus = useSyncExternalStore(subscribePreviewStatus, getPreviewStatus, getServerPreviewStatus);
  const editingArtwork = activeTool === "text" || activeTool === "image";
  const toolsView = editingArtwork || inspectingPiece || previewStatus === "unavailable" ? "sewing" : "3d";
  const expanded = compact ? toolsOpen : !collapsed;
  const layout = "classic";
  const inset = false;
  const visibleMode = compact && toolsOpen && viewMode === "split" && !inset ? toolsView : viewMode;

  function changeView(mode: ViewMode) {
    if (mode !== visibleMode) setFitRequest(value => value + 1);
    setViewMode(mode);
    if (mode === "split") setToolsOpen(false);
  }

  function closeTools() {
    if (compact) setToolsOpen(false);
    else setCollapsed(true);
  }

  function changeTool(tool: EditorTool) {
    setInspectingPiece(false);
    setActiveTool(tool);
    if (compact) {
      setToolsOpen(true);
      if ((tool === "text" || tool === "image") && viewMode === "3d") setViewMode("sewing");
    } else {
      setCollapsed(false);
    }
  }

  const [previewView, setPreviewView] = useState<GarmentPreviewView>(viewForPiece(selectedLayer?.pieceId ?? "front"));
  const [resetToken, setResetToken] = useState(0);
  const { pieceColors, colorMode, fabricGradient, material } = appearance;
  const fabricColor = pieceColors.front ?? pieceColors["hoodie-front"];
  const [uvPanelSeed, setUvPanelSeed] = useState<CustomizePanel[] | null>(null);
  useEffect(() => {
    if (selectedModelId === DEFAULT_MODEL_ID) void loadDefaultCustomizePanels().then(setUvPanelSeed);
  }, [selectedModelId]);

  const uvCustomizePanels = useMemo(() => {
    if (!uvPanelSeed) return null;
    return mergeCustomizePanels(
      uvPanelSeed,
      null,
      pieceColors,
      colorMode,
      fabricGradient,
    );
  }, [
    uvPanelSeed,
    pieceColors,
    colorMode,
    fabricGradient,
  ]);


  const [patternMarkings, setPatternMarkings] = useState(true);
  const previewScene = useMemo(() => ({ ...DEFAULT_PREVIEW_SCENE, material, patternMarkings }), [material, patternMarkings]);
  const [view360, setView360] = useState(false);
  const { theme } = useTheme();
  const backdropColor = backdropForTheme(theme);
  const studioBackdrop = true;
  const backdropBrightness = 1;
  const backdropContrast = 1;
  const labelColor = "#FFFFFF";

  const setView360Synced = useCallback(
    (value: boolean) => {
      setView360(value);
    },
    [],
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
    if (compact && previewStatus === "ready") {
      setViewMode("3d");
      setToolsOpen(false);
    }
    selectPreviewView(viewForPiece(pieceId));
  };

  const [unit] = usePatternUnit();
  const [exportBusy, setExportBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [turntableOverlay, setTurntableOverlay] =
    useState<TurntableExportOverlayState | null>(null);

  const onExport = useCallback(
    async (exportId: string) => {
      if (exportBusy) return;
      if ((exportId === "catalogue" || exportId.startsWith("turntable-")) && (visibleMode === "sewing" || previewStatus !== "ready")) {
        setNotice("Open a working 3D preview before exporting a render or video.");
        return;
      }
      setExportBusy(true);
      const model = getModelById(selectedModelId);
      try {
        await runDesignExport(
          exportId,
          {
            unit,
            modelId: selectedModelId,
            modelName: model?.name ?? "Garment",
            material,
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
        setNotice(message);
      } finally {
        setExportBusy(false);
      }
    },
    [
      exportBusy,
      unit,
      visibleMode,
      previewStatus,
      selectedModelId,
      material,
      layers,
      patternSide,
      fabricColor,
      pieceColors,
      colorMode,
      fabricGradient,
      setView360Synced,
    ],
  );

  const layerProps = {
    pieceColors, colorMode, fabricGradient,
    onLayerSelect: (layer: (typeof layers)[number], focus?: boolean) => {
      setActiveTool(layer.type === "text" ? "text" : "image");
      setCollapsed(false);
      if (compact) setToolsOpen(true);
      setActivePieceId(layer.pieceId);
      selectPreviewView(viewForPiece(layer.pieceId));
      if (viewMode === "3d") {
        setViewMode("split");
      }
      if (focus) setFocusLayerRequest(previous => ({ id: layer.id, token: (previous?.token ?? 0) + 1 }));
    },
  };

  // The last pointer move may still be coalesced when the gesture ends.
  // Review the committed transforms, including any linked sleeve partner.
  const [review, setReview] = useState<{ layerId: string } | { exportId: string } | null>(null);
  const checkPlacement = useCallback((layerId: string) => setReview({ layerId }), []);
  const moved = review && "layerId" in review ? layers.find(layer => layer.id === review.layerId) : null;
  const issues = review ? layers.filter(layer => {
    const affected = "exportId" in review || layer.id === review.layerId ||
      (moved?.sleeveSyncId && moved.sleeveSyncId === layer.sleeveSyncId);
    return affected && needsStitchReview(layer);
  }) : [];
  const issue = issues.find(item => item.id === moved?.id) ?? issues[0];
  // A clean drop must not re-open the warning when the layer changes later.
  if (review && !issue) setReview(null);

  function requestExport(exportId: string) {
    if (layers.some(needsStitchReview)) setReview({ exportId });
    else void onExport(exportId);
  }


  const showSewing = visibleMode === "sewing" || visibleMode === "split";
  const show3d = visibleMode === "3d" || visibleMode === "split";

  return (
    <div
      className="bb-editor flex min-h-0 flex-col overflow-hidden bg-bb-bg text-bb-text"
      inert={saveStatus === "loading"}
      aria-busy={saveStatus === "loading"}
      data-compact={compact || undefined}
      data-tools-open={expanded || undefined}
      onPointerDown={onWorkspacePointerDown}
    >
      <TurntableExportOverlay state={turntableOverlay} />
      {review && issue && (
        <Dialog open onOpenChange={open => { if (!open) setReview(null); }}>
          <DialogContent data-keep-layer-selection showCloseButton={false}
            className="gap-4 rounded-2xl bg-bb-panel p-5 text-bb-text shadow-xl ring-bb-border sm:max-w-[408px]">
            <div className="flex items-start gap-3">
              <div aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-bb-accent/10 text-bb-danger">
                <TriangleAlert size={21} strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-semibold leading-6">Artwork may be cut off</DialogTitle>
                <DialogDescription className="mt-1 text-sm leading-5 text-bb-muted">
                  Anything past the stitch line will be cropped on the finished garment.
                </DialogDescription>
              </div>
            </div>
            <ul className="max-h-[25dvh] divide-y divide-bb-border overflow-y-auto rounded-xl bg-bb-surface px-3">
              {issues.map(item => (
                <li key={item.id} className="flex min-w-0 items-center gap-2.5 py-2.5">
                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-bb-accent" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{layerTitle(item)}</span>
                  <span className="text-xs text-bb-muted">{patternPieces.find(piece => piece.id === item.pieceId)?.label}</span>
                </li>
              ))}
            </ul>
            <p className="text-[13px] leading-5 text-bb-muted">
              {issue.locked ? "Unlock the marked layer to move it." : "Choose Fix to move the marked artwork back inside the pattern."}
              {" "}Ignore keeps {issues.length > 1 ? "all listed placements" : "this placement"}{"exportId" in review ? " and continues the export." : "."}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <DialogClose className="bb-button bb-surface-button min-h-10 px-5 text-sm" onClick={() => {
                acceptClipping(issues.map(layer => layer.id));
                setReview(null);
                if ("exportId" in review) void onExport(review.exportId);
              }}>Ignore</DialogClose>
              <DialogClose className="bb-button bb-primary min-h-10 px-6 text-sm" onClick={() => {
                setReview(null);
                selectLayer(issue.id);
                layerProps.onLayerSelect(issue, true);
              }}>Fix</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      )}
      <TopHeader
        onReset={fresh => {
          clearDesign(fresh);
          setActiveTool("color");
          setFocusLayerRequest(null);
          setFitRequest(value => value + 1);
          setInspectingPiece(false);
          setNotice(null);
          selectPreviewView("front");
        }}
        viewMode={visibleMode}
        onViewModeChange={changeView}
        selectedModelId={selectedModelId}
        onModelChange={onModelChange}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        exportBusy={exportBusy}
        visualExportReason={visibleMode === "sewing" ? "Open Split or 3D to export visuals." : previewStatus !== "ready" ? "Visual exports require a working 3D preview." : undefined}
        saveStatus={saveStatus}
        onSave={saveDraft}
        onExport={requestExport}
      />
      {saveStatus === "error" && (
        <div role="alert" className="flex items-center justify-between gap-3 border-b border-bb-border bg-bb-panel px-4 py-2 text-sm text-bb-text">
          <span>Draft storage is unavailable. Check browser storage or reduce image sizes, then press Save to retry.</span>
        </div>
      )}
      {imageImportStatus && (
        <div role="status" data-keep-layer-selection
          className="absolute top-16 left-1/2 z-50 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-bb-border bg-bb-panel px-3 py-2 text-sm text-bb-text shadow-lg">
          <span>{imageImportStatus}</span>
          <button type="button" className="bb-button bb-quiet shrink-0 px-2 py-1" onClick={clearImageImportStatus}>Dismiss</button>
        </div>
      )}
      {notice && <div role="alert" className="flex items-center justify-between gap-3 border-b border-bb-border bg-bb-panel px-4 py-2 text-sm text-bb-text">
        {notice}<button type="button" aria-label="Dismiss message" className="bb-button px-2 py-1" onClick={() => setNotice(null)}>Dismiss</button>
      </div>}
      <div className="bb-workspace" data-layout={layout}>
        {inset && (
          <>
            <aside id="editor-layer-panel" aria-label="Layers" data-keep-layer-selection
              data-collapsed={layersCollapsed || undefined}
              className="bb-layer-list bb-layer-panel min-h-0 flex-col border-r border-bb-border bg-bb-panel">
              <header className="relative flex h-11 shrink-0 items-center justify-end pr-1.5">
                <h2 aria-hidden={layersCollapsed} className="absolute left-4 flex items-center gap-2 whitespace-nowrap text-sm font-semibold">
                  Layers <span className="text-xs font-normal text-bb-muted">{layers.length}</span>
                </h2>
                <button type="button" aria-controls="editor-layer-content" aria-expanded={!layersCollapsed}
                  aria-label={layersCollapsed ? "Expand layers" : "Collapse layers"}
                  className="bb-button bb-quiet grid size-9 shrink-0 place-items-center"
                  onClick={() => setLayersCollapsed(value => !value)}>
                  {layersCollapsed ? <Layers size={19} aria-hidden /> : <PanelLeftClose size={17} aria-hidden />}
                </button>
              </header>
              <div id="editor-layer-content" inert={layersCollapsed} aria-hidden={layersCollapsed}
                className="bb-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-bb-border py-2">
                <LayersSection {...layerProps} />
              </div>
            </aside>
            <SidebarResizer panel="layers" />
          </>
        )}
        <DesignSidebar
          {...layerProps}
          detachedLayers={inset}
          onPresetApplied={onPresetApplied}
          className="bb-inspector"
          open={expanded}
          onClose={closeTools}
          activeTool={activeTool}
          onToolChange={changeTool}
          onAppearanceChange={updateAppearance}
          material={material}
        />
        {expanded && <SidebarResizer panel="tools" detachedLayers={inset} />}
        <WorkspaceStage
          layoutId={layout}
          onSwapInset={() => {}}
          mode={visibleMode}
          onModeChange={changeView}
        >
          {/* Keep the pattern tool, units and viewport when a phone switches to 3D. */}
          <Activity mode={showSewing ? "visible" : "hidden"}>
            <SewingPatternPanel
              onPlacementEnd={checkPlacement}
              thumbnail={false}
              fitRequest={fitRequest}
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
          <Activity mode={show3d ? "visible" : "hidden"}>
            <Preview3DPanel
              thumbnail={false}
              onContinueIn2d={() => changeView("sewing")}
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
          </Activity>
        </WorkspaceStage>
      </div>
    </div>
  );
}