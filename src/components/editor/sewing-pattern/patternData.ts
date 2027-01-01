import { hoodie } from "./hoodiePattern";

export type PatternUnit = "mm" | "cm" | "in";

export type PatternPieceData = {
  id: string;
  outline?: string;
  atlas?: { x: number; y: number; w: number; h: number; turn: number };
  xCm: number;
  yCm: number;
  widthCm: number;
  /** Editable height of the finished face. */
  heightCm: number;
  folded?: boolean;
  label: string;
  cut: number;
  kind: "rib" | "sleeve" | "body";
  artwork?: boolean;
  mirror?: boolean;
  showLogo?: boolean;
};

/**
 * Vertical clear space between pattern rows (cm) so titles above and
 * measurements below do not collide with the next row.
 */
export const PATTERN_ROW_GAP_CM = 9;
/** Extra space between the sleeve row and front/back bodies. */
export const PATTERN_SLEEVE_TO_BODY_GAP_CM = 16;

const NECK_W = 48.97;
const NECK_H = 2.12;
const SLEEVE_RIGHT_W = 36.96;
const SLEEVE_LEFT_W = 36.99;
const SLEEVE_H = 22.11;
const FRONT_W = 53.19;
const BACK_W = 53.16;
const BODY_GAP = 2.25;
const SHEET_MARGIN = 1.5;
const SLEEVE_SIDE_INSET = 8.12;

const sheetWidth = FRONT_W + BODY_GAP + BACK_W;
const sheetLeft = SHEET_MARGIN;
const sheetCenterX = sheetLeft + sheetWidth / 2;

const neckY = SHEET_MARGIN;
const sleeveY = neckY + NECK_H + PATTERN_ROW_GAP_CM;
const bodyY = sleeveY + SLEEVE_H + PATTERN_SLEEVE_TO_BODY_GAP_CM;

/** BlankBuilder tee-t12 outlines — stacked sheet (neck → sleeves → body). */
export const PATTERN_PIECES: PatternPieceData[] = [
  {
    // Single rib strip: front neckline + back neckline length.
    id: "neck-rib",
    xCm: sheetCenterX - NECK_W / 2,
    yCm: neckY,
    widthCm: NECK_W,
    heightCm: NECK_H,
    label: "Neckband",
    cut: 1,
    kind: "rib",
  },
  {
    id: "sleeve-left",
    xCm: sheetLeft + SLEEVE_SIDE_INSET,
    yCm: sleeveY,
    widthCm: SLEEVE_LEFT_W,
    heightCm: SLEEVE_H,
    label: "Left sleeve",
    cut: 1,
    kind: "sleeve",
    mirror: true,
  },
  {
    id: "sleeve-right",
    xCm: sheetLeft + sheetWidth - SLEEVE_SIDE_INSET - SLEEVE_RIGHT_W,
    yCm: sleeveY,
    widthCm: SLEEVE_RIGHT_W,
    heightCm: 22.09,
    label: "Right sleeve",
    cut: 1,
    kind: "sleeve",
  },
  {
    id: "front",
    xCm: sheetLeft,
    yCm: bodyY,
    widthCm: FRONT_W,
    heightCm: 73.26,
    label: "Front",
    cut: 1,
    kind: "body",
  },
  {
    id: "back",
    xCm: sheetLeft + FRONT_W + BODY_GAP,
    yCm: bodyY,
    widthCm: BACK_W,
    heightCm: 73.23,
    label: "Back",
    cut: 1,
    kind: "body",
  },
];

export const HOODIE_SCALE_NOTE = "Hoodie dimensions are estimated from the 3D mesh. Confirm the scale before cutting.";

export function cutHeightCm(piece: PatternPieceData) {
  return piece.folded ? piece.heightCm * 2 : piece.heightCm;
}

export const HOODIE_PIECES = hoodie.map(piece => ({ folded: false, ...piece }));
export const ALL_PATTERN_PIECES: PatternPieceData[] = [...PATTERN_PIECES, ...HOODIE_PIECES];

export function piecesForModel(modelId?: string): PatternPieceData[] {
  return modelId === "hoodie" ? HOODIE_PIECES : PATTERN_PIECES;
}

export function piecesForId(id: string): PatternPieceData[] {
  return HOODIE_PIECES.some(piece => piece.id === id) ? HOODIE_PIECES : PATTERN_PIECES;
}

export const PX_PER_CM = 9;
export const MM_PER_CM = 10;
export const MM_PER_UNIT: Record<PatternUnit, number> = { mm: 1, cm: MM_PER_CM, in: 25.4 };

/** One grid interval equals one minor ruler tick. */
export function rulerIntervalCm(unit: PatternUnit) {
  return unit === "in" ? 2 * MM_PER_UNIT.in / MM_PER_CM : 5;
}

export function formatPieceSize(
  widthCm: number,
  heightCm: number,
  cut: number,
  unit: PatternUnit,
): string {
  if (unit === "mm") {
    return `${Math.round(widthCm * 10)} × ${Math.round(heightCm * 10)} mm · cut ${cut}`;
  }
  if (unit === "in") {
    const w = widthCm / 2.54;
    const h = heightCm / 2.54;
    return `${w.toFixed(1)} × ${h.toFixed(1)} in · cut ${cut}`;
  }
  return `${widthCm} × ${heightCm} cm · cut ${cut}`;
}

export const PATTERN_LABEL_SPACE_MM = 64;
export const PATTERN_SVG_PAD_MM = 28;

/** Tight bounds of all pieces (mm), for mapping prints → garment UV atlas. */
export function patternPrintSheetBoundsMm() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of PATTERN_PIECES) {
    const x = p.xCm * MM_PER_CM;
    const y = p.yCm * MM_PER_CM;
    const w = p.widthCm * MM_PER_CM;
    const h = cutHeightCm(p) * MM_PER_CM;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }
  return {
    minX,
    minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function patternBoundsMm(pieces = PATTERN_PIECES) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pieces) {
    const x = p.xCm * MM_PER_CM;
    const y = p.yCm * MM_PER_CM;
    const w = p.widthCm * MM_PER_CM;
    const h = cutHeightCm(p) * MM_PER_CM;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y - PATTERN_LABEL_SPACE_MM);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h + PATTERN_LABEL_SPACE_MM);
  }
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

export function patternSvgMetrics(pieces = PATTERN_PIECES) {
  const bounds = patternBoundsMm(pieces);
  const pad = PATTERN_SVG_PAD_MM;
  return {
    viewBox: [
      bounds.minX - pad,
      bounds.minY - pad,
      bounds.width + pad * 2,
      bounds.height + pad * 2,
    ].join(" "),
    widthMm: bounds.width + pad * 2,
    heightMm: bounds.height + pad * 2,
  };
}