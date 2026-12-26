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
  // Use the same mm-to-UV transform for the layer centre, its extents and
  // the sewing outline. Sleeve axes rotate before the atlas stretch.
  const sheetRotation = -patternSheetRotationDegFor3d(pieceId) * Math.PI / 180;
  const rot = sheetRotation + layer.transform.rotationDeg * Math.PI / 180;
  const u = (rect.u0 + rect.u1) / 2;
  const v = (rect.v0 + rect.v1) / 2;
  const region = PIECE_TO_ELEMENT[pieceId];
  const clip = {
    u0: rect.clip.u0,
    v0: rect.clip.v0,
    u1: rect.clip.u1,
    v1: rect.clip.v1,
  };
  if (layer.type === "shape") return null;
  return {
    id: layer.id,
    type: layer.type === "text" ? "text" : "logo",
    layer,
    u,
    v,
    w: layer.transform.widthMm * mapping.s,
    h: layer.transform.heightMm * mapping.s,
    clip,
    scaleU: mapping.scaleU,
    scaleV: mapping.scaleV,
    sheetRotation,
    rot,
    region,
    mirrored: layer.type === "text" && Boolean(layer.mirrored),
  };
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
