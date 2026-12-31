import type { TextPrintLayer } from "@/lib/designDocument";

export const MM_PER_FONT_UNIT = 0.35;

/**
 * Convert editor fontSize → rendered height in pattern millimetres.
 * Kept in sync with PrintLayersOverlay SVG text.
 */
export function textFontSizeMm(fontSize: number): number {
  return Math.max(2, fontSize * MM_PER_FONT_UNIT);
}

/** Match PrintLayersOverlay text padding. */
export const TEXT_PAD_X_MM = 3;
export const TEXT_PAD_Y_MM = 2;

/**
 * How far the alphabetic baseline sits below the visual centre of a line,
 * as a fraction of font size. Used because Safari ignores SVG
 * `dominant-baseline: middle` and falls back to alphabetic — if we keep
 * `middle` and centre the y, WebKit paints glyphs above the box.
 *
 * ≈ (ascent − descent) / 2 for a typical Latin em box (~0.8 / 0.2).
 */
export const SVG_ALPHABETIC_FROM_CENTER = 0.35;

/** Minimum line box vs font size so ascenders/descenders stay inside. */
export const TEXT_MIN_LINE_HEIGHT = 1.2;

type TextMeasureFields = Pick<
  TextPrintLayer,
  "backgroundPadding" | "text" | "fontFamily" | "fontSize" | "fontWeight" | "lineHeight" | "letterSpacing" | "uppercase" | "italic"
>;

export function setTextCanvasFont(
  ctx: CanvasRenderingContext2D,
  layer: TextMeasureFields,
  fontMm: number,
) {
  ctx.font = `${layer.italic ? "italic " : ""}${layer.fontWeight} ${fontMm}px ${layer.fontFamily}, sans-serif`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${layer.letterSpacing ?? 0}px`;
}

let measurementContext: CanvasRenderingContext2D | null = null;

function lineMeasurer(layer: TextMeasureFields, fontMm: number) {
  // Measure at pattern scale so zoom and texture resolution never affect wrapping.
  if (!measurementContext && typeof document !== "undefined") {
    measurementContext = document.createElement("canvas").getContext("2d");
  }
  const ctx = measurementContext;
  const spacing = layer.letterSpacing ?? 0;
  if (ctx) setTextCanvasFont(ctx, layer, fontMm);

  return (text: string) => {
    if (!ctx) return Array.from(text).length * (fontMm * 0.55 + spacing);
    const width = ctx.measureText(text).width;
    return spacing && !("letterSpacing" in ctx) ? width + Array.from(text).length * spacing : width;
  };
}

/** Keep hard breaks (including empty lines) and never write soft wraps back to the layer. */
function wrapParagraph(text: string, limit: number, measure: (text: string) => number) {
  if (!Number.isFinite(limit) || measure(text) <= limit) return [text];
  const lines: string[] = [];
  let line = "";
  for (const match of text.matchAll(/(\s*)(\S+)/gu)) {
    const [, spaces, word] = match;
    const candidate = line + spaces + word;
    if (measure(candidate) <= limit) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (measure(word) <= limit) continue;

    // Only split a word when it can't fit even on an empty line.
    line = "";
    const characters = typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter().segment(word), part => part.segment)
      : Array.from(word);
    for (const segment of characters) {
      if (line && measure(line + segment) > limit) {
        lines.push(line);
        line = "";
      }
      line += segment;
    }
  }
  lines.push(line);
  return lines;
}

/** No width means natural sizing for new layers and placement presets. */
export function layoutTextMm(layer: TextMeasureFields, widthMm?: number) {
  const display = layer.uppercase ? layer.text.toUpperCase() : layer.text;
  const fontMm = textFontSizeMm(layer.fontSize);
  const lineHeight = fontMm * Math.max(TEXT_MIN_LINE_HEIGHT, layer.lineHeight ?? 1.2);
  const measure = lineMeasurer(layer, fontMm);
  const limit = widthMm == null ? Infinity : Math.max(0, widthMm - (TEXT_PAD_X_MM + (layer.backgroundPadding ?? 0)) * 2);
  const lines = display.split(/\r\n?|\n/).flatMap(line => wrapParagraph(line, limit, measure));
  const blockWidthMm = lines.reduce((width, line) => Math.max(width, measure(line)), 0);
  return { display, lines, fontMm, lineHeight, blockWidthMm };
}

export function measureTextLayerBoxMm(layer: TextMeasureFields, widthMm?: number) {
  const { blockWidthMm, lines, fontMm, lineHeight } = layoutTextMm(layer, widthMm);
  const paddedWidth = blockWidthMm + (TEXT_PAD_X_MM + (layer.backgroundPadding ?? 0)) * 2;
  return {
    widthMm: widthMm ?? Math.ceil((blockWidthMm ? paddedWidth : Math.max(fontMm, paddedWidth)) * 10) / 10,
    heightMm: Math.ceil((lineHeight * lines.length + (TEXT_PAD_Y_MM + (layer.backgroundPadding ?? 0)) * 2) * 10) / 10,
  };
}

/** Keep the aligned edge midpoint (or centre) fixed in pattern coordinates. */
export function fitTextTransformToContent(
  layer: TextMeasureFields & Pick<TextPrintLayer, "transform" | "fixedWidth" | "align">,
  widthMm = layer.fixedWidth ? layer.transform.widthMm : undefined,
) {
  const box = measureTextLayerBoxMm(layer, widthMm);
  const t = layer.transform;
  const halfGrowth = (box.widthMm - t.widthMm) / 2;
  const shift = layer.align === "left" ? halfGrowth : layer.align === "right" ? -halfGrowth : 0;
  const angle = t.rotationDeg * Math.PI / 180;
  return {
    ...box,
    xMm: t.xMm - halfGrowth + shift * Math.cos(angle),
    yMm: t.yMm + (t.heightMm - box.heightMm) / 2 + shift * Math.sin(angle),
  };
}
