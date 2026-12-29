"use client";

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
  return (
    <section className="space-y-3">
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
    </section>
  );
}
