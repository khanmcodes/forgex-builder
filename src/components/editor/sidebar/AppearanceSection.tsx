"use client";

import { SidebarRow, SidebarSelect } from "./ui/SidebarControls";

const MATERIALS = ["Cotton", "Polyester", "Fleece", "Jersey", "Linen"];

export function AppearanceSection({ material, onChange }: { material: string; onChange: (value: string) => void }) {
  return (
    <section className="pt-2">
      <SidebarRow label="Material">
        <SidebarSelect
          aria-label="Fabric material"
          value={material}
          onChange={onChange}
          options={MATERIALS}
        />
      </SidebarRow>
    </section>
  );
}
