"use client";
import {
  SidebarRow,
  SidebarSelect,
  SidebarSlider,
  SidebarToggle,
} from "../ui/SidebarControls";
import { ColorSwatches } from "../ui/ColorSwatches";
import { DefaultSettingsSection } from "../DefaultSettingsSection";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";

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
  "#34373c",
  "#ffffff",
  "#c9a227",
];

const hangerSwatches = [
  "#f5f5f5",
  "#2c2c30",
  "#8b6914",
  "#6b4a32",
  "#b8bcc2",
  "#d4af5a",
];

const labelSwatches = ["#ffffff", "#f5f0e6", "#1a1a1a"];

const BACKDROP_LIGHTS = [
  "Leaf shadows",
  "Soft gradient",
  "Studio grey",
  "Window light",
  "Dappled sun",
  "Spotlight",
  "None",
] as const;

const LABEL_SHAPES = ["Small woven", "Large woven", "Printed", "Heat transfer"];

type SceneTabContentProps = {
  scene: PreviewSceneState;
  onPatch: (partial: Partial<PreviewSceneState>) => void;
  backdropColor: string;
  onBackdropColorChange: (color: string) => void;
  backdropBrightness: number;
  onBackdropBrightnessChange: (n: number) => void;
  backdropContrast: number;
  onBackdropContrastChange: (n: number) => void;
  studioBackdrop: boolean;
  onStudioBackdropChange: (v: boolean) => void;
  hangerColor: string;
  onHangerColorChange: (color: string) => void;
  showHanger: boolean;
  onShowHangerChange: (v: boolean) => void;
  labelColor: string;
  onLabelColorChange: (color: string) => void;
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
  backdropBrightness,
  onBackdropBrightnessChange,
  backdropContrast,
  onBackdropContrastChange,
  studioBackdrop,
  onStudioBackdropChange,
  hangerColor,
  onHangerColorChange,
  showHanger,
  onShowHangerChange,
  labelColor,
  onLabelColorChange,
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

        <ColorSwatches
          className="mb-2 py-1"
          colors={backdropSwatches}
          selected={backdropColor}
          onSelect={onBackdropColorChange}
          pickerTitle="Backdrop colour"
        />

        <SidebarRow label="Backdrop light">
          <SidebarSelect
            value={scene.backdropLight}
            onChange={(backdropLight) =>
              onPatch({
                backdropLight: backdropLight as PreviewSceneState["backdropLight"],
              })
            }
            options={[...BACKDROP_LIGHTS]}
          />
        </SidebarRow>

        <SidebarRow label="Invert light">
          <SidebarToggle
            label="Invert light"
            checked={scene.invertBackdropLight}
            onChange={(invertBackdropLight) => onPatch({ invertBackdropLight })}
          />
        </SidebarRow>

        <SidebarSlider
          label="Backdrop brightness"
          value={backdropBrightness}
          min={0}
          max={2}
          step={0.01}
          onChange={onBackdropBrightnessChange}
          format={(v) => v.toFixed(2)}
        />
        <SidebarSlider
          label="Backdrop contrast"
          value={backdropContrast}
          min={0}
          max={2}
          step={0.01}
          onChange={onBackdropContrastChange}
          format={(v) => v.toFixed(2)}
        />
      </section>

      <section className="border-t border-bb-border pt-2">
        <h3 className="pb-2 text-[14px] font-semibold text-bb-text">Hanger</h3>

        <SidebarRow label="Show hanger">
          <SidebarToggle
            label="Show hanger"
            checked={showHanger}
            onChange={onShowHangerChange}
          />
        </SidebarRow>

        <ColorSwatches
          colors={hangerSwatches}
          selected={hangerColor}
          onSelect={onHangerColorChange}
          showPicker
          pickerTitle="Hanger colour"
        />
      </section>

      <section className="border-t border-bb-border pt-2">
        <h3 className="pb-2 text-[14px] font-semibold text-bb-text">Details</h3>

        <SidebarRow label="Neck label">
          <SidebarToggle
            label="Neck label"
            checked={scene.neckLabel}
            onChange={(neckLabel) => onPatch({ neckLabel })}
          />
        </SidebarRow>

        <SidebarRow label="Label shape">
          <SidebarSelect
            value={scene.labelShape}
            onChange={(labelShape) =>
              onPatch({
                labelShape: labelShape as PreviewSceneState["labelShape"],
              })
            }
            options={LABEL_SHAPES}
          />
        </SidebarRow>

        <ColorSwatches
          className="mb-1"
          colors={labelSwatches}
          selected={labelColor}
          onSelect={onLabelColorChange}
          size="sm"
          pickerTitle="Label colour"
        />

        <SidebarRow label="Auto-rotate 3D">
          <SidebarToggle
            label="Auto-rotate 3D"
            checked={view360}
            onChange={setAutoRotate}
          />
        </SidebarRow>

        <SidebarRow label="Pattern markings">
          <SidebarToggle
            label="Pattern markings"
            checked={scene.patternMarkings}
            onChange={(patternMarkings) => onPatch({ patternMarkings })}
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