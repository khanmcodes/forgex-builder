"use client";

import { PaneHeader } from "../WorkspaceStage";

import { cn } from "@/lib/cn";
import { PatternRulers } from "./PatternRulers";
import { PatternCanvas } from "./PatternCanvas";
import { PatternFooter } from "./PatternFooter";
import { useEditorDesign } from "../EditorDesignContext";
import { PatternViewportProvider } from "./PatternViewportContext";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";

type SewingPatternPanelProps = {
  fitRequest?: number;
  focusLayerRequest?: { id: string; token: number; onlyIfZoomed?: boolean } | null;
  className?: string;
  thumbnail?: boolean;
  onPlacementEnd?: (id: string) => void;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  patternMarkings: boolean;
  onPatternMarkingsChange: (value: boolean) => void;
};

export function SewingPatternPanel({
  patternMarkings,
  onPatternMarkingsChange,
  ...props
}: SewingPatternPanelProps) {
  const { patternPieces } = useEditorDesign();
  return (
    <PatternViewportProvider pieces={patternPieces}
      showAnnotations={patternMarkings}
      onShowAnnotationsChange={onPatternMarkingsChange}
    >
      <SewingPatternPanelInner {...props} />
    </PatternViewportProvider>
  );
}

function SewingPatternPanelInner({
  fitRequest,
  focusLayerRequest,
  className,
  thumbnail,
  onPlacementEnd,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
}: Omit<
  SewingPatternPanelProps,
  "patternMarkings" | "onPatternMarkingsChange"
>) {
  return (
    <section data-thumbnail={thumbnail || undefined} inert={thumbnail || undefined} className={cn("bb-sewing-panel flex min-h-0 flex-col bg-bb-panel", className)}>
      <PaneHeader view="sewing" title="Sewing pattern" />

      <div className="bb-pattern-stage relative isolate min-h-0 flex-1 overflow-hidden bg-bb-canvas">
        {!thumbnail && <PatternRulers />}
        <PatternCanvas
          thumbnail={thumbnail}
          onPlacementEnd={onPlacementEnd}
          fitRequest={fitRequest}
          focusLayerRequest={focusLayerRequest}
          fabricColor={fabricColor}
          pieceColors={pieceColors}
          colorMode={colorMode}
          fabricGradient={fabricGradient}
        />
        {!thumbnail && <PatternFooter />}
      </div>
    </section>
  );
}
