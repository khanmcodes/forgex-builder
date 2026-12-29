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
import type { PieceColors } from "@/lib/pieceColors";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";

export type Preview3DSceneProps = {
  glbUrl?: string;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  studioBackdrop: boolean;
  labelColor: string;
  previewView: GarmentPreviewView;
  view360: boolean;
  resetToken: number;
  previewScene: PreviewSceneState;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  modelId: string;
  uvCustomizePanels?: CustomizePanel[] | null;
};

export function Preview3DScene({
  glbUrl = DEFAULT_GARMENT_GLB,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
  backdropColor,
  backdropBrightness,
  backdropContrast,
  studioBackdrop,
  labelColor,
  previewView,
  view360,
  resetToken,
  previewScene,
  layers,
  patternSide,
  modelId,
  uvCustomizePanels = null,
}: Preview3DSceneProps) {
  return (
    <div className="bb-model-stage relative h-full w-full overflow-hidden bg-transparent">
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
        pieceColors={pieceColors}
        colorMode={colorMode}
        fabricGradient={fabricGradient}
        labelColor={labelColor}
        previewView={previewView}
        view360={view360}
        resetToken={resetToken}
        studioBackdrop={studioBackdrop}
        previewScene={previewScene}
        layers={layers}
        patternSide={patternSide}
        modelId={modelId}
        uvCustomizePanels={uvCustomizePanels}
      />
    </div>
  );
}