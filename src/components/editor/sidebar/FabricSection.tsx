"use client";

import { useEditorDesign, type DesignAppearance } from "../EditorDesignContext";
import { useMemo, useState } from "react";
import { hexEquals } from "@/lib/color";
import { SidebarSection } from "./ui/SidebarSection";
import type { PatternPieceId } from "@/lib/designDocument";
import { PIECE_COLOR_TARGETS, colorForPieceTarget, setPieceColorTarget, type PieceColorTarget, type PieceColors } from "@/lib/pieceColors";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
import { FabricGradientEditor } from "./FabricGradientEditor";
import { createDefaultFabricGradient, fabricGradientCss, gradientForPiece, resolveGradientStopId, setPieceGradient, type FabricGradient } from "@/lib/fabricGradient";
import { Check } from "lucide-react";
import { KIT_FABRIC_SWATCHES, fabricColorLabel } from "@/lib/kitFabricColors";

type Props = {
  target?: PieceColorTarget;
  pieceColors: PieceColors;
  onAppearanceChange: (patch: Partial<DesignAppearance>) => void;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
};

export function FabricSection(props: Props) {
  const { setActivePieceId } = useEditorDesign();
  return <div className="space-y-1">
    {PIECE_COLOR_TARGETS.filter(p => p.id === "all" || p.id in props.pieceColors).map(part => (
      <SidebarSection key={part.id} title={part.id === "all" ? "All parts" : part.label} open={part.id === "all"}
        onExpand={() => { if (part.id !== "all") setActivePieceId(part.id); }}>
        <FabricPartSection {...props} target={part.id} />
      </SidebarSection>
    ))}
  </div>;
}

function FabricPartSection({ target = "all", pieceColors, onAppearanceChange, colorMode, fabricGradient }: Props) {
  const [previous, setPrevious] = useState<FabricGradient | null>(null);
  const [selectedStopId, setSelectedStopId] = useState("");
  const ids = Object.keys(pieceColors) as PatternPieceId[];
  const front = gradientForPiece(fabricGradient, ids[0]);
  const shared = front && ids.every(id => JSON.stringify(gradientForPiece(fabricGradient, id)?.stops) === JSON.stringify(front.stops));
  const gradient = colorMode === "gradient" && (target !== "all" || shared)
    ? gradientForPiece(fabricGradient, target === "all" ? ids[0] : target)
    : null;
  const [mode, setMode] = useState<"solid" | "gradient" | null>(null);
  const color = colorForPieceTarget(pieceColors, target);
  const label = PIECE_COLOR_TARGETS.find(p => p.id === target)!.label;
  const mixed = target === "all" && !gradient && (new Set(Object.values(pieceColors)).size > 1 || colorMode === "gradient");
  const replacesGradient = !!gradient || (target === "all" && colorMode === "gradient");
  const updateGradient = (value: FabricGradient | null) => {
    setMode(null);
    if (!value && gradient) setPrevious(gradient);
    const next = setPieceGradient(fabricGradient, target, value, colorMode === "gradient", ids);
    onAppearanceChange({ fabricGradient: next, colorMode: Object.keys(next.panels ?? {}).length ? "gradient" : "solid" });
  };
  const applyColor = (hex: string) => {
    setMode(null);
    if (gradient) setPrevious(gradient);
    const next = replacesGradient ? setPieceGradient(fabricGradient, target, null, colorMode === "gradient", ids) : fabricGradient;
    onAppearanceChange({
      pieceColors: setPieceColorTarget(pieceColors, target, hex),
      fabricGradient: next,
      colorMode: Object.keys(next.panels ?? {}).length ? "gradient" : replacesGradient ? "solid" : colorMode,
    });
  };
  const draft = useMemo(() => previous ?? createDefaultFabricGradient(color), [previous, color]);

  const selectedMode = mode ?? (gradient ? "gradient" : "solid");

  return <section className="space-y-3" aria-label={`${label} fabric colors`}>
    {/* <p className="text-xs text-bb-muted">Current fill · {mixed ? "Mixed" : gradient ? "Gradient" : "Solid"} · {label}</p> */}
    <div role="group" aria-label={`${label} fill mode`} className="grid grid-cols-2 gap-1 rounded-xl bg-bb-surface p-1">
      {(["solid", "gradient"] as const).map(value => (
        <button type="button" key={value} aria-pressed={selectedMode === value}
          className="bb-button bb-segment flex h-9 items-center justify-center gap-1 text-xs font-medium"
          onClick={() => setMode(value)}>
          {selectedMode === value && <Check size={13} aria-hidden />}
          {value === "solid" ? "Solid" : "Gradient"}
        </button>
      ))}
    </div>
    {selectedMode === "gradient" ? (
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
      {replacesGradient && <p className="text-xs text-bb-muted">Choosing a color replaces the gradient on {label.toLowerCase()}. Undo restores it.</p>}
      <ColorWheelTrigger
        className="w-full gap-2 p-2"
        title={replacesGradient ? `Replace ${label.toLowerCase()} gradient with solid color` : `${label} color`} value={color} onApply={applyColor}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-bb-text">{mixed ? "Mixed colors" : color.toUpperCase()}</span>
          <span className="block text-[11px] text-bb-muted">{replacesGradient ? "Replaces gradient" : target === "all" ? "Changes every part" : `${label} only`}</span>
        </span>
        <span className="text-xs font-medium text-bb-text">{replacesGradient ? "Use solid" : "Edit color"}</span>
      </ColorWheelTrigger>
      <div className="grid grid-cols-6 gap-2 px-1 pb-3" aria-label="Fabric color presets">
        {KIT_FABRIC_SWATCHES.map(hex => <button key={hex} type="button" data-tooltip={fabricColorLabel(hex)} aria-label={fabricColorLabel(hex)} aria-pressed={!mixed && !gradient && hexEquals(color,hex)} onClick={() => applyColor(hex)} className="bb-swatch relative aspect-square w-full min-w-0 border border-bb-border" style={{backgroundColor:hex}}>
          {!mixed && !gradient && hexEquals(color, hex) && <span className="absolute inset-0 grid place-items-center rounded-full border-2 border-white shadow-[0_0_0_1px_black]"><Check size={16} className="rounded-full bg-black/70 p-0.5 text-white" /></span>}
        </button>)}
      </div>
    </>}
  </section>;
}
