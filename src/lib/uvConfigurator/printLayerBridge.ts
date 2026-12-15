import {
  MM_PER_CM,
  PATTERN_PIECES,
} from "@/components/editor/sewing-pattern/patternData";
import { patternSheetRotationDegFor3d } from "./piecePreviewSheetRotation";
import type { PrintLayer, PatternPieceId } from "@/lib/designDocument";
import { visibleLayersFor3d } from "@/lib/designDocument";
import { getPieceUvWindow, uvRectForLayer } from "@/lib/printUvCalibration";
import { sleeveUsesSwappedUvAxes } from "./pieceSleeveUvAxes";
import { normalizedUToPieceX } from "./pieceUvMapping";
import { PIECE_TO_ELEMENT } from "./constants";
import type { UvDecal } from "./types";
import { textFontSizeMm } from "@/lib/textLayerMeasure";

/**
 * Sleeve UV rects already swap X/Y into U/V; only rotate glyph paint so
 * text/images read like the sewing pattern (no second width/height swap).
 */
function applySheetRotationToDecalGeometry(
  pieceId: PatternPieceId,
  rotRad: number,
  wUv: number,
  hUv: number,
): { rot: number; wUv: number; hUv: number } {
  const sheetDeg = patternSheetRotationDegFor3d(pieceId);
  if (!sheetDeg) return { rot: rotRad, wUv, hUv };
  return {
    rot: rotRad + (-sheetDeg * Math.PI) / 180,
    wUv,
    hUv,
  };
}

export function printLayersToUvDecals(
  layers: PrintLayer[],
  modelId: string,
  side: "outside" | "inside",
): UvDecal[] {
  return visibleLayersFor3d(layers, side)
    .map((layer) => printLayerToUvDecal(layer, modelId, side))
    .filter((d): d is UvDecal => d != null);
}

export function printLayerToUvDecal(
  layer: PrintLayer,
  modelId: string,
  side: "outside" | "inside",
): UvDecal | null {
  const rect = uvRectForLayer(layer.pieceId, layer.transform, modelId, {
    side,
  });
  if (!rect) return null;
  const u = (rect.u0 + rect.u1) / 2;
  const v = (rect.v0 + rect.v1) / 2;
  let wUv = Math.max(0.005, rect.u1 - rect.u0);
  let h = Math.max(0.005, rect.v1 - rect.v0);
  let rot = (layer.transform.rotationDeg * Math.PI) / 180;
  const pieceId = layer.pieceId as PatternPieceId;
  ({ rot, wUv, hUv: h } = applySheetRotationToDecalGeometry(
    pieceId,
    rot,
    wUv,
    h,
  ));

  const region = PIECE_TO_ELEMENT[layer.pieceId as PatternPieceId];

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
      textHeightUv,
      boxHeightMm: boxH,
      fontSize: layer.fontSize,
      lineHeight: layer.lineHeight,
      align: layer.align,
      uppercase: layer.uppercase,
      italic: layer.italic,
      rot,
      region,
      text: layer.text,
      font: layer.fontFamily,
      fontWeight: layer.fontWeight,
      color: layer.fill,
      // Left sleeve UV is mirrored vs the sewing pattern.
      mirrored:
        pieceId === "sleeve-left" ? !layer.mirrored : Boolean(layer.mirrored),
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
      rot,
      region,
      mirrored: pieceId === "sleeve-left",
      src: layer.src,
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
  const win = getPieceUvWindow(modelId, pieceId, side);
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!win || !piece) return null;
  const pw = piece.widthCm * MM_PER_CM;
  const ph = piece.heightCm * MM_PER_CM;
  const du = win.u1 - win.u0;
  const dv = win.v1 - win.v0;
  const lu = (u - win.u0) / du;
  const lv = (v - win.v0) / dv;

  if (sleeveUsesSwappedUvAxes(pieceId)) {
    // Inverse of X→V / Y→U (and left-sleeve U flip) in uvRectForLayer.
    const luPiece = pieceId === "sleeve-left" ? 1 - lu : lu;
    const xMm = lv * pw - widthMm / 2;
    const yMm = luPiece * ph - heightMm / 2;
    return {
      xMm: Math.max(0, Math.min(pw - widthMm, xMm)),
      yMm: Math.max(0, Math.min(ph - heightMm, yMm)),
    };
  }

  const xMm = normalizedUToPieceX(pieceId, lu, widthMm, pw);
  const cy = lv * ph;
  return {
    xMm: Math.max(0, Math.min(pw - widthMm, xMm)),
    yMm: Math.max(0, Math.min(ph - heightMm, cy - heightMm / 2)),
  };
}