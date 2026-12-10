"use client";

import { SidebarRow, SidebarSelect } from "./ui/SidebarControls";
import { KeyLightSection } from "./KeyLightSection";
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
        Material
      </h3>

      <SidebarRow label="Material">
        <SidebarSelect
          value={scene.material}
          onChange={(material) => onPatch({ material })}
          options={MATERIALS}
        />
      </SidebarRow>

      <KeyLightSection
        side={scene.keyLightSide}
        height={scene.keyLightHeight}
        power={scene.keyLightPower}
        onSideChange={(keyLightSide) => onPatch({ keyLightSide })}
        onHeightChange={(keyLightHeight) => onPatch({ keyLightHeight })}
        onPowerChange={(keyLightPower) => onPatch({ keyLightPower })}
      />
    </section>
  );
}
