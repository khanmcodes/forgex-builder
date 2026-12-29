"use client";

import { useMemo, useState } from "react";
import { hexEquals } from "@/lib/color";
import { SidebarSection } from "./ui/SidebarSection";
import { PIECE_COLOR_TARGETS, colorForPieceTarget, setPieceColorTarget, type PieceColorTarget, type PieceColors } from "@/lib/pieceColors";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
import { FabricGradientEditor } from "./FabricGradientEditor";
import { createDefaultFabricGradient, fabricGradientCss, gradientForPiece, resolveGradientStopId, setPieceGradient, type FabricGradient } from "@/lib/fabricGradient";
import { KIT_FABRIC_SWATCHES } from "@/lib/kitFabricColors";

type Props = {
  tool: "color" | "gradient";
  target?: PieceColorTarget;
  pieceColors: PieceColors;
  onPieceColorsChange: (colors: PieceColors) => void;
  colorMode: "solid" | "gradient";
  onColorModeChange: (mode: "solid" | "gradient") => void;
  fabricGradient: FabricGradient;
  onFabricGradientChange: (gradient: FabricGradient) => void;
};

export function FabricSection(props: Props) {
  return <div className="space-y-1">
    {PIECE_COLOR_TARGETS.map(part => (
      <SidebarSection key={part.id} title={part.id === "all" ? "All parts" : part.label} open={part.id === "all"}>
        <FabricPartSection {...props} target={part.id} />
      </SidebarSection>
    ))}
  </div>;
}

function FabricPartSection({ tool, target = "all", pieceColors, onPieceColorsChange, colorMode, onColorModeChange, fabricGradient, onFabricGradientChange }: Props) {
  const [previous, setPrevious] = useState<Partial<Record<PieceColorTarget, FabricGradient>>>({});
  const [selectedStopId, setSelectedStopId] = useState("");
  const targets = PIECE_COLOR_TARGETS;
  const front = gradientForPiece(fabricGradient, "front");
  const shared = front && targets.filter(p => p.id !== "all").every(p => JSON.stringify(gradientForPiece(fabricGradient, p.id)?.stops) === JSON.stringify(front.stops));
  const gradient = colorMode === "gradient" && (target !== "all" || shared)
    ? gradientForPiece(fabricGradient, target === "all" ? "front" : target)
    : null;
  const color = colorForPieceTarget(pieceColors, target);
  const label = PIECE_COLOR_TARGETS.find(p => p.id === target)!.label;
  const mixed = target === "all" && (new Set(Object.values(pieceColors)).size > 1 || colorMode === "gradient");
  const updateGradient = (value: FabricGradient | null) => {
    if (!value && gradient) setPrevious(old => ({ ...old, [target]: gradient }));
    const next = setPieceGradient(fabricGradient, target, value, colorMode === "gradient");
    onFabricGradientChange(next);
    onColorModeChange(Object.keys(next.panels ?? {}).length ? "gradient" : "solid");
  };
  const applyColor = (hex: string) => {
    if (replacesGradient) updateGradient(null);
    onPieceColorsChange(setPieceColorTarget(pieceColors, target, hex));
  };
  const replacesGradient = !!gradient || (target === "all" && colorMode === "gradient");
  const saved = previous[target];
  const draft = useMemo(() => saved ?? createDefaultFabricGradient(color), [saved, color]);

  return <section className="space-y-3" aria-label="Fabric colours">
    {tool === "gradient" ? (
      gradient ? <>
        <FabricGradientEditor key={target} gradient={gradient} onChange={updateGradient} selectedStopId={resolveGradientStopId(gradient, selectedStopId)} onSelectedStopIdChange={setSelectedStopId} />
        <button type="button" className="bb-button bb-surface-button w-full py-2 text-xs"
          onClick={() => updateGradient(null)}>
          Remove gradient
        </button>
      </> : <>
        {target === "all" && colorMode === "gradient" && (
          <p className="text-xs text-bb-muted">Choose a part to edit its existing gradient.</p>
        )}
        <div className="h-8 rounded-lg border border-bb-border"
          style={{ background: fabricGradientCss(draft) }} />
        <button type="button" className="bb-button bb-primary w-full py-2.5 text-[13px]"
          onClick={() => updateGradient(draft)}>
          {target === "all" && colorMode === "gradient" ? "Apply to all parts" : "Add gradient"}
        </button>
      </>
    ) : <>
      <ColorWheelTrigger
        className="w-full p-2.5"
        title={`${label} color`} value={color} onApply={applyColor}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-bb-text">{mixed ? "Mixed colors" : color.toUpperCase()}</span>
          <span className="block text-[11px] text-bb-muted">{replacesGradient ? "Replaces gradient" : target === "all" ? "Changes every part" : `${label} only`}</span>
        </span>
        <span className="text-xs font-medium text-bb-text">Edit color</span>
      </ColorWheelTrigger>
      <div className="grid grid-cols-6 gap-2 pb-3" aria-label="Fabric colour presets">
        {KIT_FABRIC_SWATCHES.map(hex => <button key={hex} type="button" aria-label={`Color ${hex}`} aria-pressed={!mixed && !gradient && hexEquals(color,hex)} onClick={() => applyColor(hex)} className="bb-swatch aspect-square border-2 border-bb-border" style={{backgroundColor:hex}} />)}
      </div>
    </>}
  </section>;
}
