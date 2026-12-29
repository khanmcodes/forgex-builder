"use client";

import { cn } from "@/lib/cn";
import { PatternRulers } from "./PatternRulers";
import { PatternToolbar } from "./PatternToolbar";
import { PatternCanvas } from "./PatternCanvas";
import { PatternFooter } from "./PatternFooter";
import { PatternViewportProvider } from "./PatternViewportContext";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";

type SewingPatternPanelProps = {
  className?: string;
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
  return (
    <PatternViewportProvider
      showAnnotations={patternMarkings}
      onShowAnnotationsChange={onPatternMarkingsChange}
    >
      <SewingPatternPanelInner {...props} />
    </PatternViewportProvider>
  );
}

function SewingPatternPanelInner({
  className,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
}: Omit<
  SewingPatternPanelProps,
  "patternMarkings" | "onPatternMarkingsChange"
>) {
  return (
    <section className={cn("bb-sewing-panel flex min-h-0 flex-col bg-bb-panel", className)}>
      <div className="bb-pane-title flex h-11 shrink-0 items-center justify-between border-b border-bb-border px-4">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[14px] font-medium text-bb-text">
            Sewing pattern
          </h2>
          <span className="text-[13px] text-bb-muted">5 pieces</span>
        </div>
      </div>

      <div className="bb-pattern-stage relative isolate min-h-0 flex-1 overflow-hidden bg-bb-canvas">
        <PatternRulers />
        <PatternToolbar />
        <PatternCanvas
          fabricColor={fabricColor}
          pieceColors={pieceColors}
          colorMode={colorMode}
          fabricGradient={fabricGradient}
        />
        <PatternFooter />
      </div>
    </section>
  );
}
