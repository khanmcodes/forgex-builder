"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { SidebarSlider } from "./ui/SidebarControls";

type KeyLightSectionProps = {
  side: number;
  height: number;
  power: number;
  onSideChange: (value: number) => void;
  onHeightChange: (value: number) => void;
  onPowerChange: (value: number) => void;
};

export function KeyLightSection({
  side,
  height,
  power,
  onSideChange,
  onHeightChange,
  onPowerChange,
}: KeyLightSectionProps) {
  const [open, setOpen] = useState(true);

  return (
    <section className="border-t border-bb-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="bb-button flex w-full items-center justify-between px-2 py-3 text-left"
        aria-expanded={open}
      >
        <span className="text-[14px] font-semibold text-bb-text">Key light</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-bb-muted transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className="pb-1">
          <SidebarSlider
            label="Side"
            value={side}
            min={0}
            max={360}
            step={1}
            onChange={onSideChange}
            format={(v) => `${Math.round(v)}°`}
          />
          <SidebarSlider
            label="Height"
            value={height}
            min={0}
            max={90}
            step={1}
            onChange={onHeightChange}
            format={(v) => `${Math.round(v)}°`}
          />
          <SidebarSlider
            label="Power"
            value={power}
            min={0}
            max={10}
            step={0.1}
            onChange={onPowerChange}
            format={(v) => v.toFixed(1)}
          />
        </div>
      )}
    </section>
  );
}