"use client";

import { ImageIcon, PaintBucket, Type, X } from "lucide-react";
import { useEditorDesign } from "../EditorDesignContext";
import { useRef, useLayoutEffect, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import type { DesignAppearance } from "../EditorDesignContext";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PrintLayer } from "@/lib/designDocument";
import { PIECE_COLOR_TARGETS } from "@/lib/pieceColors";
import type { PieceColors } from "@/lib/pieceColors";
import type { PlaceAtPreset } from "@/lib/placeAtPresets";
import { SidebarAccordion, SidebarSection, SidebarSectionTrigger } from "./ui/SidebarSection";
import { TransformSection } from "./TransformSection";
import { LayersSection } from "./LayersSection";
import { FabricSection } from "./FabricSection";
import { ArtworkSection } from "./ArtworkSection";
import { AppearanceSection } from "./AppearanceSection";

const tools = [
  { id: "color", label: "Fill", icon: PaintBucket },
  { id: "text", label: "Text", icon: Type },
  { id: "image", label: "Image", icon: ImageIcon },
] as const;

export type EditorTool = (typeof tools)[number]["id"];

type DesignSidebarProps = {
  detachedLayers?: boolean;
  onLayerSelect: (layer: PrintLayer, focus?: boolean) => void;
  onPresetApplied: (pieceId: PlaceAtPreset["pieceId"]) => void;
  className?: string;
  open: boolean;
  onClose: () => void;
  activeTool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  pieceColors: PieceColors;
  onAppearanceChange: (patch: Partial<DesignAppearance>) => void;
  material: string;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
};

export function DesignSidebar({
  detachedLayers,
  onLayerSelect,
  onPresetApplied,
  className,
  open,
  onClose,
  activeTool,
  onToolChange,
  pieceColors,
  onAppearanceChange,
  material,
  colorMode,
  fabricGradient,
}: DesignSidebarProps) {
  const { selectedLayer, updateLayer, activePieceId, pieceSelectionToken, layerSelectionToken } = useEditorDesign();
  const [layersOpen, setLayersOpen] = useState(false);
  const artwork = activeTool === "text" || activeTool === "image";
  const editing = selectedLayer && (selectedLayer.type === activeTool ||
    (selectedLayer.type === "shape" && activeTool === "image"));
  const scroll = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousTool = useRef(activeTool);
  useLayoutEffect(() => {
    const previous = previousTool.current;
    previousTool.current = activeTool;
    if (!open || previous === activeTool || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Animate the new contents in place so the accordion and scroll container
    // keep their state and the sticky layer controls stay in their own panel.
    const direction = tools.findIndex(t => t.id === activeTool) > tools.findIndex(t => t.id === previous) ? 1 : -1;
    const frames = [
      { opacity: 0, transform: `translateY(${direction * 8}px)` },
      { opacity: 1, transform: "translateY(0)" },
    ];
    const timing = { duration: 250, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)" };
    const heading = titleRef.current?.animate(frames, timing);
    const content = scroll.current?.animate(frames, timing);
    return () => {
      heading?.cancel();
      content?.cancel();
    };
  }, [activeTool, open]);

  useLayoutEffect(() => {
    const body = scroll.current;
    if (!body) return;
    body.scrollTo(0, 0);
    if (activeTool === "color" && pieceSelectionToken) {
      const expanded = body.querySelector<HTMLElement>("section > button[aria-expanded=true]");
      if (expanded) body.scrollTop = Math.max(0, expanded.getBoundingClientRect().top - body.getBoundingClientRect().top - 8);
    }
  }, [activeTool, selectedLayer?.id, open, pieceSelectionToken, layerSelectionToken]);

  return (
    <aside aria-label="Editor settings" data-keep-layer-selection
      className={cn("flex min-h-0 border-bb-border bg-bb-panel", className)}
    >
      <nav aria-label="Editor tools" className="bb-tool-rail"
        style={{ "--tool-count": tools.length, "--tool-index": tools.findIndex(tool => tool.id === activeTool) } as CSSProperties}>
        {open && <span aria-hidden="true" className="bb-tool-tab" />}
        {tools.map(({ id, label, icon: Icon }) => {
          const active = open && activeTool === id;
          return (
            <button key={id} type="button" aria-controls="editor-settings"
              aria-expanded={active} onClick={() => active ? onClose() : onToolChange(id)}
              className="bb-button flex flex-col items-center justify-center gap-1 text-[11px] aria-expanded:font-semibold">
              <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div id="editor-settings" inert={!open} aria-hidden={!open} className="min-h-0 min-w-0">
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-bb-border pl-4 pr-1">
          <h2 ref={titleRef} className="text-base font-semibold">{editing && selectedLayer.type === "shape" ? "Shape" : tools.find(tool => tool.id === activeTool)?.label}</h2>
          <button type="button" aria-label="Collapse settings" onClick={onClose}
            className="bb-button bb-quiet grid size-9 place-items-center">
            <X size={17} />
          </button>
        </header>
        <div ref={scroll} className="bb-settings-body bb-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          <SidebarAccordion tab={activeTool} requested={{ token: pieceSelectionToken, title: PIECE_COLOR_TARGETS.find(part => part.id === activePieceId)?.label ?? "All parts" }}>
            <div hidden={activeTool !== "color"}>
              <FabricSection
                pieceColors={pieceColors}
                colorMode={colorMode}
                fabricGradient={fabricGradient}
                onAppearanceChange={onAppearanceChange}
              />
              {activeTool === "color" && (
                <AppearanceSection material={material} onChange={material => onAppearanceChange({ material })} />
              )}
            </div>
            {artwork && (
              <div className="flex flex-col gap-4">
                {editing && (selectedLayer.locked ? (
                  <div className="space-y-2 text-sm text-bb-muted">
                    <p>This layer is locked.</p>
                    <button type="button" className="bb-button bb-surface-button px-3 py-2" onClick={() => updateLayer(selectedLayer.id, { locked: false })}>Unlock to edit</button>
                  </div>
                ) : <TransformSection key={selectedLayer.id} onPresetApplied={onPresetApplied} />)}
                {!editing && <SidebarSection title={activeTool === "text" ? "Add text" : "Add image"} collapsible={false}><ArtworkSection tool={activeTool} /></SidebarSection>}

              </div>
            )}

          </SidebarAccordion>
        </div>
        <div className={cn("bb-layer-list flex max-h-[34%] min-h-0 shrink-0 flex-col border-t border-bb-border", detachedLayers && "min-[1100px]:hidden")}>
          <div className="shrink-0">
            <SidebarSectionTrigger title="Layers" expanded={layersOpen} controls="editor-layers"
              onToggle={() => setLayersOpen(open => !open)} />
          </div>
          <div id="editor-layers" hidden={!layersOpen} className="bb-scrollbar min-h-0 overflow-y-auto overscroll-contain pb-2 pt-1">
            <LayersSection onLayerSelect={onLayerSelect} pieceColors={pieceColors} colorMode={colorMode} fabricGradient={fabricGradient} />
          </div>
        </div>
      </div>
    </aside>
  );
}
