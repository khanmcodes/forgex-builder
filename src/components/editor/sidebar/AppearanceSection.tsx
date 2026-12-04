"use client";

import {
  SidebarRow,
  SidebarSelect,
  SidebarSlider,
  SidebarToggle,
} from "./ui/SidebarControls";
import { KeyLightSection } from "./KeyLightSection";
import { DefaultSettingsSection } from "./DefaultSettingsSection";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";

const MATERIALS = ["Cotton", "Polyester", "Fleece", "Jersey", "Linen"];

type AppearanceSectionProps = {
  scene: PreviewSceneState;
  onPatch: (partial: Partial<PreviewSceneState>) => void;
};

export function AppearanceSection({ scene, onPatch }: AppearanceSectionProps) {
  return (
    <section className="border-t border-bb-border pt-1">
      <h3 className="pb-1 pt-3 text-[14px] font-semibold text-bb-text">
        Appearance
      </h3>

      <SidebarRow label="Material">
        <SidebarSelect
          value={scene.material}
          onChange={(material) => onPatch({ material })}
          options={MATERIALS}
        />
      </SidebarRow>

      <SidebarRow label="Fold shadows (AO)">
        <SidebarToggle
          label="Fold shadows"
          checked={scene.foldShadows}
          onChange={(foldShadows) => onPatch({ foldShadows })}
        />
      </SidebarRow>

      <SidebarRow label="Fabric wrinkles">
        <SidebarToggle
          label="Fabric wrinkles"
          checked={scene.fabricWrinkles}
          onChange={(fabricWrinkles) => onPatch({ fabricWrinkles })}
        />
      </SidebarRow>

      <SidebarSlider
        label="Wrinkles"
        value={scene.wrinkles}
        min={0}
        max={1}
        step={0.01}
        onChange={(wrinkles) => onPatch({ wrinkles })}
        format={(v) => v.toFixed(1)}
      />
      <SidebarSlider
        label="Texture"
        value={scene.texture}
        min={0}
        max={1}
        step={0.01}
        onChange={(texture) => onPatch({ texture })}
        format={(v) => v.toFixed(1)}
      />
      <SidebarSlider
        label="Knit size"
        value={scene.knitSize}
        min={1}
        max={4}
        step={1}
        onChange={(knitSize) => onPatch({ knitSize })}
        format={(v) => `×${Math.round(v)}`}
      />
      <SidebarSlider
        label="Brightness"
        value={scene.fabricBrightness}
        min={0}
        max={2}
        step={0.01}
        onChange={(fabricBrightness) => onPatch({ fabricBrightness })}
        format={(v) => v.toFixed(2)}
      />
      <SidebarSlider
        label="Contrast"
        value={scene.fabricContrast}
        min={0}
        max={2}
        step={0.01}
        onChange={(fabricContrast) => onPatch({ fabricContrast })}
        format={(v) => v.toFixed(2)}
      />

      <KeyLightSection
        side={scene.keyLightSide}
        height={scene.keyLightHeight}
        power={scene.keyLightPower}
        onSideChange={(keyLightSide) => onPatch({ keyLightSide })}
        onHeightChange={(keyLightHeight) => onPatch({ keyLightHeight })}
        onPowerChange={(keyLightPower) => onPatch({ keyLightPower })}
      />
      <DefaultSettingsSection />
    </section>
  );
}