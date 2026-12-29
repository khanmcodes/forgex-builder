import { textBackgroundRadius } from "@/lib/designDocument";
import { imageFrame } from "@/lib/printImageFrame";
import {
  imageFlipTransform,
  layersForPiece,
  type PatternPieceId,
  type PrintLayer,
  type TextPrintLayer,
} from "@/lib/designDocument";
import {
  getTextLayerSvgLayout,
  quoteFontFamily,
  svgLetterSpacingValue,
} from "@/lib/textLayerSvgShared";

function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textLayerMarkup(layer: TextPrintLayer, widthMm: number, heightMm: number) {
  const clipId = `print-text-clip-${layer.id}`;
  const layout = getTextLayerSvgLayout(layer, widthMm, heightMm, clipId);
  const letterSpacing = svgLetterSpacingValue(layer);
  const letterSpacingAttr = letterSpacing
    ? ` letter-spacing="${letterSpacing}"`
    : "";

  const tspans = layout.lines
    .map(
      (line, i) =>
        `<tspan x="${layout.x}" y="${layout.firstBaselineY + i * layout.lineHeight}" dominant-baseline="alphabetic">${esc(line.length ? line : " ")}</tspan>`,
    )
    .join("");

  const mirror = layer.mirrored
    ? ` transform="translate(${widthMm}, 0) scale(-1, 1)"`
    : "";

  return `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${widthMm}" height="${heightMm}"/></clipPath></defs><g clip-path="url(#${clipId})"${mirror}>${layer.backgroundColor ? `<rect width="${widthMm}" height="${heightMm}" fill="${esc(layer.backgroundColor)}" fill-opacity="${layer.backgroundOpacity ?? 1}" rx="${textBackgroundRadius(layer)}"/>` : ""}<text stroke="${esc(layer.outlineColor ?? "none")}" stroke-width="${layer.outlineColor ? layer.outlineWidth ?? 0.6 : 0}" stroke-linejoin="round" paint-order="stroke fill" xml:space="preserve" font-family="${quoteFontFamily(layer.fontFamily)}" font-size="${layout.fontMm}" font-weight="${layer.fontWeight}" font-style="${layer.italic ? "italic" : "normal"}" fill="${esc(layer.fill)}" text-anchor="${layout.anchor}" dominant-baseline="alphabetic"${letterSpacingAttr}>${tspans}</text></g>`;
}

function singleLayerMarkup(layer: PrintLayer): string {
  const { xMm, yMm, widthMm, heightMm, rotationDeg, opacity } =
    layer.transform;
  const cx = xMm + widthMm / 2;
  const cy = yMm + heightMm / 2;

  let inner = "";
  if (layer.type === "image") {
    const src = esc(layer.src);
    const flip = imageFlipTransform(layer);
    const frame = imageFrame(layer);
    const clip = `image-frame-${esc(layer.id)}`;
    // Both href + xlink:href for Illustrator / older SVG viewers.
    inner = `<defs><clipPath id="${clip}"><rect width="${widthMm}" height="${heightMm}" rx="${frame.radius}"/></clipPath></defs><g clip-path="url(#${clip})">${layer.backgroundColor ? `<rect width="${widthMm}" height="${heightMm}" fill="${esc(layer.backgroundColor)}" fill-opacity="${layer.backgroundOpacity ?? 1}" rx="0"/>` : ""}<image${flip ? ` transform="${flip}"` : ""} href="${src}" xlink:href="${src}" x="${frame.x}" y="${frame.y}" width="${frame.width}" height="${frame.height}" preserveAspectRatio="xMidYMid meet"/></g>`;
  } else if (layer.type === "text") {
    inner = textLayerMarkup(layer, widthMm, heightMm);
  } else if (layer.type === "shape" && layer.shapeKind === "rect") {
    inner = `<rect width="${widthMm}" height="${heightMm}" fill="${esc(layer.fill)}" stroke="${esc(layer.stroke)}" stroke-width="${layer.strokeWidth * 0.35}"/>`;
  } else if (layer.type === "shape" && layer.shapeKind === "circle") {
    inner = `<ellipse cx="${widthMm / 2}" cy="${heightMm / 2}" rx="${widthMm / 2}" ry="${heightMm / 2}" fill="${esc(layer.fill)}" stroke="${esc(layer.stroke)}" stroke-width="${layer.strokeWidth * 0.35}"/>`;
  } else if (layer.type === "shape" && layer.shapeKind === "line") {
    inner = `<line x1="0" y1="${heightMm / 2}" x2="${widthMm}" y2="${heightMm / 2}" stroke="${esc(layer.stroke)}" stroke-width="${layer.strokeWidth * 0.35}" stroke-linecap="round"/>`;
  }

  return `<g transform="translate(${cx}, ${cy}) rotate(${rotationDeg}) translate(${-widthMm / 2}, ${-heightMm / 2})" opacity="${opacity}">${inner}</g>`;
}

export function piecePrintLayersMarkup(
  layers: PrintLayer[],
  pieceId: PatternPieceId,
  patternSide: "outside" | "inside",
): string {
  const pieceLayers = layersForPiece(layers, pieceId, patternSide, false);
  return pieceLayers.map((layer) => singleLayerMarkup(layer)).join("");
}

export function standalonePrintLayerSvg(
  layer: PrintLayer,
  paddingMm = 4,
): string {
  const { widthMm, heightMm } = layer.transform;
  const w = widthMm + paddingMm * 2;
  const h = heightMm + paddingMm * 2;
  const shifted = {
    ...layer,
    transform: {
      ...layer.transform,
      xMm: paddingMm,
      yMm: paddingMm,
    },
  };
  const inner = singleLayerMarkup(shifted as PrintLayer);
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
}