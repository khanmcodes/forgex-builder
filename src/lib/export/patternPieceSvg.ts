import type { PatternPieceId } from "@/lib/designDocument";
import type { FabricGradient } from "@/lib/fabricGradient";
import { fabricGradientSvgStops } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import {
  PATTERN_PIECES,
  MM_PER_CM,
  patternBoundsMm,
  patternSvgMetrics,
} from "@/components/editor/sewing-pattern/patternData";
import { buildPiecePath } from "@/components/editor/sewing-pattern/patternShapes";
import { piecePrintLayersMarkup } from "@/lib/export/printLayerMarkup";
import type { PrintLayer } from "@/lib/designDocument";

export type PieceExportOptions = {
  bleedMm: number;
  includeAnnotations: boolean;
  fabricColor: string;
  pieceColors: PieceColors;
  colorMode: "solid" | "gradient";
  fabricGradient: FabricGradient;
  layers: PrintLayer[];
  patternSide: "outside" | "inside";
};

function pieceFabricFill(
  pieceId: PatternPieceId,
  opts: PieceExportOptions,
): string {
  if (opts.colorMode === "gradient") {
    return "url(#fabric-gradient)";
  }
  return opts.pieceColors[pieceId] ?? opts.fabricColor;
}

export function buildPatternPieceSvg(
  pieceId: PatternPieceId,
  opts: PieceExportOptions,
): string {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) throw new Error(`Unknown piece ${pieceId}`);

  const w = piece.widthCm * MM_PER_CM;
  const h = piece.heightCm * MM_PER_CM;
  const bleed = opts.bleedMm;
  const totalW = w + bleed * 2;
  const totalH = h + bleed * 2;
  const path = buildPiecePath(piece, bleed, bleed, w, h);
  const fabricFill = pieceFabricFill(pieceId, opts);

  const gradientStops =
    opts.colorMode === "gradient"
      ? `<linearGradient id="fabric-gradient" x1="0" y1="0" x2="0" y2="${totalH}" gradientUnits="userSpaceOnUse">${fabricGradientSvgStops(opts.fabricGradient)
          .map(
            (stop) =>
              `<stop offset="${stop.offset}" stop-color="${stop.color}" stop-opacity="${stop.opacity}"/>`,
          )
          .join("")}</linearGradient>`
      : "";

  const centerLine =
    opts.includeAnnotations &&
    (piece.kind === "sleeve" || piece.kind === "body")
      ? `<line x1="${bleed + w / 2}" y1="${bleed + (piece.kind === "body" ? h * 0.06 : h * 0.12)}" x2="${bleed + w / 2}" y2="${bleed + h - (piece.kind === "body" ? h * 0.02 : h * 0.04)}" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="5 4" opacity="0.9"/>`
      : "";

  const clipId = `piece-print-clip-${pieceId}`;
  const localPrintPath = buildPiecePath(piece, 0, 0, w, h);
  const prints = `<g transform="translate(${bleed}, ${bleed})" clip-path="url(#${clipId})">${piecePrintLayersMarkup(opts.layers, pieceId, opts.patternSide)}</g>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${totalW}mm" height="${totalH}mm" viewBox="0 0 ${totalW} ${totalH}">
  <defs>
    ${gradientStops}
    <clipPath id="${clipId}"><path d="${localPrintPath}"/></clipPath>
  </defs>
  <path d="${path}" fill="${escAttr(fabricFill)}" stroke="#1a1a1a" stroke-width="1.35" stroke-linejoin="round"/>
  ${centerLine}
  ${prints}
</svg>`;
}

function escAttr(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

export function patternPieceIds(): PatternPieceId[] {
  return PATTERN_PIECES.map((p) => p.id as PatternPieceId);
}

export function pieceLabel(pieceId: PatternPieceId): string {
  return PATTERN_PIECES.find((p) => p.id === pieceId)?.label ?? pieceId;
}

export function pieceSizeMm(pieceId: PatternPieceId): { w: number; h: number } {
  const piece = PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return { w: 0, h: 0 };
  return {
    w: piece.widthCm * MM_PER_CM,
    h: piece.heightCm * MM_PER_CM,
  };
}

/** Full sewing-pattern sheet: all pieces, fabric, and prints in one SVG (mm user units). */
export function buildFullPatternSheetSvg(opts: Omit<PieceExportOptions, "bleedMm">) {
  const metrics = patternSvgMetrics();
  const bounds = patternBoundsMm();
  const gradientDef =
    opts.colorMode === "gradient"
      ? `<linearGradient id="fabric-gradient" x1="0" y1="${bounds.minY}" x2="0" y2="${bounds.minY + bounds.height}" gradientUnits="userSpaceOnUse">${fabricGradientSvgStops(opts.fabricGradient)
          .map(
            (stop) =>
              `<stop offset="${stop.offset}" stop-color="${stop.color}" stop-opacity="${stop.opacity}"/>`,
          )
          .join("")}</linearGradient>`
      : "";

  const pieceMarkup = PATTERN_PIECES.map((piece) => {
    const pieceId = piece.id as PatternPieceId;
    const x = piece.xCm * MM_PER_CM;
    const y = piece.yCm * MM_PER_CM;
    const w = piece.widthCm * MM_PER_CM;
    const h = piece.heightCm * MM_PER_CM;
    const path = buildPiecePath(piece, x, y, w, h);
    const fabricFill = pieceFabricFill(pieceId, {
      ...opts,
      bleedMm: 0,
    });
    const cx = x + w / 2;
    const centerLine =
      opts.includeAnnotations &&
      (piece.kind === "sleeve" || piece.kind === "body")
        ? `<line x1="${cx}" y1="${y + (piece.kind === "body" ? h * 0.06 : h * 0.12)}" x2="${cx}" y2="${y + h - (piece.kind === "body" ? h * 0.02 : h * 0.04)}" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="5 4" opacity="0.9"/>`
        : "";
    const label = `<text x="${cx}" y="${y - 22}" text-anchor="middle" fill="#1a1a1a" font-size="24" font-weight="600">${escAttr(piece.label)}</text>`;
    const clipId = `piece-print-clip-${pieceId}`;
    const localPath = buildPiecePath(piece, 0, 0, w, h);
    const prints = `<defs><clipPath id="${clipId}"><path d="${localPath}"/></clipPath></defs><g transform="translate(${x}, ${y})" clip-path="url(#${clipId})">${piecePrintLayersMarkup(opts.layers, pieceId, opts.patternSide)}</g>`;
  return `<g id="piece-${piece.id}"><path d="${path}" fill="${escAttr(fabricFill)}" stroke="#1a1a1a" stroke-width="1.35" stroke-linejoin="round"/>${centerLine}${label}${prints}</g>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${metrics.widthMm}mm" height="${metrics.heightMm}mm" viewBox="${metrics.viewBox}">
  <defs>${gradientDef}</defs>
  ${pieceMarkup}
</svg>`;
}