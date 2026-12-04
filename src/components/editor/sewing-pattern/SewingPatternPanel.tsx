"use client";

import { cn } from "@/lib/cn";
import { PatternRulers } from "./PatternRulers";
import { PatternToolbar } from "./PatternToolbar";
import { PatternCanvas } from "./PatternCanvas";
import { PatternFooter } from "./PatternFooter";
import { PatternViewportProvider } from "./PatternViewportContext";
import type { FabricGradient } from "@/lib/fabricGradient";

type SewingPatternPanelProps = {
  className?: string;
  patternSide: "outside" | "inside";
  onPatternSideChange: (side: "outside" | "inside") => void;
  fabricColor: string;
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
  patternSide,
  onPatternSideChange,
  fabricColor,
  colorMode,
  fabricGradient,
}: Omit<
  SewingPatternPanelProps,
  "patternMarkings" | "onPatternMarkingsChange"
>) {
  return (
    <section className={cn("flex min-h-0 flex-col bg-bb-panel", className)}>
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-bb-border px-4">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[14px] font-medium text-white">
            Sewing pattern
          </h2>
          <span className="text-[13px] text-bb-muted">6 pieces</span>
        </div>
        <SideToggle value={patternSide} onChange={onPatternSideChange} />
      </div>

      <div className="relative isolate min-h-0 flex-1 overflow-hidden bg-[#1b1b1e]">
        <PatternRulers />
        <PatternToolbar />
        <PatternCanvas
          fabricColor={fabricColor}
          colorMode={colorMode}
          fabricGradient={fabricGradient}
        />
        <PatternFooter />
      </div>
    </section>
  );
}

function SideToggle({
  value,
  onChange,
}: {
  value: "outside" | "inside";
  onChange: (v: "outside" | "inside") => void;
}) {
  return (
    <div className="flex rounded-lg border border-bb-border bg-bb-surface p-0.5 text-[12px] font-medium">
      {(["outside", "inside"] as const).map((side) => (
        <button
          key={side}
          type="button"
          onClick={() => onChange(side)}
          className={cn(
            "rounded-md px-3 py-1 capitalize transition-colors",
            value === side
              ? "bg-bb-accent-muted text-white"
              : "text-bb-muted hover:text-bb-text",
          )}
        >
          {side}
        </button>
      ))}
    </div>
  );
}