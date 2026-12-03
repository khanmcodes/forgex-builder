"use client";

import { Pipette } from "lucide-react";
import { cn } from "@/lib/cn";
import { hexEquals, normalizeHex, pickScreenColor } from "@/lib/color";
import { ColorWheelTrigger } from "./ColorPickerPopover";

type ColorSwatchesProps = {
  colors: string[];
  selected: string;
  onSelect: (color: string) => void;
  className?: string;
  size?: "sm" | "md";
  showPicker?: boolean;
  pickerTitle?: string;
};

export function ColorSwatches({
  colors,
  selected,
  onSelect,
  className,
  size = "md",
  showPicker = true,
  pickerTitle = "Colour",
}: ColorSwatchesProps) {
  const dot = size === "sm" ? "h-6 w-6" : "h-7 w-7";
  const normalizedSelected = normalizeHex(selected);

  const handleSelect = (color: string) => {
    onSelect(normalizeHex(color));
  };

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`Color ${color}`}
          onClick={() => handleSelect(color)}
          className={cn(
            "rounded-full border-2 transition-transform hover:scale-105",
            dot,
            hexEquals(color, normalizedSelected)
              ? "border-bb-accent"
              : "border-transparent",
          )}
          style={{ backgroundColor: color }}
        />
      ))}
      {showPicker && (
        <>
          <ColorWheelTrigger
            className={cn(
              dot,
              !colors.some((c) => hexEquals(c, normalizedSelected)) &&
                "ring-2 ring-bb-accent ring-offset-1 ring-offset-bb-panel",
            )}
            title={pickerTitle}
            value={normalizedSelected}
            onApply={handleSelect}
          />
          <button
            type="button"
            aria-label="Eyedropper"
            onClick={async () => {
              const picked = await pickScreenColor();
              if (picked) handleSelect(picked);
            }}
            className={cn(
              "flex items-center justify-center rounded-full border border-dashed border-bb-border bg-bb-surface text-bb-muted hover:text-bb-text",
              dot,
            )}
          >
            <Pipette className="h-[15px] w-[15px]" />
          </button>
        </>
      )}
    </div>
  );
}