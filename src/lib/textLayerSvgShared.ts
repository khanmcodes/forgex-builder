import type { TextPrintLayer } from "@/lib/designDocument";
import {
  fitTextInBoxMm,
  SVG_ALPHABETIC_FROM_CENTER,
  TEXT_MIN_LINE_HEIGHT,
} from "@/lib/textLayerMeasure";

export type TextLayerSvgLayout = {
  display: string;
  lines: string[];
  fontMm: number;
  blockWidthMm: number;
  lineHeight: number;
  firstBaselineY: number;
  anchor: "start" | "middle" | "end";
  x: number;
  clipId: string;
};

export function getTextLayerSvgLayout(
  layer: TextPrintLayer,
  widthMm: number,
  heightMm: number,
  clipId: string,
): TextLayerSvgLayout {
  const display = layer.uppercase ? layer.text.toUpperCase() : layer.text;
  const lines = display.length ? display.split(/\n/) : [" "];
  const lh = Math.max(TEXT_MIN_LINE_HEIGHT, layer.lineHeight ?? 1.2);
  const layoutWidth = widthMm / (layer.widthScale ?? 1);
  const { fontMm, blockWidthMm } = fitTextInBoxMm(layer, layoutWidth, heightMm);
  const lineHeight = fontMm * lh;
  const blockH = lineHeight * lines.length;
  const firstBaselineY =
    heightMm / 2 -
    blockH / 2 +
    lineHeight / 2 +
    fontMm * SVG_ALPHABETIC_FROM_CENTER;
  const anchor =
    layer.align === "left" ? "start" : layer.align === "right" ? "end" : "middle";
  const x =
    layer.align === "left"
      ? (layoutWidth - blockWidthMm) / 2
      : layer.align === "right"
        ? (layoutWidth + blockWidthMm) / 2
        : layoutWidth / 2;

  return {
    display,
    lines,
    fontMm,
    blockWidthMm,
    lineHeight,
    firstBaselineY,
    anchor,
    x,
    clipId,
  };
}

/** SVG `letter-spacing` in pattern mm (same as on-canvas SVG). */
export function svgLetterSpacingValue(layer: TextPrintLayer): number | undefined {
  if (layer.letterSpacing == null || layer.letterSpacing === 0) return undefined;
  return layer.letterSpacing;
}

/**
 * Safe `font-family` attribute value for exported SVG markup.
 * Never emits raw `"` — that terminates a double-quoted XML attribute early
 * and makes viewers refuse to open the file.
 */
export function quoteFontFamily(fontFamily: string) {
  const cleaned = fontFamily.replace(/["']/g, "").trim() || "sans-serif";
  if (/sans-serif/i.test(cleaned)) return cleaned;
  return `${cleaned}, sans-serif`;
}
