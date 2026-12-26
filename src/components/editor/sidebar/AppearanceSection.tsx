"use client";

import { SidebarRow, SidebarSelect } from "./ui/SidebarControls";

import type { PreviewSceneState } from "@/lib/previewSceneSettings";

const MATERIALS = ["Cotton", "Polyester", "Fleece", "Jersey", "Linen"];

type AppearanceSectionProps = {
  scene: PreviewSceneState;
  onPatch: (partial: Partial<PreviewSceneState>) => void;
};

export function AppearanceSection({ scene, onPatch }: AppearanceSectionProps) {
  return (
    <section className="border-t border-bb-border pt-1">
      <SidebarRow label="Material">
        <SidebarSelect
          value={scene.material}
          onChange={(material) => onPatch({ material })}
          options={MATERIALS}
        />
      </SidebarRow>


    </section>
  );
}
