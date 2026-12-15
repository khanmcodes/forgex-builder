import type { PatternPieceId } from "@/lib/designDocument";
import { normalizeHex } from "@/lib/color";

export type PieceColors = Record<PatternPieceId, string>;

export const PIECE_COLOR_TARGETS = [
  { id: "all" as const, label: "All parts" },
  { id: "front" as const, label: "Front" },
  { id: "back" as const, label: "Back" },
  { id: "sleeve-left" as const, label: "Left sleeve" },
  { id: "sleeve-right" as const, label: "Right sleeve" },
  { id: "neck-rib" as const, label: "Neck rib" },
];

export type PieceColorTarget = (typeof PIECE_COLOR_TARGETS)[number]["id"];

export const PIECE_COLOR_IDS: PatternPieceId[] = [
  "front",
  "back",
  "sleeve-left",
  "sleeve-right",
  "neck-rib",
];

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
  const base = createUniformPieceColors(fallbackHex);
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
  const first = normalizeHex(colors.front);
  return PIECE_COLOR_IDS.every((id) => normalizeHex(colors[id]) === first);
}

export function setPieceColorTarget(
  colors: PieceColors,
  target: PieceColorTarget,
  hex: string,
): PieceColors {
  const color = normalizeHex(hex);
  if (target === "all") return createUniformPieceColors(color);
  return { ...colors, [target]: color };
}

export function colorForPieceTarget(
  colors: PieceColors,
  target: PieceColorTarget,
): string {
  if (target === "all") return colors.front;
  return colors[target];
}
