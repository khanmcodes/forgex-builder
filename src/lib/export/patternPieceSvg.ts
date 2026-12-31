import { hexToRgb, rgbToHex } from "@/lib/color";
import type { PatternPieceId } from "@/lib/designDocument";
import type { FabricGradient } from "@/lib/fabricGradient";
import { fabricGradientSvgStops, gradientForPiece } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import {
  cutHeightCm, HOODIE_SCALE_NOTE, piecesForModel, ALL_PATTERN_PIECES,
  MM_PER_CM,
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
  modelId?: string;
  patternSide: "outside" | "inside";
};

// Flatten translucent stops over white, as in the preview. Print readers may
// only understand SVG 1.1 colors and silently drop CSS color-mix() values.
function gradientMarkup(gradient: FabricGradient) {
  return fabricGradientSvgStops(gradient).map(({ color, offset, opacity }) => {
    const { r, g, b } = hexToRgb(color);
    const blend = (channel: number) => 255 + (channel - 255) * opacity;
    const fill = rgbToHex({ r: blend(r), g: blend(g), b: blend(b) });
    return `<stop offset="${offset}" stop-color="${fill}"/>`;
  }).join("");
}

function pieceFabricFill(
  pieceId: PatternPieceId,
  opts: PieceExportOptions,
): string {
  if (opts.colorMode === "gradient" && gradientForPiece(opts.fabricGradient, pieceId)) {
    return `url(#fabric-gradient-${pieceId})`;
  }
  return opts.pieceColors[pieceId] ?? opts.fabricColor;
}

export function buildPatternPieceSvg(
  pieceId: PatternPieceId,
  opts: PieceExportOptions,
): string {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) throw new Error(`Unknown piece ${pieceId}`);

  const w = piece.widthCm * MM_PER_CM;
  const h = piece.heightCm * MM_PER_CM;
  const bleed = opts.bleedMm;
  const totalW = w + bleed * 2;
  const cutH = cutHeightCm(piece) * MM_PER_CM;
  const totalH = cutH + bleed * 2;
  const path = buildPiecePath(piece, bleed, bleed, w, cutH);
  const fabricFill = pieceFabricFill(pieceId, opts);

  const gradient = opts.colorMode === "gradient" ? gradientForPiece(opts.fabricGradient, pieceId) : null;
  const gradientStops = gradient
    ? `<linearGradient id="fabric-gradient-${pieceId}" x1="0" y1="${bleed}" x2="0" y2="${bleed + h}" gradientUnits="userSpaceOnUse" spreadMethod="reflect">${gradientMarkup(gradient)}</linearGradient>`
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
  ${piece.atlas ? `<desc>${HOODIE_SCALE_NOTE}</desc>` : ""}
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

export function patternPieceIds(modelId?: string): PatternPieceId[] {
  return piecesForModel(modelId).map((p) => p.id as PatternPieceId);
}

export function pieceLabel(pieceId: PatternPieceId): string {
  return ALL_PATTERN_PIECES.find((p) => p.id === pieceId)?.label ?? pieceId;
}

export function pieceSizeMm(pieceId: PatternPieceId): { w: number; h: number } {
  const piece = ALL_PATTERN_PIECES.find((p) => p.id === pieceId);
  if (!piece) return { w: 0, h: 0 };
  return {
    w: piece.widthCm * MM_PER_CM,
    h: cutHeightCm(piece) * MM_PER_CM,
  };
}

/** Full sewing-pattern sheet: all pieces, fabric, and prints in one SVG (mm user units). */
export function buildFullPatternSheetSvg(opts: Omit<PieceExportOptions, "bleedMm">) {
  const pieces = piecesForModel(opts.modelId);
  const metrics = patternSvgMetrics(pieces);
  const pieceMarkup = pieces.map((piece) => {
    const pieceId = piece.id as PatternPieceId;
    const x = piece.xCm * MM_PER_CM;
    const y = piece.yCm * MM_PER_CM;
    const w = piece.widthCm * MM_PER_CM;
    const h = piece.heightCm * MM_PER_CM;
    const path = buildPiecePath(piece, x, y, w, cutHeightCm(piece) * MM_PER_CM);
    const fabricFill = pieceFabricFill(pieceId, {
      ...opts,
      bleedMm: 0,
    });
    const gradient = opts.colorMode === "gradient" ? gradientForPiece(opts.fabricGradient, pieceId) : null;
    const gradientDef = gradient ? `<defs><linearGradient id="fabric-gradient-${pieceId}" x1="0" y1="${y}" x2="0" y2="${y + h}" gradientUnits="userSpaceOnUse" spreadMethod="reflect">${gradientMarkup(gradient)}</linearGradient></defs>` : "";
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
  return `<g id="piece-${piece.id}">${gradientDef}<path d="${path}" fill="${escAttr(fabricFill)}" stroke="#1a1a1a" stroke-width="1.35" stroke-linejoin="round"/>${centerLine}${label}${prints}</g>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${metrics.widthMm}mm" height="${metrics.heightMm}mm" viewBox="${metrics.viewBox}">
  ${opts.modelId === "hoodie" ? `<desc>${HOODIE_SCALE_NOTE}</desc>` : ""}
  ${pieceMarkup}
</svg>`;
}