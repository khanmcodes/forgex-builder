import { textBackgroundRadius } from "@/lib/designDocument";
import type { TextPrintLayer } from "@/lib/designDocument";
import {
  layoutTextMm,
  setTextCanvasFont,
  TEXT_PAD_X_MM,
  SVG_ALPHABETIC_FROM_CENTER,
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
  const { display, lines, fontMm, blockWidthMm, lineHeight } = layoutTextMm(layer, widthMm);
  const blockH = lineHeight * lines.length;
  const firstBaselineY =
    heightMm / 2 -
    blockH / 2 +
    lineHeight / 2 +
    fontMm * SVG_ALPHABETIC_FROM_CENTER;
  const anchor =
    layer.align === "left" ? "start" : layer.align === "right" ? "end" : "middle";
  const inset = Math.max(0, Math.min(TEXT_PAD_X_MM + (layer.backgroundPadding ?? 0), (widthMm - blockWidthMm) / 2));
  const x = layer.align === "left" ? inset : layer.align === "right" ? widthMm - inset : widthMm / 2;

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

/** Use the pattern's line breaks and baseline for every canvas projection. */
export function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextPrintLayer,
  width: number,
  height: number,
) {
  const { widthMm, heightMm } = layer.transform;
  const layout = getTextLayerSvgLayout(layer, widthMm, heightMm, layer.id);
  ctx.save();
  ctx.scale(width / widthMm, height / heightMm);
  if (layer.backgroundColor) {
    ctx.save();
    ctx.globalAlpha *= layer.backgroundOpacity ?? 1;
    ctx.fillStyle = layer.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(0, 0, widthMm, heightMm, textBackgroundRadius(layer));
    ctx.fill();
    ctx.restore();
  }
  setTextCanvasFont(ctx, layer, layout.fontMm);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = layout.anchor === "middle" ? "center" : layout.anchor;
  ctx.fillStyle = layer.fill;
  layout.lines.forEach((line, index) => {
    if (layer.outlineColor) {
      ctx.strokeStyle = layer.outlineColor;
      ctx.lineWidth = layer.outlineWidth ?? 0.6;
      ctx.lineJoin = "round";
      ctx.strokeText(line, layout.x, layout.firstBaselineY + index * layout.lineHeight);
    }
    ctx.fillText(line, layout.x, layout.firstBaselineY + index * layout.lineHeight);
  });
  ctx.restore();
}
