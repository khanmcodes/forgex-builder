import type { PatternPieceId } from "@/lib/designDocument";
import type { PieceUvWindow } from "@/lib/printUvCalibration";
import { ELEMENT_TO_PIECE } from "./constants";
import { sleeveUvWindowOverride } from "./pieceSleeveUvAxes";
import { parseSvgDocument } from "./svgCustomize";
import { pieceUvWindowFromSvgLayout } from "./uvPanelBounds";

const PANEL_SELECTOR = "[ElementName]";

function isPanelElement(el: Element): boolean {
  const name = el.getAttribute("ElementName") ?? "";
  return Boolean(el.id) && !name.startsWith("ELEMENT");
}

/** Parse panel rects from UV layout SVG (same source as region map). */
export function pieceUvWindowsFromSvgText(
  svgText: string,
): Partial<Record<PatternPieceId, PieceUvWindow>> {
  const doc = parseSvgDocument(svgText);
  const out: Partial<Record<PatternPieceId, PieceUvWindow>> = {};
  for (const el of doc.querySelectorAll(PANEL_SELECTOR)) {
    if (!isPanelElement(el)) continue;
    const label = el.getAttribute("ElementName") ?? "";
    const pieceId = ELEMENT_TO_PIECE[label];
    if (!pieceId) continue;
    const x = Number(el.getAttribute("x") ?? 0);
    const y = Number(el.getAttribute("y") ?? 0);
    const w = Number(el.getAttribute("width") ?? 0);
    const h = Number(el.getAttribute("height") ?? 0);
    if (!(w > 0 && h > 0)) continue;
    out[pieceId] = { u0: x, v0: y, u1: x + w, v1: y + h };
  }
  return out;
}

let cachedSvgUrl: string | null = null;
let cachedWindows: Partial<Record<PatternPieceId, PieceUvWindow>> | null =
  null;

export async function loadPieceUvWindowsFromSvgUrl(
  svgUrl: string,
): Promise<Partial<Record<PatternPieceId, PieceUvWindow>>> {
  if (cachedSvgUrl === svgUrl && cachedWindows) return cachedWindows;
  const res = await fetch(svgUrl);
  const text = await res.text();
  const parsed = pieceUvWindowsFromSvgText(text);
  cachedSvgUrl = svgUrl;
  cachedWindows = parsed;
  return parsed;
}

/** Sync fallback baked from `public/uv/model_R_neck_shirt_uv.svg`. */
export function pieceUvWindowForGarment(
  pieceId: PatternPieceId,
): PieceUvWindow | null {
  return sleeveUvWindowOverride(pieceId) ?? pieceUvWindowFromSvgLayout(pieceId);
}