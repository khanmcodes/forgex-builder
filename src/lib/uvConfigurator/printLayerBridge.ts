import { patternSheetRotationDegFor3d } from "./piecePreviewSheetRotation";
import type { PrintLayer, PatternPieceId } from "@/lib/designDocument";
import { visibleLayersFor3d } from "@/lib/designDocument";
import {
  resolvePieceUvMapping,
  uvCenterToPieceTopLeftMm as uvCenterToPieceTopLeftMmCalibrated,
  uvRectForLayer,
} from "@/lib/printUvCalibration";
import { PIECE_TO_ELEMENT } from "./constants";
import type { UvDecal } from "./types";
import { textFontSizeMm } from "@/lib/textLayerMeasure";

export function printLayersToUvDecals(
  layers: PrintLayer[],
  modelId: string,
  side: "outside" | "inside",
): UvDecal[] {
  return visibleLayersFor3d(layers, side)
    .map((layer) => printLayerToUvDecal(layer, modelId, side))
    .filter((d): d is UvDecal => d != null)
    .flatMap((decal) => {
      if (decal.region !== "NECK" || side !== "outside" || !decal.clip) return [decal];
      // Repeat across the physical seam, clipped to the outer collar island.
      const period = decal.clip.u1 - decal.clip.u0;
      return [-1, 0, 1].map((turn) => ({
        ...decal,
        id: `${decal.id}:collar:${turn}`,
        u: decal.u + turn * period,
      }));
    });
}

export function printLayerToUvDecal(
  layer: PrintLayer,
  modelId: string,
  side: "outside" | "inside",
): UvDecal | null {
  const mapping = resolvePieceUvMapping(modelId, layer.pieceId, side);
  const rect = uvRectForLayer(layer.pieceId, layer.transform, modelId, {
    side,
  });
  if (!mapping || !rect) return null;

  const pieceId = layer.pieceId as PatternPieceId;
  const s = mapping.s;

  /**
   * Decal w/h stay in pattern space (widthMm × heightMm × shared scale).
   * Sleeve UV axis-swap is applied only as rotation so drawDecal still lays
   * out wide text in a wide box — using the swapped UV AABB as w/h was
   * squashing sleeve text into a tall narrow box and shrinking it.
   */
  const minimum = pieceId === "neck-rib" ? 1e-6 : 0.005;
  const wUv = Math.max(minimum, layer.transform.widthMm * s);
  const h = Math.max(minimum, layer.transform.heightMm * s);
  let rot = (layer.transform.rotationDeg * Math.PI) / 180;
  const sheetDeg = patternSheetRotationDegFor3d(pieceId);
  if (sheetDeg) {
    rot += (-sheetDeg * Math.PI) / 180;
  }

  const u = (rect.u0 + rect.u1) / 2;
  const v = (rect.v0 + rect.v1) / 2;
  const region = PIECE_TO_ELEMENT[pieceId];
  const clip = {
    u0: rect.clip.u0,
    v0: rect.clip.v0,
    u1: rect.clip.u1,
    v1: rect.clip.v1,
  };
  if (layer.type === "text") {
    const boxH = Math.max(1, layer.transform.heightMm);
    const fontMm = textFontSizeMm(layer.fontSize);
    const textHeightUv = h * (fontMm / boxH);
    return {
      id: layer.id,
      type: "text",
      u,
      v,
      w: wUv,
      h,
      clip,
      scaleV: mapping.scaleV,
      scaleU: mapping.scaleU,
      textHeightUv,
      boxHeightMm: boxH,
      fontSize: layer.fontSize,
      lineHeight: layer.lineHeight,
      letterSpacing: layer.letterSpacing,
      align: layer.align,
      uppercase: layer.uppercase,
      italic: layer.italic,
      rot,
      region,
      text: layer.text,
      font: layer.fontFamily,
      fontWeight: layer.fontWeight,
      color: layer.fill,
      mirrored: Boolean(layer.mirrored),
    };
  }

  if (layer.type === "image") {
    return {
      id: layer.id,
      type: "logo",
      u,
      v,
      w: wUv,
      h,
      clip,
      scaleV: mapping.scaleV,
      scaleU: mapping.scaleU,
      rot,
      region,
      src: layer.src,
      mirrored: Boolean(layer.mirrored),
    };
  }

  return null;
}

export function uvCenterToPieceTopLeftMm(
  pieceId: PatternPieceId,
  u: number,
  v: number,
  widthMm: number,
  heightMm: number,
  modelId: string,
  side: "outside" | "inside",
): { xMm: number; yMm: number } | null {
  return uvCenterToPieceTopLeftMmCalibrated(
    pieceId,
    u,
    v,
    widthMm,
    heightMm,
    modelId,
    side,
  );
}
