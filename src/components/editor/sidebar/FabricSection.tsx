"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pipette } from "lucide-react";
import { cn } from "@/lib/cn";
import { hexEquals, normalizeHex, pickScreenColor } from "@/lib/color";
import {
  SidebarRow,
  SidebarSelect,
  SidebarSegmented,
  SidebarSlider,
  SidebarToggle,
} from "./ui/SidebarControls";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";
import { FabricGradientEditor } from "./FabricGradientEditor";
import {
  resolveGradientStopId,
  setGradientStopColor,
  sortGradientStops,
  type FabricGradient,
} from "@/lib/fabricGradient";
import { FABRIC_WASH_OPTIONS, normalizeFabricWash } from "@/lib/fabricWash";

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
  colorMode: "solid" | "gradient";
  onColorModeChange: (mode: "solid" | "gradient") => void;
  fabricGradient: FabricGradient;
  onFabricGradientChange: (gradient: FabricGradient) => void;
  wash: string;
  onWashChange: (wash: string) => void;
  washStrength: number;
  onWashStrengthChange: (n: number) => void;
  washSpotSize: number;
  onWashSpotSizeChange: (n: number) => void;
  washPrintsToo: boolean;
  onWashPrintsTooChange: (v: boolean) => void;
};

export function FabricSection({
  fabricColor,
  onFabricColorChange,
  colorMode,
  onColorModeChange,
  fabricGradient,
  onFabricGradientChange,
  wash,
  onWashChange,
  washStrength,
  onWashStrengthChange,
  washSpotSize,
  onWashSpotSizeChange,
  washPrintsToo,
  onWashPrintsTooChange,
}: FabricSectionProps) {
  const [selectedGradientStopId, setSelectedGradientStopId] = useState("");

  useEffect(() => {
    if (colorMode !== "gradient") return;
    setSelectedGradientStopId((current) =>
      resolveGradientStopId(fabricGradient, current),
    );
  }, [colorMode, fabricGradient]);

  const activeColor = useMemo(() => {
    if (colorMode === "solid") return normalizeHex(fabricColor);
    const stop = fabricGradient.stops.find(
      (entry) => entry.id === selectedGradientStopId,
    );
    return normalizeHex(
      stop?.color ?? sortGradientStops(fabricGradient.stops)[0]?.color ?? fabricColor,
    );
  }, [colorMode, fabricColor, fabricGradient, selectedGradientStopId]);

  const applyActiveColor = useCallback(
    (hex: string) => {
      const normalized = normalizeHex(hex);
      if (colorMode === "solid") {
        onFabricColorChange(normalized);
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
      colorMode,
      fabricGradient,
      onFabricColorChange,
      onFabricGradientChange,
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
              ? "Gradient stop colour"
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

      {colorMode === "gradient" && (
        <FabricGradientEditor
          gradient={fabricGradient}
          onChange={onFabricGradientChange}
          selectedStopId={resolveGradientStopId(
            fabricGradient,
            selectedGradientStopId,
          )}
          onSelectedStopIdChange={setSelectedGradientStopId}
        />
      )}

      <SidebarRow label="Wash" className="pt-0">
        <SidebarSelect
          className="max-w-[196px]"
          value={normalizeFabricWash(wash)}
          onChange={onWashChange}
          options={[...FABRIC_WASH_OPTIONS]}
        />
      </SidebarRow>

      {normalizeFabricWash(wash) !== "None" && (
        <>
          <SidebarSlider
            label="Wash strength"
            value={washStrength}
            min={0}
            max={100}
            step={1}
            onChange={onWashStrengthChange}
            format={(v) => `${Math.round(v)}%`}
          />
          <SidebarSlider
            label="Spot size"
            value={washSpotSize}
            min={0}
            max={100}
            step={1}
            onChange={onWashSpotSizeChange}
            format={(v) => `${Math.round(v)}%`}
          />
          <SidebarRow label="Wash prints too">
            <SidebarToggle
              label="Wash prints too"
              checked={washPrintsToo}
              onChange={onWashPrintsTooChange}
            />
          </SidebarRow>
        </>
      )}
    </section>
  );
}