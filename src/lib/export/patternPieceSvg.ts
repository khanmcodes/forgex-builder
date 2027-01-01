import { svgLength } from "./measurementFormat";
import { gradedPiecePath } from "./gradedPatternPath";
import { gradingScale, type GarmentSize } from "./garmentSizing";
import { hexToRgb, rgbToHex } from "@/lib/color";
import type { PatternPieceId } from "@/lib/designDocument";
import type { FabricGradient } from "@/lib/fabricGradient";
import { fabricGradientSvgStops, gradientForPiece } from "@/lib/fabricGradient";
import type { PieceColors } from "@/lib/pieceColors";
import {
  cutHeightCm, HOODIE_SCALE_NOTE, type PatternUnit, piecesForModel, ALL_PATTERN_PIECES,
  MM_PER_CM,
  patternSvgMetrics,
} from "@/components/editor/sewing-pattern/patternData";
import { buildPiecePath } from "@/components/editor/sewing-pattern/patternShapes";
import { piecePrintLayersMarkup } from "@/lib/export/printLayerMarkup";
import type { PrintLayer } from "@/lib/designDocument";

export type PieceExportOptions = {
  unit?: PatternUnit;
  size?: GarmentSize;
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
  const cutH = cutHeightCm(piece) * MM_PER_CM;
  const scale = opts.size ? gradingScale(opts.modelId, opts.size) : { x: 1, y: 1 };
  const path = opts.size ? gradedPiecePath(piece, scale, bleed) : buildPiecePath(piece, bleed, bleed, w, cutH);
  const fabricFill = pieceFabricFill(pieceId, opts);

  const gradient = opts.colorMode === "gradient" ? gradientForPiece(opts.fabricGradient, pieceId) : null;
  const gradientStops = gradient
    ? `<linearGradient id="fabric-gradient-${pieceId}" x1="0" y1="${bleed}" x2="0" y2="${bleed + h}" gradientUnits="userSpaceOnUse" spreadMethod="reflect">${gradientMarkup(gradient)}</linearGradient>`
    : "";

  const centerX = bleed + (w * scale.x) / 2;
  const gradedHeight = h * scale.y;
  const centerLine =
    opts.includeAnnotations &&
    (piece.kind === "sleeve" || piece.kind === "body")
      ? `<line x1="${centerX}" y1="${bleed + gradedHeight * (piece.kind === "body" ? 0.06 : 0.12)}" x2="${centerX}" y2="${bleed + gradedHeight * (piece.kind === "body" ? 0.98 : 0.96)}" clip-path="url(#piece-outline-clip-${pieceId})" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="5 4" opacity="0.9"/>`
      : "";

  const clipId = `piece-print-clip-${pieceId}`;
  const localPrintPath = opts.size ? gradedPiecePath(piece, scale) : buildPiecePath(piece, 0, 0, w, h);
  const prints = `<g transform="translate(${bleed}, ${bleed})" clip-path="url(#${clipId})"><g transform="scale(${scale.x} ${scale.y})">${piecePrintLayersMarkup(opts.layers, pieceId, opts.patternSide)}</g></g>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${svgLength(w * scale.x + bleed * 2, opts.unit)}" height="${svgLength(cutH * scale.y + bleed * 2, opts.unit)}" viewBox="0 0 ${w * scale.x + bleed * 2} ${cutH * scale.y + bleed * 2}">
  ${piece.atlas ? `<desc>${HOODIE_SCALE_NOTE}</desc>` : ""}
  <defs>
    ${gradientStops}
    <clipPath id="piece-outline-clip-${pieceId}"><path d="${path}"/></clipPath>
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
  const scale = opts.size ? gradingScale(opts.modelId, opts.size) : { x: 1, y: 1 };
  const width = metrics.widthMm * scale.x;
  const height = metrics.heightMm * scale.y;
  const markup = pieces.map(piece => {
    const x = piece.xCm * MM_PER_CM * scale.x;
    const y = piece.yCm * MM_PER_CM * scale.y;
    const w = piece.widthCm * MM_PER_CM * scale.x;
    const h = cutHeightCm(piece) * MM_PER_CM * scale.y;
    const svg = buildPatternPieceSvg(piece.id as PatternPieceId, { ...opts, unit: "mm", bleedMm: 0 })
      .replace(/<\?xml[^?]*\?>/, "")
      .replace(/(<svg[^>]*?)width="([0-9.]+)mm" height="([0-9.]+)mm"/,
        `$1x="${x}" y="${y}" width="${w}" height="${h}"`);
    return `${svg}<text x="${x + w / 2}" y="${y - 22}" text-anchor="middle" fill="#1a1a1a" font-size="24" font-weight="600">${escAttr(piece.label)}</text>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${svgLength(width, opts.unit)}" height="${svgLength(height, opts.unit)}" viewBox="0 0 ${width} ${height}">
${markup}
</svg>`;
}
