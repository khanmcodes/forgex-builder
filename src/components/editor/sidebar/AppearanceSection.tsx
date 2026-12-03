"use client";

import { useState } from "react";
import {
  SidebarRow,
  SidebarSelect,
  SidebarSlider,
  SidebarToggle,
} from "./ui/SidebarControls";
import { KeyLightSection } from "./KeyLightSection";
import { DefaultSettingsSection } from "./DefaultSettingsSection";

const MATERIALS = ["Cotton", "Polyester", "Fleece", "Jersey", "Linen"];

export function AppearanceSection() {
  const [material, setMaterial] = useState("Cotton");
  const [foldShadows, setFoldShadows] = useState(true);
  const [fabricWrinkles, setFabricWrinkles] = useState(true);
  const [wrinkles, setWrinkles] = useState(0.5);
  const [texture, setTexture] = useState(0.5);
  const [knitSize, setKnitSize] = useState(3);
  const [brightness, setBrightness] = useState(1);
  const [contrast, setContrast] = useState(1);

  return (
    <section className="border-t border-bb-border pt-1">
      <h3 className="pb-1 pt-3 text-[14px] font-semibold text-bb-text">
        Appearance
      </h3>

      <SidebarRow label="Material">
        <SidebarSelect
          value={material}
          onChange={setMaterial}
          options={MATERIALS}
        />
      </SidebarRow>

      <SidebarRow label="Fold shadows (AO)">
        <SidebarToggle
          label="Fold shadows"
          checked={foldShadows}
          onChange={setFoldShadows}
        />
      </SidebarRow>

      <SidebarRow label="Fabric wrinkles">
        <SidebarToggle
          label="Fabric wrinkles"
          checked={fabricWrinkles}
          onChange={setFabricWrinkles}
        />
      </SidebarRow>

      <SidebarSlider
        label="Wrinkles"
        value={wrinkles}
        min={0}
        max={1}
        step={0.01}
        onChange={setWrinkles}
        format={(v) => v.toFixed(1)}
      />
      <SidebarSlider
        label="Texture"
        value={texture}
        min={0}
        max={1}
        step={0.01}
        onChange={setTexture}
        format={(v) => v.toFixed(1)}
      />
      <SidebarSlider
        label="Knit size"
        value={knitSize}
        min={1}
        max={4}
        step={1}
        onChange={setKnitSize}
        format={(v) => `×${Math.round(v)}`}
      />
      <SidebarSlider
        label="Brightness"
        value={brightness}
        min={0}
        max={2}
        step={0.01}
        onChange={setBrightness}
        format={(v) => v.toFixed(2)}
      />
      <SidebarSlider
        label="Contrast"
        value={contrast}
        min={0}
        max={2}
        step={0.01}
        onChange={setContrast}
        format={(v) => v.toFixed(2)}
      />

      <KeyLightSection />
      <DefaultSettingsSection />
    </section>
  );
}