"use client";

import { Pipette } from "lucide-react";
import { cn } from "@/lib/cn";
import { hexEquals, normalizeHex } from "@/lib/color";
import { SidebarRow, SidebarSelect, SidebarSegmented } from "./ui/SidebarControls";
import { ColorWheelTrigger } from "./ui/ColorPickerPopover";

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
  wash: string;
  onWashChange: (wash: string) => void;
};

const WASH_OPTIONS = ["None", "Light", "Medium", "Heavy", "Vintage"];

export function FabricSection({
  fabricColor,
  onFabricColorChange,
  colorMode,
  onColorModeChange,
  wash,
  onWashChange,
}: FabricSectionProps) {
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
            onClick={() => onFabricColorChange(normalizeHex(color))}
            className={cn(
              "h-7 w-7 rounded-full border-2 transition-transform hover:scale-105",
              hexEquals(fabricColor, color) ? "border-white" : "border-transparent",
            )}
            style={{ backgroundColor: color }}
          />
        ))}
        <ColorWheelTrigger
          className="h-7 w-7"
          title="Fabric colour"
          value={normalizeHex(fabricColor)}
          onApply={(hex) => onFabricColorChange(normalizeHex(hex))}
        />
        <button
          type="button"
          aria-label="Eyedropper"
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

      <SidebarRow label="Wash" className="pt-0">
        <SidebarSelect value={wash} onChange={onWashChange} options={WASH_OPTIONS} />
      </SidebarRow>
    </section>
  );
}