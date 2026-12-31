"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { FabricGradient } from "@/lib/fabricGradient";
import type { PrintLayer } from "@/lib/designDocument";
import type { PieceColors } from "@/lib/pieceColors";
import { pieceColorsAreUniform } from "@/lib/pieceColors";
import { adjustFabricColor } from "@/lib/fabricColor";
import type { CustomizePanel } from "@/lib/uvConfigurator/types";
import { useDesignTexture } from "@/hooks/useDesignTexture";
import {
  applyCustomizePanelsToSvg,
  extractCustomizeData,
  parseSvgDocument,
  serializeSvgToBlobUrl,
} from "@/lib/uvConfigurator/svgCustomize";
import { pieceColorsToCustomizePanels } from "@/lib/uvConfigurator/pieceColorsBridge";
import { printLayersToUvDecals } from "@/lib/uvConfigurator/printLayerBridge";
import { applyDesignTextureToMesh } from "@/lib/uvConfigurator/designTexture";

type Props = {
  printMesh: THREE.Mesh | null;
  uvLayoutSvg: string | null;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
  modelId: string;
  customizePanels: CustomizePanel[] | null;
  fabricBrightness: number;
  fabricContrast: number;
};

export function UvDesignTextureComposer({
  printMesh,
  uvLayoutSvg,
  fabricColor,
  pieceColors,
  colorMode,
  fabricGradient,
  layers,
  patternSide,
  modelId,
  customizePanels,
  fabricBrightness,
  fabricContrast,
}: Props) {
  const blobRef = useRef<string | null>(null);
  const [svgBlobUrl, setSvgBlobUrl] = useState<string | null>(null);

  const decals = useMemo(
    () => printLayersToUvDecals(layers, modelId, patternSide),
    [layers, modelId, patternSide],
  );

  /** Unmapped atlas fill only — panel colours are painted per UV window. */
  const baseFabricColor = useMemo(() => {
    if (colorMode !== "solid") return null;
    const hex = pieceColorsAreUniform(pieceColors)
      ? pieceColors.front ?? pieceColors["hoodie-front"]
      : fabricColor;
    return adjustFabricColor(hex, fabricBrightness, fabricContrast);
  }, [
    colorMode,
    pieceColors,
    fabricColor,
    fabricBrightness,
    fabricContrast,
  ]);

  const fabricOpts = useMemo(
    () => ({
      pieceColors,
      colorMode,
      fabricGradient,
      fabricBrightness,
      fabricContrast,
    }),
    [pieceColors, colorMode, fabricGradient, fabricBrightness, fabricContrast],
  );

  useEffect(() => {
    let cancelled = false;
    if (!uvLayoutSvg) return;
    void fetch(uvLayoutSvg)
      .then((r) => r.text())
      .then((text) => {
        if (cancelled) return;
        const doc = parseSvgDocument(text);
        const base = customizePanels ?? extractCustomizeData(doc);
        const panels = pieceColorsToCustomizePanels(
          base,
          pieceColors,
          colorMode,
          fabricGradient,
        );
        applyCustomizePanelsToSvg(doc, panels);
        const url = serializeSvgToBlobUrl(doc);
        if (blobRef.current) URL.revokeObjectURL(blobRef.current);
        blobRef.current = url;
        setSvgBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) setSvgBlobUrl(null);
      });
    return () => {
      cancelled = true;
      if (blobRef.current) {
        URL.revokeObjectURL(blobRef.current);
        blobRef.current = null;
      }
    };
  }, [uvLayoutSvg, pieceColors, colorMode, fabricGradient, customizePanels]);

  const { texture } = useDesignTexture({
    svgBlobUrl,
    decals,
    baseFabricColor,
    fabricOpts,
  });

  useEffect(() => {
    if (!printMesh || !texture) return;
    applyDesignTextureToMesh(printMesh, texture);
  }, [printMesh, texture]);

  return null;
}
