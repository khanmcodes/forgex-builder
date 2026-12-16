"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pipette } from "lucide-react";
import { cn } from "@/lib/cn";
import { hexEquals, normalizeHex, pickScreenColor } from "@/lib/color";
import { SidebarRow, SidebarSegmented } from "./ui/SidebarControls";
import {
  PIECE_COLOR_TARGETS,
  SOLID_ACCENT_TARGETS,
  colorForPieceTarget,
  colorForSolidAccentTarget,
  setPieceColorTarget as applyColorToPieceTarget,
  setSolidAccentTarget,
  type PieceColorTarget,
  type PieceColors,
  type SolidAccentTarget,
} from "@/lib/pieceColors";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
import { FabricGradientEditor } from "./FabricGradientEditor";
import {
  resolveGradientStopId,
  setGradientStopColor,
  sortGradientStops,
  type FabricGradient,
} from "@/lib/fabricGradient";

const swatches = [
  "#f5f5f5",
  "#1a1a1a",
  "#5a6b52",
  "#3d5a45",
  "#2f4538",
  "#8B3A3B",
  "#c45c4a",
  "#d4a574",
  "#4a6fa5",
  "#6b4c9a",
];

type FabricSectionProps = {
  fabricColor: string;
  onFabricColorChange: (color: string) => void;
  pieceColors: PieceColors;
  onPieceColorsChange: (colors: PieceColors) => void;
  colorMode: "solid" | "gradient";
  onColorModeChange: (mode: "solid" | "gradient") => void;
  fabricGradient: FabricGradient;
  onFabricGradientChange: (gradient: FabricGradient) => void;
};

export function FabricSection({
  fabricColor,
  onFabricColorChange,
  pieceColors,
  onPieceColorsChange,
  colorMode,
  onColorModeChange,
  fabricGradient,
  onFabricGradientChange,
}: FabricSectionProps) {
  const [selectedGradientStopId, setSelectedGradientStopId] = useState("");
  const [pieceColorTarget, setPieceColorTargetSelection] =
    useState<PieceColorTarget>("all");
  const [accentTarget, setAccentTarget] =
    useState<SolidAccentTarget>("accents");
  /** In gradient mode: edit body gradient stops vs sleeve/collar solids. */
  const [gradientEditFocus, setGradientEditFocus] = useState<
    "body" | "accents"
  >("body");

  useEffect(() => {
    if (colorMode !== "gradient") return;
    setSelectedGradientStopId((current) =>
      resolveGradientStopId(fabricGradient, current),
    );
  }, [colorMode, fabricGradient]);

  const activeColor = useMemo(() => {
    if (colorMode === "solid") {
      return normalizeHex(colorForPieceTarget(pieceColors, pieceColorTarget));
    }
    if (gradientEditFocus === "accents") {
      return normalizeHex(colorForSolidAccentTarget(pieceColors, accentTarget));
    }
    const stop = fabricGradient.stops.find(
      (entry) => entry.id === selectedGradientStopId,
    );
    return normalizeHex(
      stop?.color ?? sortGradientStops(fabricGradient.stops)[0]?.color ?? fabricColor,
    );
  }, [
    accentTarget,
    colorMode,
    fabricColor,
    fabricGradient,
    gradientEditFocus,
    pieceColorTarget,
    pieceColors,
    selectedGradientStopId,
  ]);

  const applyActiveColor = useCallback(
    (hex: string) => {
      const normalized = normalizeHex(hex);
      if (colorMode === "solid") {
        if (pieceColorTarget === "all") {
          onFabricColorChange(normalized);
        } else {
          onPieceColorsChange(
            applyColorToPieceTarget(pieceColors, pieceColorTarget, normalized),
          );
        }
        return;
      }
      if (gradientEditFocus === "accents") {
        onPieceColorsChange(
          setSolidAccentTarget(pieceColors, accentTarget, normalized),
        );
        return;
      }
      const stopId = resolveGradientStopId(
        fabricGradient,
        selectedGradientStopId,
      );
      if (!stopId) return;
      onFabricGradientChange(
        setGradientStopColor(fabricGradient, stopId, normalized),
      );
    },
    [
      accentTarget,
      colorMode,
      fabricGradient,
      gradientEditFocus,
      onFabricColorChange,
      onFabricGradientChange,
      onPieceColorsChange,
      pieceColorTarget,
      pieceColors,
      selectedGradientStopId,
    ],
  );

  return (
    <section>
      <h3 className="mb-0.5 text-[14px] font-semibold text-bb-text">Fabric</h3>
      <p className="mb-2.5 text-[11px] uppercase tracking-wide text-bb-muted">
        T-SHIRT FLAT / MEN&apos;S CREW NECK
      </p>

      <div className="mb-3 flex flex-wrap gap-2">
        {swatches.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Color ${color}`}
            onClick={() => applyActiveColor(color)}
            className={cn(
              "h-7 w-7 rounded-full border-2 transition-transform hover:scale-105",
              hexEquals(activeColor, color) ? "border-white" : "border-transparent",
            )}
            style={{ backgroundColor: color }}
          />
        ))}
        <ColorWheelTrigger
          className="h-7 w-7"
          title={
            colorMode === "gradient"
              ? gradientEditFocus === "accents"
                ? "Accent colour"
                : "Gradient stop colour"
              : "Fabric colour"
          }
          value={activeColor}
          onApply={applyActiveColor}
        />
        <button
          type="button"
          aria-label="Eyedropper"
          onClick={async () => {
            const picked = await pickScreenColor();
            if (picked) applyActiveColor(picked);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-bb-border bg-bb-surface text-bb-muted hover:text-bb-text"
        >
          <Pipette className="h-[15px] w-[15px]" />
        </button>
      </div>

      <SidebarRow label="Colour" className="pb-1 pt-2">
        <SidebarSegmented
          value={colorMode}
          onChange={(v) => onColorModeChange(v as "solid" | "gradient")}
          options={[
            { value: "solid", label: "Solid" },
            { value: "gradient", label: "Gradient" },
          ]}
        />
      </SidebarRow>

      {colorMode === "solid" && (
        <SidebarRow label="Apply to" className="py-1">
          <div className="relative w-full max-w-[172px]">
            <select
              value={pieceColorTarget}
              onChange={(e) =>
                setPieceColorTargetSelection(e.target.value as PieceColorTarget)
              }
              className="w-full cursor-pointer appearance-none rounded-lg border border-bb-border bg-bb-surface py-2 pl-3 pr-9 text-[13px] text-bb-text outline-none hover:bg-bb-surface-raised focus:border-ring focus:ring-2 focus:ring-ring/30"
            >
              {PIECE_COLOR_TARGETS.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
        </SidebarRow>
      )}

      {colorMode === "gradient" && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] text-bb-muted">
            Gradient applies to front &amp; back. Sleeves and collar stay solid.
          </p>

          <SidebarRow label="Editing" className="py-1">
            <SidebarSegmented
              value={gradientEditFocus}
              onChange={(v) =>
                setGradientEditFocus(v as "body" | "accents")
              }
              options={[
                { value: "body", label: "Body" },
                { value: "accents", label: "Accents" },
              ]}
            />
          </SidebarRow>

          {gradientEditFocus === "body" ? (
            <FabricGradientEditor
              gradient={fabricGradient}
              onChange={onFabricGradientChange}
              selectedStopId={resolveGradientStopId(
                fabricGradient,
                selectedGradientStopId,
              )}
              onSelectedStopIdChange={setSelectedGradientStopId}
            />
          ) : (
            <SidebarRow label="Apply to" className="py-1">
              <div className="relative w-full max-w-[172px]">
                <select
                  value={accentTarget}
                  onChange={(e) =>
                    setAccentTarget(e.target.value as SolidAccentTarget)
                  }
                  className="w-full cursor-pointer appearance-none rounded-lg border border-bb-border bg-bb-surface py-2 pl-3 pr-9 text-[13px] text-bb-text outline-none hover:bg-bb-surface-raised focus:border-ring focus:ring-2 focus:ring-ring/30"
                >
                  {SOLID_ACCENT_TARGETS.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </div>
            </SidebarRow>
          )}
        </div>
      )}
    </section>
  );
}
