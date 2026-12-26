"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { hexEquals } from "@/lib/color";
import { SidebarSegmented } from "./ui/SidebarControls";
import { PIECE_COLOR_TARGETS, colorForPieceTarget, setPieceColorTarget, type PieceColorTarget, type PieceColors } from "@/lib/pieceColors";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
import { FabricGradientEditor } from "./FabricGradientEditor";
import { createDefaultFabricGradient, gradientForPiece, resolveGradientStopId, setPieceGradient, type FabricGradient } from "@/lib/fabricGradient";
import { KIT_FABRIC_SWATCHES } from "@/lib/kitFabricColors";

type Props = {
  fabricColor: string;
  onFabricColorChange: (color: string) => void;
  pieceColors: PieceColors;
  onPieceColorsChange: (colors: PieceColors) => void;
  colorMode: "solid" | "gradient";
  onColorModeChange: (mode: "solid" | "gradient") => void;
  fabricGradient: FabricGradient;
  onFabricGradientChange: (gradient: FabricGradient) => void;
};

export function FabricSection({ pieceColors, onPieceColorsChange, colorMode, onColorModeChange, fabricGradient, onFabricGradientChange }: Props) {
  const [target, setTarget] = useState<PieceColorTarget>("all");
  const [previous, setPrevious] = useState<Partial<Record<PieceColorTarget, FabricGradient>>>({});
  const [selectedStopId, setSelectedStopId] = useState("");
  const canGradient = target === "all" || target === "front" || target === "back";
  const front = gradientForPiece(fabricGradient, "front");
  const back = gradientForPiece(fabricGradient, "back");
  const shared = front && back && JSON.stringify(front.stops) === JSON.stringify(back.stops);
  const gradient = target === "all" && !shared ? null : colorMode === "gradient" && canGradient ? gradientForPiece(fabricGradient, target === "all" ? "front" : target) : null;
  const color = colorForPieceTarget(pieceColors, target);
  const label = PIECE_COLOR_TARGETS.find(p => p.id === target)!.label;
  const mixed = target === "all" && (new Set(Object.values(pieceColors)).size > 1 || colorMode === "gradient");
  const updateGradient = (value: FabricGradient | null) => {
    if (!canGradient) return;
    if (!value && gradient) setPrevious(old => ({...old, [target]: gradient}));
    const next = setPieceGradient(fabricGradient, target as "all" | "front" | "back", value, colorMode === "gradient");
    onFabricGradientChange(next);
    onColorModeChange(Object.keys(next.panels ?? {}).length ? "gradient" : "solid");
  };
  const applyColor = (hex: string) => {
    if (target === "all") onColorModeChange("solid");
    onPieceColorsChange(setPieceColorTarget(pieceColors, target, hex));
  };

  return <section className="space-y-3" aria-label="Fabric colours">
    <h3 className="text-[14px] font-semibold text-bb-text">Fabric colour</h3>
    <label className="flex flex-col gap-1.5 text-[12px] text-bb-muted">
      Apply to
      <select aria-label="Fabric target" value={target} onChange={e => setTarget(e.target.value as PieceColorTarget)} className="h-10 w-full rounded-lg border border-bb-border bg-bb-surface px-3 text-[13px] text-bb-text">
        {PIECE_COLOR_TARGETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
    </label>
    {canGradient && <div className="flex items-center justify-between">
      <span className="text-[12px] text-bb-muted">Fill</span>
      <SidebarSegmented value={gradient ? "gradient" : "solid"} onChange={mode => updateGradient(mode === "gradient" ? gradient ?? previous[target] ?? createDefaultFabricGradient(color) : null)} options={[{value:"solid",label:"Solid"},{value:"gradient",label:"Gradient"}]} />
    </div>}
    {gradient ? <>
      <p className="text-[11px] text-bb-muted">{target === "all" ? "Front and back share this gradient. Sleeves and collar stay solid." : `Editing ${label.toLowerCase()} only. Other parts keep their colours.`}</p>
      <FabricGradientEditor key={target} gradient={gradient} onChange={updateGradient} selectedStopId={resolveGradientStopId(gradient, selectedStopId)} onSelectedStopIdChange={setSelectedStopId} />
    </> : <>
      <ColorWheelTrigger
        className="w-full border border-bb-border bg-bb-surface p-2.5 hover:bg-bb-surface-raised"
        title={`${label} colour`} value={color} onApply={applyColor}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-bb-text">{mixed ? "Mixed colours" : color.toUpperCase()}</span>
          <span className="block text-[11px] text-bb-muted">{target === "all" ? "Changes every part" : `${label} only`}</span>
        </span>
        <span className="text-xs font-medium text-bb-text">Edit colour</span>
      </ColorWheelTrigger>
      <div className="grid grid-cols-6 gap-2 pb-3" aria-label="Fabric colour presets">
        {KIT_FABRIC_SWATCHES.map(hex => <button key={hex} type="button" aria-label={`Color ${hex}`} aria-pressed={!mixed && hexEquals(color,hex)} onClick={() => applyColor(hex)} className={cn("aspect-square rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-bb-accent", !mixed && hexEquals(color,hex) ? "border-bb-accent ring-1 ring-bb-text/30" : "border-bb-border")} style={{backgroundColor:hex}} />)}
      </div>
    </>}
  </section>;
}
