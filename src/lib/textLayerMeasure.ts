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

/**
 * Measure the axis-aligned box (mm) that fits the text without clipping.
 * Off-DOM measure uses 1px = 1 pattern mm so W/H match SVG user units.
 */
export function measureTextLayerBoxMm(opts: {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight?: number;
  letterSpacing?: number;
  italic?: boolean;
}): { widthMm: number; heightMm: number } {
  const raw = opts.text.length ? opts.text : " ";
  const lines = raw.split(/\n/);
  const fsMm = textFontSizeMm(opts.fontSize);
  const lh = Math.max(TEXT_MIN_LINE_HEIGHT, opts.lineHeight ?? 1.2);
  const lineHeightMm = fsMm * lh;

  let contentWidthMm = 0;

  if (typeof document !== "undefined") {
    // Prefer DOM measure — matches foreignObject / CSS text shaping.
    const el = document.createElement("div");
    el.style.cssText = [
      "position:absolute",
      "left:-99999px",
      "top:0",
      "visibility:hidden",
      "pointer-events:none",
      "white-space:pre",
      "width:max-content",
      "height:auto",
      "margin:0",
      "padding:0",
      "border:0",
      `font-family:${opts.fontFamily}, sans-serif`,
      `font-size:${fsMm}px`,
      `font-weight:${opts.fontWeight}`,
      `font-style:${opts.italic ? "italic" : "normal"}`,
      `line-height:${lh}`,
      // Match SVG export: spacing is in pattern mm (same numeric units as font-size here).
      opts.letterSpacing
        ? `letter-spacing:${opts.letterSpacing}px`
        : "letter-spacing:normal",
    ].join(";");
    el.textContent = raw;
    document.body.appendChild(el);
    const rect = el.getBoundingClientRect();
    contentWidthMm = Math.max(rect.width, fsMm * 0.5);
    document.body.removeChild(el);
  } else {
    // SSR fallback: ~0.55em average char width
    const maxChars = Math.max(...lines.map((l) => Math.max(1, l.length)));
    contentWidthMm = maxChars * fsMm * 0.55;
  }

  const widthMm = Math.max(fsMm, contentWidthMm + TEXT_PAD_X_MM * 2);
  const heightMm = Math.max(
    fsMm + TEXT_PAD_Y_MM * 2,
    lineHeightMm * lines.length + TEXT_PAD_Y_MM * 2,
  );

  return {
    widthMm: Math.round(widthMm * 10) / 10,
    heightMm: Math.round(heightMm * 10) / 10,
  };
}

type TextMeasureFields = Pick<
  TextPrintLayer,
  | "text"
  | "fontFamily"
  | "fontSize"
  | "fontWeight"
  | "lineHeight"
  | "letterSpacing"
  | "uppercase"
  | "italic"
  | "widthScale"
>;

/**
 * Largest font (mm) ≤ the requested size whose text block fits inside the
 * box, plus the block width so callers can centre it.
 */
export function fitTextInBoxMm(
  layer: TextMeasureFields,
  widthMm: number,
  heightMm: number,
): { fontMm: number; blockWidthMm: number } {
  const requested = textFontSizeMm(layer.fontSize);
  const box = measureTextLayerBoxMm({
    text: layer.uppercase ? layer.text.toUpperCase() : layer.text,
    fontFamily: layer.fontFamily,
    fontSize: layer.fontSize,
    fontWeight: layer.fontWeight,
    lineHeight: Math.max(TEXT_MIN_LINE_HEIGHT, layer.lineHeight ?? 1.2),
    letterSpacing: layer.letterSpacing,
    italic: layer.italic,
  });
  const contentW = Math.max(1e-3, box.widthMm - TEXT_PAD_X_MM * 2);
  const contentH = Math.max(1e-3, box.heightMm - TEXT_PAD_Y_MM * 2);
  const innerW = Math.max(1e-3, widthMm - TEXT_PAD_X_MM * 2);
  const innerH = Math.max(1e-3, heightMm - TEXT_PAD_Y_MM * 2);
  const scale = Math.min(1, innerW / contentW, innerH / contentH);
  return { fontMm: requested * scale, blockWidthMm: contentW * scale };
}

/** Fit a text layer's transform box to its content, preserving centre. */
export function fitTextTransformToContent(
  layer: TextMeasureFields & Pick<TextPrintLayer, "transform">,
): { widthMm: number; heightMm: number; xMm: number; yMm: number } {
  const box = measureTextLayerBoxMm({
    text: layer.uppercase ? layer.text.toUpperCase() : layer.text,
    fontFamily: layer.fontFamily,
    fontSize: layer.fontSize,
    fontWeight: layer.fontWeight,
    lineHeight: Math.max(TEXT_MIN_LINE_HEIGHT, layer.lineHeight ?? 1.2),
    letterSpacing: layer.letterSpacing,
    italic: layer.italic,
  });
  box.widthMm *= layer.widthScale ?? 1;
  const cx = layer.transform.xMm + layer.transform.widthMm / 2;
  const cy = layer.transform.yMm + layer.transform.heightMm / 2;
  return {
    widthMm: box.widthMm,
    heightMm: box.heightMm,
    xMm: cx - box.widthMm / 2,
    yMm: cy - box.heightMm / 2,
  };
}
