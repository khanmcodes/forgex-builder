"use client";
import { KeyLightSection } from "../KeyLightSection";
import {
  SidebarRow,
  SidebarSelect,
  SidebarSlider,
  SidebarToggle,
} from "../ui/SidebarControls";
import { ColorSwatches } from "../ui/ColorSwatches";
import { DefaultSettingsSection } from "../DefaultSettingsSection";
import {
  STUDIO_LIGHTING_PRESETS,
  type PreviewSceneState,
  type StudioLightingPreset,
} from "@/lib/previewSceneSettings";

const backdropSwatches = [
  "#f8f8f6",
  "#efefe9",
  "#e8e6e0",
  "#dce4ec",
  "#c8d6e5",
  "#9aa3ad",
  "#6b7078",
  "#2a2a2a",
  "#1a1a1a",
  "#e07832",
  "#7a5c9e",
  "#d4c4a8",
  "#6b2838",
  "#25282c",
  "#ffffff",
  "#c9a227",
];

type SceneTabContentProps = {
  scene: PreviewSceneState;
  onPatch: (partial: Partial<PreviewSceneState>) => void;
  backdropColor: string;
  onBackdropColorChange: (color: string) => void;
  studioBackdrop: boolean;
  onStudioBackdropChange: (v: boolean) => void;
  view360: boolean;
  onView360Change: (value: boolean) => void;
  onSaveDefaults: () => void;
  onRestoreDefaults: () => void;
  onRestoreFactory: () => void;
};

export function SceneTabContent({
  scene,
  onPatch,
  backdropColor,
  onBackdropColorChange,
  studioBackdrop,
  onStudioBackdropChange,
  view360,
  onView360Change,
  onSaveDefaults,
  onRestoreDefaults,
  onRestoreFactory,
}: SceneTabContentProps) {
  const setAutoRotate = (value: boolean) => {
    onPatch({ autoRotate3d: value });
    onView360Change(value);
  };

  return (
    <div className="flex flex-col gap-1 pb-2">
      <section>
        <h3 className="pb-2 text-[14px] font-semibold text-bb-text">Backdrop</h3>

        <SidebarRow label="Studio HDRI">
          <SidebarToggle
            label="Studio HDRI"
            checked={scene.studioHdri}
            onChange={(studioHdri) => onPatch({ studioHdri })}
          />
        </SidebarRow>

        {scene.studioHdri && (
          <>
            <SidebarRow label="Lighting">
              <SidebarSelect
                value={scene.hdriPreset}
                onChange={(v) =>
                  onPatch({ hdriPreset: v as StudioLightingPreset })
                }
                options={[...STUDIO_LIGHTING_PRESETS]}
              />
            </SidebarRow>
            <SidebarSlider
              label="HDRI intensity"
              value={scene.hdriIntensity}
              min={0}
              max={3}
              step={0.01}
              onChange={(hdriIntensity) => onPatch({ hdriIntensity })}
              format={(v) => v.toFixed(2)}
            />
            <SidebarSlider
              label="HDRI rotation"
              value={scene.hdriRotation}
              min={0}
              max={360}
              step={1}
              onChange={(hdriRotation) => onPatch({ hdriRotation })}
              format={(v) => `${Math.round(v)}°`}
            />
          </>
        )}

        <SidebarRow label="Studio backdrop">
          <SidebarToggle
            label="Studio backdrop"
            checked={studioBackdrop}
            onChange={onStudioBackdropChange}
          />
        </SidebarRow>

        <SidebarRow label="Shadow on the backdrop">
          <SidebarToggle
            label="Shadow on the backdrop"
            checked={scene.backdropShadow}
            onChange={(backdropShadow) => onPatch({ backdropShadow })}
          />
        </SidebarRow>

        <h4 className="pt-2 pb-1 text-[13px] font-medium text-bb-text">Backdrop colour</h4>
        <ColorSwatches
          className="mb-2 py-1"
          colors={backdropSwatches}
          selected={backdropColor}
          onSelect={onBackdropColorChange}
          pickerTitle="Backdrop colour"
        />
      </section>
      <KeyLightSection
        side={scene.keyLightSide}
        height={scene.keyLightHeight}
        power={scene.keyLightPower}
        onSideChange={(keyLightSide) => onPatch({ keyLightSide })}
        onHeightChange={(keyLightHeight) => onPatch({ keyLightHeight })}
        onPowerChange={(keyLightPower) => onPatch({ keyLightPower })}
      />

      <section className="border-t border-bb-border pt-2">
        <h3 className="pb-2 text-[14px] font-semibold text-bb-text">Details</h3>

        <SidebarRow label="Auto-rotate 3D">
          <SidebarToggle
            label="Auto-rotate 3D"
            checked={view360}
            onChange={setAutoRotate}
          />
        </SidebarRow>
      </section>

      <div className="mt-3 border-t border-bb-border pt-3">
        <DefaultSettingsSection
          onSave={onSaveDefaults}
          onRestore={onRestoreDefaults}
          onFactory={onRestoreFactory}
        />
      </div>
    </div>
  );
}
