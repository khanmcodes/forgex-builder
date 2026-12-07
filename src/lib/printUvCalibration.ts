import type { PatternPieceId } from "@/lib/designDocument";
import { piecePrintableBoundsMm } from "@/lib/patternCoordinates";

/** UV window on the garment atlas (0–1). Tunable per model. */
export type PieceUvWindow = {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  mirrorU?: boolean;
};

/** Crew-neck flat GLB — approximate placement for preview parity. */
const CREW_NECK_UV: Record<PatternPieceId, PieceUvWindow | null> = {
  front: { u0: 0.28, v0: 0.42, u1: 0.72, v1: 0.88 },
  back: { u0: 0.28, v0: 0.02, u1: 0.72, v1: 0.38 },
  "sleeve-left": { u0: 0.02, v0: 0.38, u1: 0.24, v1: 0.62, mirrorU: true },
  "sleeve-right": { u0: 0.76, v0: 0.38, u1: 0.98, v1: 0.62 },
  "neck-front": null,
  "neck-back": null,
};

export function getPieceUvWindow(
  modelId: string,
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  void modelId;
  return CREW_NECK_UV[pieceId] ?? null;
}

/** Map piece-local mm to UV 0–1 within the piece's UV window. */
export function pieceMmToUv(
  pieceId: PatternPieceId,
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number,
  modelId: string,
): { u: number; v: number } | null {
  const window = getPieceUvWindow(modelId, pieceId);
  if (!window) return null;
  const bounds = piecePrintableBoundsMm(pieceId);
  const nx = Math.max(0, Math.min(1, xMm / bounds.widthMm));
  const ny = Math.max(0, Math.min(1, yMm / bounds.heightMm));
  const nw = Math.max(0, Math.min(1, widthMm / bounds.widthMm));
  const nh = Math.max(0, Math.min(1, heightMm / bounds.heightMm));
  void nw;
  void nh;
  let u = window.u0 + (window.u1 - window.u0) * nx;
  const v = window.v1 - (window.v1 - window.v0) * ny;
  if (window.mirrorU) {
    u = window.u1 - (window.u1 - window.u0) * nx;
  }
  return { u, v };
}

export function uvRectForLayer(
  pieceId: PatternPieceId,
  transform: {
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
  },
  modelId: string,
) {
  const window = getPieceUvWindow(modelId, pieceId);
  if (!window) return null;
  const bounds = piecePrintableBoundsMm(pieceId);
  const x0 = transform.xMm / bounds.widthMm;
  const y0 = transform.yMm / bounds.heightMm;
  const x1 = (transform.xMm + transform.widthMm) / bounds.widthMm;
  const y1 = (transform.yMm + transform.heightMm) / bounds.heightMm;

  const u0 = window.u0 + (window.u1 - window.u0) * Math.max(0, Math.min(1, x0));
  const u1 = window.u0 + (window.u1 - window.u0) * Math.max(0, Math.min(1, x1));
  const vTop = window.v1 - (window.v1 - window.v0) * Math.max(0, Math.min(1, y0));
  const vBot = window.v1 - (window.v1 - window.v0) * Math.max(0, Math.min(1, y1));

  return {
    u0: Math.min(u0, u1),
    u1: Math.max(u0, u1),
    v0: Math.min(vTop, vBot),
    v1: Math.max(vTop, vBot),
    mirrorU: window.mirrorU,
  };
}