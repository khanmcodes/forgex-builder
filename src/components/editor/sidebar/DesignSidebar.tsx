"use client";

import { Blend, Box, ImageIcon, PaintBucket, Type, X } from "lucide-react";
import { useEditorDesign } from "../EditorDesignContext";
import { useRef, useLayoutEffect } from "react";
import { cn } from "@/lib/cn";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PrintLayer } from "@/lib/designDocument";
import type { PieceColors } from "@/lib/pieceColors";
import type { PlaceAtPreset } from "@/lib/placeAtPresets";
import { SidebarAccordion, SidebarSection } from "./ui/SidebarSection";
import { TransformSection } from "./TransformSection";
import { LayersSection } from "./LayersSection";
import { FabricSection } from "./FabricSection";
import { ArtworkSection } from "./ArtworkSection";
import { AppearanceSection } from "./AppearanceSection";
import { SceneTabContent } from "./scene/SceneTabContent";

const tools = [
  { id: "color", label: "Color", icon: PaintBucket },
  { id: "gradient", label: "Gradient", icon: Blend },
  { id: "text", label: "Text", icon: Type },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "scene", label: "Scene", icon: Box },
] as const;

export type EditorTool = (typeof tools)[number]["id"];

type DesignSidebarProps = {
  onLayerSelect: (layer: PrintLayer) => void;
  onPresetApplied: (pieceId: PlaceAtPreset["pieceId"]) => void;
  className?: string;
  open: boolean;
  onClose: () => void;
  activeTool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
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
  onLayerSelect,
  onPresetApplied,
  className,
  open,
  onClose,
  activeTool,
  onToolChange,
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
  const { selectedLayer, layers } = useEditorDesign();
  const artwork = activeTool === "text" || activeTool === "image";
  const editing = selectedLayer && (selectedLayer.type === activeTool ||
    (selectedLayer.type === "shape" && activeTool === "image"));
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    scroll.current?.scrollTo(0, 0);
  }, [activeTool, selectedLayer?.id, open]);

  return (
    <aside aria-label="Editor settings" data-keep-layer-selection
      className={cn("flex min-h-0 border-bb-border bg-bb-panel", className)}
    >
      <nav aria-label="Editor tools" className="bb-tool-rail bb-scrollbar">
        {tools.map(({ id, label, icon: Icon }) => {
          const active = open && activeTool === id;
          return (
            <button key={id} type="button" aria-controls="editor-settings"
              aria-expanded={active} onClick={() => active ? onClose() : onToolChange(id)}
              className={cn(
                "bb-button flex flex-col items-center justify-center gap-1 text-[11px]",
                active ? "font-semibold" : "bb-quiet",
              )}>
              <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div id="editor-settings" inert={!open} className="min-h-0 min-w-0">
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-bb-border pl-4 pr-1">
          <h2 className="text-base font-semibold">{tools.find(tool => tool.id === activeTool)?.label}</h2>
          <button type="button" aria-label="Collapse settings" onClick={onClose}
            className="bb-button bb-quiet grid size-9 place-items-center">
            <X size={17} />
          </button>
        </header>
        <div ref={scroll} className="bb-settings-body bb-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          <SidebarAccordion tab={activeTool}>
            <div hidden={activeTool !== "color" && activeTool !== "gradient"}>
              <FabricSection
                tool={activeTool === "gradient" ? "gradient" : "color"}
                pieceColors={pieceColors}
                onPieceColorsChange={onPieceColorsChange}
                colorMode={colorMode}
                onColorModeChange={onColorModeChange}
                fabricGradient={fabricGradient}
                onFabricGradientChange={onFabricGradientChange}
              />
              {activeTool === "color" && (
                <AppearanceSection scene={previewScene} onPatch={onPreviewScenePatch} />
              )}
            </div>
            {artwork && (
              <div className="flex flex-col gap-4">
                {editing && <TransformSection key={selectedLayer.id} onPresetApplied={onPresetApplied} />}
                {!editing && <SidebarSection title={activeTool === "text" ? "Add text" : "Add image"} collapsible={false}><ArtworkSection tool={activeTool} /></SidebarSection>}
                {layers.length > 0 && <div className="border-t border-bb-border pt-2"><SidebarSection title="Layers" collapsible={false}><LayersSection onLayerSelect={onLayerSelect} pieceColors={pieceColors} colorMode={colorMode} fabricGradient={fabricGradient} /></SidebarSection></div>}
              </div>
            )}
            {activeTool === "scene" && (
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
          </SidebarAccordion>
        </div>
      </div>
    </aside>
  );
}
