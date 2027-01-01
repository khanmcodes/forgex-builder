import { HOODIE_ATLAS_SIZE } from "@/components/editor/sewing-pattern/hoodiePattern";
import {
  MM_PER_CM,
  ALL_PATTERN_PIECES,
} from "@/components/editor/sewing-pattern/patternData";
import type { PatternPieceId } from "@/lib/designDocument";
import {
  sleeveUvFlipU,
  sleeveUvFlipV,
  sleeveUsesSwappedUvAxes,
} from "@/lib/uvConfigurator/pieceSleeveUvAxes";
import { PIECE_UV_FLIP_U } from "@/lib/uvConfigurator/pieceUvMapping";
import { pieceUvWindowForGarment } from "@/lib/uvConfigurator/pieceUvWindowsFromSvg";

/** UV window on the garment texture atlas (0–1). */
export type PieceUvWindow = {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
};

export type LayerUvRect = PieceUvWindow & {
  /** Piece island — draw with this clip so overhang is masked, not resized. */
  clip: PieceUvWindow;
};

export const R_NECK_SHIRT_INTERIOR_ATLAS: PieceUvWindow = {
  u0: 0.03186183422803879,
  v0: 0.17887979745864868,
  u1: 0.6856435537338257,
  v1: 0.9818900227546692,
};

/** Pieces that share one exterior mm→UV scale (neck-rib excluded). */
const GARMENT_SHARED_SCALE_PIECES: PatternPieceId[] = [
  "front",
  "back",
  "sleeve-left",
  "sleeve-right",
];

function pieceUvExterior(
  modelId: string,
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  void modelId;
  return pieceUvWindowForGarment(pieceId);
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function pieceDimsMm(pieceId: PatternPieceId): {
  pieceW: number;
  pieceH: number;
} | null {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return null;
  return {
    pieceW: piece.widthCm * MM_PER_CM,
    pieceH: piece.heightCm * MM_PER_CM,
  };
}

/**
 * Pattern mm spans that map onto UV U and V.
 * Sleeves: pattern Y→U, pattern X→V.
 */
export function piecePatternSpansMm(
  pieceId: PatternPieceId,
  pieceW: number,
  pieceH: number,
): { spanU: number; spanV: number } {
  if (sleeveUsesSwappedUvAxes(pieceId)) {
    return { spanU: pieceH, spanV: pieceW };
  }
  return { spanU: pieceW, spanV: pieceH };
}

export function pieceUvFitScale(
  window: PieceUvWindow,
  spanU: number,
  spanV: number,
): number {
  const du = Math.max(1e-9, window.u1 - window.u0);
  const dv = Math.max(1e-9, window.v1 - window.v0);
  return Math.min(du / spanU, dv / spanV);
}

/**
 * Letterboxed content frame inside a UV AABB using uniform mm→UV scale `s`.
 */
export function pieceUvContentFrame(
  window: PieceUvWindow,
  spanU: number,
  spanV: number,
  s: number,
): PieceUvWindow & { s: number } {
  const du = window.u1 - window.u0;
  const dv = window.v1 - window.v0;
  const contentDu = spanU * s;
  const contentDv = spanV * s;
  const u0 = window.u0 + (du - contentDu) / 2;
  const v0 = window.v0 + (dv - contentDv) / 2;
  return { u0, v0, u1: u0 + contentDu, v1: v0 + contentDv, s };
}

function fitScaleForPieceWindow(
  modelId: string,
  pieceId: PatternPieceId,
  window: PieceUvWindow,
): number | null {
  const dims = pieceDimsMm(pieceId);
  if (!dims) return null;
  const { spanU, spanV } = piecePatternSpansMm(
    pieceId,
    dims.pieceW,
    dims.pieceH,
  );
  void modelId;
  return pieceUvFitScale(window, spanU, spanV);
}

/**
 * Shared exterior UV scale for front/back/sleeves so 1mm is the same atlas
 * length on those pieces. Neck-rib uses its own fit scale.
 */
export function garmentExteriorUvScale(modelId: string): number {
  let s = Infinity;
  for (const pieceId of GARMENT_SHARED_SCALE_PIECES) {
    const window = pieceUvExterior(modelId, pieceId);
    if (!window) continue;
    const fit = fitScaleForPieceWindow(modelId, pieceId, window);
    if (fit != null && Number.isFinite(fit)) s = Math.min(s, fit);
  }
  if (!Number.isFinite(s) || s <= 0) {
    const front = pieceUvExterior(modelId, "front");
    const fit = front
      ? fitScaleForPieceWindow(modelId, "front", front)
      : null;
    return fit && fit > 0 ? fit : 1e-4;
  }
  return s;
}

export type PieceUvMapping = {
  window: PieceUvWindow;
  content: PieceUvWindow & { s: number };
  pieceW: number;
  pieceH: number;
  s: number;
  swapped: boolean;
  /** Atlas V scale relative to pattern-space stamp scale. */
  scaleV?: number;
  scaleU?: number;
};

/**
 * Resolve UV window + isotropic content frame for a piece.
 */
export function resolvePieceUvMapping(
  modelId: string,
  pieceId: PatternPieceId,
  side: "outside" | "inside" = "outside",
): PieceUvMapping | null {
  const dims = pieceDimsMm(pieceId);
  if (!dims) return null;
  const { pieceW, pieceH } = dims;

  const piece = ALL_PATTERN_PIECES.find(p => p.id === pieceId);
  const atlas = piece?.atlas;
  if (atlas) {
    const { x, y, w, h, turn } = atlas;
    const window = {
      u0: x / HOODIE_ATLAS_SIZE,
      v0: y / HOODIE_ATLAS_SIZE,
      u1: (x + w) / HOODIE_ATLAS_SIZE,
      v1: (y + h) / HOODIE_ATLAS_SIZE,
    };
    const s = (turn ? h : w) / (HOODIE_ATLAS_SIZE * pieceW);
    if (piece.folded) {
      // Both cuffs run from the inner seam through the wrist fold to the
      // outer seam. The exterior runs upward as V increases on the GLB.
      const outer = { ...window, v0: (window.v0 + window.v1) / 2 };
      const scaleV = -(outer.v1 - outer.v0) / (pieceH * s);
      return {
        window: outer, content: { ...outer, s }, pieceW, pieceH, s,
        swapped: false, scaleV,
      };
    }
    return { window, content: { ...window, s }, pieceW, pieceH, s, swapped: !!turn };
  }

  const window =
    side === "inside"
      ? R_NECK_SHIRT_INTERIOR_ATLAS
      : pieceUvExterior(modelId, pieceId);
  if (!window) return null;

  if (pieceId === "neck-rib" && side === "outside") {
    // GLB collar UVs contain a folded strip: lower V is the inner face,
    // upper V is the visible outer rib. Its seam is behind the shoulder,
    // so the atlas midpoint is not the front neckline midpoint.
    const outer = { ...window, v0: 0.02933669090270996 };
    const du = outer.u1 - outer.u0;
    const s = du / pieceW;
    const u0 = 0.1299 - du / 2;
    return {
      window: outer,
      content: { ...outer, u0, u1: u0 + du, s },
      pieceW, pieceH, s, swapped: false,
      scaleV: (outer.v1 - outer.v0) / (pieceH * s),
    };
  }

  if (sleeveUsesSwappedUvAxes(pieceId) && side === "outside") {
    // Calibrated sleeve geometry uses the full pattern outline, without
    // letterboxing. Keep stamp dimensions in pattern space, then scale U.
    const s = (window.v1 - window.v0) / pieceW;
    return {
      window, content: { ...window, s }, pieceW, pieceH, s, swapped: true,
      scaleU: (window.u1 - window.u0) / (pieceH * s),
    };
  }

  const { spanU, spanV } = piecePatternSpansMm(pieceId, pieceW, pieceH);
  const sFit = pieceUvFitScale(window, spanU, spanV);

  let s: number;
  if (side === "inside" || pieceId === "neck-rib") {
    s = sFit;
  } else {
    s = Math.min(sFit, garmentExteriorUvScale(modelId));
  }

  const content = pieceUvContentFrame(window, spanU, spanV, s);
  return {
    window,
    content,
    pieceW,
    pieceH,
    s,
    swapped: sleeveUsesSwappedUvAxes(pieceId),
  };
}

/** Uniform mm→UV scale for a piece (same as used by `uvRectForLayer`). */
export function pieceUvScale(
  modelId: string,
  pieceId: PatternPieceId,
  side: "outside" | "inside" = "outside",
): number | null {
  return resolvePieceUvMapping(modelId, pieceId, side)?.s ?? null;
}

/**
 * Map layer centre (piece-local mm) → normalised coords within the content
 * frame along UV U and V (after sleeve swap / flips). Not clamped — overhang
 * stays full size and is masked by `clip` when painting.
 */
function layerCenterToContentUV(
  pieceId: PatternPieceId,
  transform: { xMm: number; yMm: number; widthMm: number; heightMm: number },
  pieceW: number,
  pieceH: number,
): { lu: number; lv: number } {
  const cx = transform.xMm + transform.widthMm / 2;
  const cy = transform.yMm + transform.heightMm / 2;

  if (sleeveUsesSwappedUvAxes(pieceId)) {
    let lu = cy / pieceH;
    let lv = cx / pieceW;
    if (sleeveUvFlipU(pieceId)) lu = 1 - lu;
    if (sleeveUvFlipV(pieceId)) lv = 1 - lv;
    return { lu, lv };
  }

  let lu = cx / pieceW;
  if (PIECE_UV_FLIP_U[pieceId]) lu = 1 - lu;
  const lv = cy / pieceH;
  return { lu, lv };
}

/**
 * Map layer rect (piece-local mm) → UV rectangle on the GLB atlas.
 * Uniform mm→UV scale (shared across front/back/sleeves) so the same text
 * keeps the same 3D size on every piece. Overhang is not shrunk — clip it.
 */
export function uvRectForLayer(
  pieceId: PatternPieceId,
  transform: {
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
  },
  modelId: string,
  options?: { side?: "outside" | "inside" },
): LayerUvRect | null {
  const side = options?.side ?? "outside";
  const mapping = resolvePieceUvMapping(modelId, pieceId, side);
  if (!mapping) return null;

  const { window, content, pieceW, pieceH, s, swapped } = mapping;
  const contentDu = content.u1 - content.u0;
  const contentDv = content.v1 - content.v0;

  const { lu, lv } = layerCenterToContentUV(
    pieceId,
    transform,
    pieceW,
    pieceH,
  );
  const uC = content.u0 + lu * contentDu;
  const vC = content.v0 + ((mapping.scaleV ?? 1) < 0 ? 1 - lv : lv) * contentDv;

  let halfU: number;
  let halfV: number;
  if (swapped) {
    halfU = (transform.heightMm * s * (mapping.scaleU ?? 1)) / 2;
    halfV = (transform.widthMm * s) / 2;
  } else {
    halfU = (transform.widthMm * s) / 2;
    halfV = (transform.heightMm * s * Math.abs(mapping.scaleV ?? 1)) / 2;
  }

  return {
    u0: uC - halfU,
    u1: uC + halfU,
    v0: vC - halfV,
    v1: vC + halfV,
    clip: window,
  };
}

/**
 * Inverse of `uvRectForLayer` centre mapping: UV → piece-local top-left mm.
 */
export function uvCenterToPieceTopLeftMm(
  pieceId: PatternPieceId,
  u: number,
  v: number,
  widthMm: number,
  heightMm: number,
  modelId: string,
  side: "outside" | "inside",
): { xMm: number; yMm: number } | null {
  const mapping = resolvePieceUvMapping(modelId, pieceId, side);
  if (!mapping) return null;

  const { content, pieceW, pieceH, swapped } = mapping;
  const contentDu = Math.max(1e-9, content.u1 - content.u0);
  const contentDv = Math.max(1e-9, content.v1 - content.v0);
  const rawU = (u - content.u0) / contentDu;
  const lu = pieceId === "neck-rib" && side === "outside"
    ? ((rawU % 1) + 1) % 1
    : clamp01(rawU);
  const rawV = (v - content.v0) / contentDv;
  const lv = clamp01((mapping.scaleV ?? 1) < 0 ? 1 - rawV : rawV);

  if (swapped) {
    const luPiece = sleeveUvFlipU(pieceId) ? 1 - lu : lu;
    const lvPiece = sleeveUvFlipV(pieceId) ? 1 - lv : lv;
    const xMm = lvPiece * pieceW - widthMm / 2;
    const yMm = luPiece * pieceH - heightMm / 2;
    return {
      xMm: Math.max(0, Math.min(pieceW - widthMm, xMm)),
      yMm: Math.max(0, Math.min(pieceH - heightMm, yMm)),
    };
  }

  const localU = PIECE_UV_FLIP_U[pieceId] ? 1 - lu : lu;
  const xMm = localU * pieceW - widthMm / 2;
  const yMm = lv * pieceH - heightMm / 2;
  return {
    xMm: Math.max(0, Math.min(pieceW - widthMm, xMm)),
    yMm: Math.max(0, Math.min(pieceH - heightMm, yMm)),
  };
}

export function getPieceUvWindow(
  modelId: string,
  pieceId: PatternPieceId,
  side: "outside" | "inside" = "outside",
): PieceUvWindow | null {
  if (modelId === "hoodie") return resolvePieceUvMapping(modelId, pieceId, side)?.window ?? null;
  if (side === "inside") return R_NECK_SHIRT_INTERIOR_ATLAS;
  return pieceUvExterior(modelId, pieceId);
}
