"use client";

import { PreviewBackdrop } from "./PreviewBackdrop";
import { GarmentGLBViewer } from "./GarmentGLBViewer";
import {
  DEFAULT_GARMENT_GLB,
  type GarmentPreviewView,
} from "@/lib/garmentPreview";
import type { PreviewSceneState } from "@/lib/previewSceneSettings";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PrintLayer } from "@/lib/designDocument";

export type Preview3DSceneProps = {
  glbUrl?: string;
  fabricColor: string;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  studioBackdrop: boolean;
  hangerColor: string;
  labelColor: string;
  showHanger: boolean;
  previewView: GarmentPreviewView;
  view360: boolean;
  resetToken: number;
  previewScene: PreviewSceneState;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  modelId: string;
};

export function Preview3DScene({
  glbUrl = DEFAULT_GARMENT_GLB,
  fabricColor,
  colorMode,
  fabricGradient,
  backdropColor,
  backdropBrightness,
  backdropContrast,
  studioBackdrop,
  hangerColor,
  labelColor,
  showHanger,
  previewView,
  view360,
  resetToken,
  previewScene,
  layers,
  patternSide,
  modelId,
}: Preview3DSceneProps) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      <PreviewBackdrop
        backdropColor={backdropColor}
        backdropBrightness={backdropBrightness}
        backdropContrast={backdropContrast}
        studioBackdrop={studioBackdrop}
        backdropLight={previewScene.backdropLight}
        invertBackdropLight={previewScene.invertBackdropLight}
      />
      <GarmentGLBViewer
        className="absolute inset-0 z-[1]"
        glbUrl={glbUrl}
        fabricColor={fabricColor}
        colorMode={colorMode}
        fabricGradient={fabricGradient}
        hangerColor={hangerColor}
        labelColor={labelColor}
        showHanger={showHanger}
        previewView={previewView}
        view360={view360}
        resetToken={resetToken}
        studioBackdrop={studioBackdrop}
        previewScene={previewScene}
        layers={layers}
        patternSide={patternSide}
        modelId={modelId}
      />
    </div>
  );
}