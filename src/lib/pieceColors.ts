import { HOODIE_PIECES } from "@/components/editor/sewing-pattern/patternData";
import type { PatternPieceId } from "@/lib/designDocument";
import { normalizeHex } from "@/lib/color";

export type PieceColors = Record<string, string>;

export const PIECE_COLOR_TARGETS = [
  { id: "all" as const, label: "All parts" },
  ...HOODIE_PIECES.map(p => ({ id: p.id as PatternPieceId, label: p.label })),
  { id: "front" as const, label: "Front" },
  { id: "back" as const, label: "Back" },
  { id: "sleeve-left" as const, label: "Left sleeve" },
  { id: "sleeve-right" as const, label: "Right sleeve" },
  { id: "neck-rib" as const, label: "Neckband" },
];

export type PieceColorTarget = (typeof PIECE_COLOR_TARGETS)[number]["id"];

export const PIECE_COLOR_IDS: PatternPieceId[] = [
  "front",
  "back",
  "sleeve-left",
  "sleeve-right",
  "neck-rib",
];

/** Body panels that receive the fabric gradient in gradient mode. */
export const GRADIENT_PIECE_IDS: PatternPieceId[] = [...PIECE_COLOR_IDS];

/** Accents that stay solid (and independently editable) in gradient mode. */
export const SOLID_ACCENT_PIECE_IDS: PatternPieceId[] = [
  "sleeve-left",
  "sleeve-right",
  "neck-rib",
];

export const SOLID_ACCENT_TARGETS = [
  { id: "accents" as const, label: "All accents" },
  { id: "sleeve-left" as const, label: "Left sleeve" },
  { id: "sleeve-right" as const, label: "Right sleeve" },
  { id: "neck-rib" as const, label: "Neckband" },
];

export type SolidAccentTarget = (typeof SOLID_ACCENT_TARGETS)[number]["id"];

export function setSolidAccentTarget(
  colors: PieceColors,
  target: SolidAccentTarget,
  hex: string,
): PieceColors {
  const color = normalizeHex(hex);
  if (target === "accents") {
    return {
      ...colors,
      "sleeve-left": color,
      "sleeve-right": color,
      "neck-rib": color,
    };
  }
  return { ...colors, [target]: color };
}

export function colorForSolidAccentTarget(
  colors: PieceColors,
  target: SolidAccentTarget,
): string {
  if (target === "accents") return colors["sleeve-left"];
  return colors[target];
}

export function pieceUsesFabricGradient(pieceId: PatternPieceId): boolean {
  return GRADIENT_PIECE_IDS.includes(pieceId) || HOODIE_PIECES.some(p => p.id === pieceId);
}

/** Neck rib starts white on new / factory defaults. */
export const DEFAULT_NECK_RIB_COLOR = "#FFFFFF";

/** Body + sleeves share `hex`; neck rib stays white. */
export function createDefaultPieceColors(hex: string): PieceColors {
  const color = normalizeHex(hex);
  return {
    front: color,
    back: color,
    "sleeve-left": color,
    "sleeve-right": color,
    "neck-rib": DEFAULT_NECK_RIB_COLOR,
  };
}

/** Every piece the same colour (explicit “All parts”). */
export function createUniformPieceColors(hex: string): PieceColors {
  const color = normalizeHex(hex);
  return {
    front: color,
    back: color,
    "sleeve-left": color,
    "sleeve-right": color,
    "neck-rib": color,
  };
}

export function normalizePieceColors(
  partial: Partial<PieceColors> | null | undefined,
  fallbackHex: string,
): PieceColors {
  const base = createDefaultPieceColors(fallbackHex);
  if (!partial) return base;
  for (const id of PIECE_COLOR_IDS) {
    const value = partial[id];
    if (typeof value === "string" && value.trim()) {
      base[id] = normalizeHex(value);
    }
  }
  return base;
}

export function pieceColorsAreUniform(colors: PieceColors): boolean {
  const first = normalizeHex(colors.front ?? colors["hoodie-front"]);
  return Object.values(colors).every(value => normalizeHex(value) === first);
}

export function setPieceColorTarget(
  colors: PieceColors,
  target: PieceColorTarget,
  hex: string,
): PieceColors {
  const color = normalizeHex(hex);
  if (target === "all") return Object.fromEntries(Object.keys(colors).map(id => [id, color]));
  return { ...colors, [target]: color };
}

export function colorForPieceTarget(
  colors: PieceColors,
  target: PieceColorTarget,
): string {
  if (target === "all") return colors.front ?? colors["hoodie-front"];
  return colors[target];
}
