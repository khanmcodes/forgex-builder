import type { TextPrintLayer } from "@/lib/designDocument";

/**
 * Convert editor fontSize → rendered height in pattern millimetres.
 * Kept in sync with PrintLayersOverlay.
 */
export function textFontSizeMm(fontSize: number): number {
  return Math.max(2, fontSize * 0.35);
}

/** Match PrintLayersOverlay foreignObject padding (`2mm 3mm`). */
const PAD_X_MM = 3;
const PAD_Y_MM = 2;

/**
 * Measure the axis-aligned box (mm) that fits the text without clipping.
 * Uses the same font metrics as the pattern overlay so W/H hug the glyphs.
 */
export function measureTextLayerBoxMm(opts: {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight?: number;
  letterSpacing?: number;
}): { widthMm: number; heightMm: number } {
  const raw = opts.text.length ? opts.text : " ";
  const lines = raw.split(/\n/);
  const fsMm = textFontSizeMm(opts.fontSize);
  const lh = opts.lineHeight ?? 1.2;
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
      `font-size:${fsMm}mm`,
      `font-weight:${opts.fontWeight}`,
      `line-height:${lh}`,
      opts.letterSpacing
        ? `letter-spacing:${opts.letterSpacing}px`
        : "letter-spacing:normal",
    ].join(";");
    el.textContent = raw;
    document.body.appendChild(el);
    const rect = el.getBoundingClientRect();
    // Convert CSS px → mm via the same mm font-size we set.
    const pxPerMm = rect.height > 0 ? rect.height / (lineHeightMm * lines.length || fsMm) : 96 / 25.4;
    // More stable: use the computed font size in px.
    const computed = getComputedStyle(el);
    const fontPx = parseFloat(computed.fontSize) || fsMm * (96 / 25.4);
    const mmPerPx = fsMm / fontPx;
    contentWidthMm = Math.max(rect.width * mmPerPx, fsMm * 0.5);
    document.body.removeChild(el);
  } else {
    // SSR fallback: ~0.55em average char width
    const maxChars = Math.max(...lines.map((l) => Math.max(1, l.length)));
    contentWidthMm = maxChars * fsMm * 0.55;
  }

  const widthMm = Math.max(fsMm, contentWidthMm + PAD_X_MM * 2);
  const heightMm = Math.max(
    fsMm + PAD_Y_MM * 2,
    lineHeightMm * lines.length + PAD_Y_MM * 2,
  );

  return {
    widthMm: Math.round(widthMm * 10) / 10,
    heightMm: Math.round(heightMm * 10) / 10,
  };
}

/** Fit a text layer's transform box to its content, preserving centre. */
export function fitTextTransformToContent(
  layer: Pick<
    TextPrintLayer,
    | "text"
    | "fontFamily"
    | "fontSize"
    | "fontWeight"
    | "lineHeight"
    | "letterSpacing"
    | "transform"
  >,
): { widthMm: number; heightMm: number; xMm: number; yMm: number } {
  const box = measureTextLayerBoxMm({
    text: layer.text,
    fontFamily: layer.fontFamily,
    fontSize: layer.fontSize,
    fontWeight: layer.fontWeight,
    lineHeight: layer.lineHeight,
    letterSpacing: layer.letterSpacing,
  });
  const cx = layer.transform.xMm + layer.transform.widthMm / 2;
  const cy = layer.transform.yMm + layer.transform.heightMm / 2;
  return {
    widthMm: box.widthMm,
    heightMm: box.heightMm,
    xMm: cx - box.widthMm / 2,
    yMm: cy - box.heightMm / 2,
  };
}
