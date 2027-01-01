import { MM_PER_UNIT, type PatternUnit } from "@/components/editor/sewing-pattern/patternData";

export function formatMeasurement(mm: number, unit: PatternUnit = "cm") {
  const precision = unit === "in" ? 2 : unit === "cm" ? 1 : 0;
  return Number((mm / MM_PER_UNIT[unit]).toFixed(precision)).toString();
}

export function formatDimensions(widthMm: number, heightMm: number, unit: PatternUnit = "cm") {
  return `${formatMeasurement(widthMm, unit)} × ${formatMeasurement(heightMm, unit)} ${unit}`;
}

/** SVG physical lengths retain precision so unit changes preserve print scale. */
export function svgLength(mm: number, unit: PatternUnit = "mm") {
  return `${Number((mm / MM_PER_UNIT[unit]).toFixed(8))}${unit}`;
}
