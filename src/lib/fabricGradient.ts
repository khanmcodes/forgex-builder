import { ALL_PATTERN_PIECES } from "@/components/editor/sewing-pattern/patternData";
import { PIECE_COLOR_IDS } from "./pieceColors";
import type { PatternPieceId } from "./designDocument";
import { hexToRgb, normalizeHex } from "@/lib/color";
import { adjustFabricColor } from "@/lib/fabricColor";

export const MAX_FABRIC_GRADIENT_STOPS = 5;

export type FabricGradientStop = {
  id: string;
  color: string;
  /** 0 = top of garment, 1 = bottom */
  position: number;
  opacity: number;
};

export type FabricGradient = {
  stops: FabricGradientStop[];
  /** When present, only these body panels use gradients. */
  panels?: Partial<Record<PatternPieceId, { stops: FabricGradientStop[] }>>;
};

export function gradientForPiece(gradient: FabricGradient, pieceId: string): FabricGradient | null {
  if (!ALL_PATTERN_PIECES.some(p => p.id === pieceId)) return null;
  return gradient.panels ? gradient.panels[pieceId as PatternPieceId] ?? null : gradient;
}

export function setPieceGradient(gradient: FabricGradient, target: "all" | PatternPieceId, value: FabricGradient | null, enabled: boolean, ids = PIECE_COLOR_IDS): FabricGradient {
  const panels = { ...(enabled ? gradient.panels ?? Object.fromEntries(ids.map(id => [id, { stops: gradient.stops }])) : {}) };
  for (const id of target === "all" ? ids : [target]) {
    if (value) panels[id] = { stops: value.stops };
    else delete panels[id];
  }
  return { ...gradient, panels };
}

export function createFabricGradientId() {
  return `g-${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultFabricGradient(topColor: string): FabricGradient {
  return {
    stops: [
      {
        id: createFabricGradientId(),
        color: normalizeHex(topColor),
        position: 0,
        opacity: 1,
      },
      {
        id: createFabricGradientId(),
        color: "#F5F5F5",
        position: 1,
        opacity: 1,
      },
    ],
  };
}

export function sortGradientStops(stops: FabricGradientStop[]) {
  return [...stops].sort((a, b) => a.position - b.position);
}

export function resolveGradientStopId(
  gradient: FabricGradient,
  selectedStopId: string,
) {
  const sorted = sortGradientStops(gradient.stops);
  if (sorted.some((stop) => stop.id === selectedStopId)) return selectedStopId;
  return sorted[0]?.id ?? "";
}

export function setGradientStopColor(
  gradient: FabricGradient,
  stopId: string,
  color: string,
): FabricGradient {
  return {
    ...gradient,
    stops: gradient.stops.map((stop) =>
      stop.id === stopId ? { ...stop, color: normalizeHex(color) } : stop,
    ),
  };
}

export function fabricGradientCss(
  gradient: FabricGradient,
  brightness = 1,
  contrast = 1,
): string {
  const sorted = sortGradientStops(gradient.stops);
  const parts = sorted.map((stop) => {
    const color = gradientStopRgba(stop, brightness, contrast);
    const pct = `${Math.round(clamp01(stop.position) * 100)}%`;
    return `${color} ${pct}`;
  });
  return `linear-gradient(to right, ${parts.join(", ")})`;
}

export function fabricGradientSvgStops(
  gradient: FabricGradient,
  brightness = 1,
  contrast = 1,
): { offset: number; color: string; opacity: number }[] {
  return sortGradientStops(gradient.stops).map((stop) => ({
    offset: clamp01(stop.position),
    color: adjustFabricColor(stop.color, brightness, contrast),
    opacity: clamp01(stop.opacity),
  }));
}

export function swapGradientEnds(gradient: FabricGradient): FabricGradient {
  const sorted = sortGradientStops(gradient.stops);
  if (sorted.length < 2) return gradient;
  return { ...gradient, stops: gradient.stops.map(stop => ({ ...stop, position: clamp01(1 - stop.position) })) };
}

export function gradientStopRgba(
  stop: FabricGradientStop,
  brightness = 1,
  contrast = 1,
) {
  const { r, g, b } = hexToRgb(adjustFabricColor(stop.color, brightness, contrast));
  return `rgba(${r}, ${g}, ${b}, ${clamp01(stop.opacity)})`;
}

/** `t`: 0 = top of garment, 1 = bottom */
export function sampleFabricGradientRgb(
  gradient: FabricGradient,
  t: number,
  brightness = 1,
  contrast = 1,
): { r: number; g: number; b: number } {
  const sorted = sortGradientStops(gradient.stops);
  if (sorted.length === 0) return { r: 1, g: 1, b: 1 };

  const u = clamp01(t);
  const first = stopRgbaChannels(sorted[0], brightness, contrast);
  const last = stopRgbaChannels(
    sorted[sorted.length - 1],
    brightness,
    contrast,
  );

  if (u <= sorted[0].position) return channelsToRgb(first);
  if (u >= sorted[sorted.length - 1].position) return channelsToRgb(last);

  for (let i = 0; i < sorted.length - 1; i++) {
    const left = sorted[i];
    const right = sorted[i + 1];
    if (u < left.position || u > right.position) continue;
    const span = right.position - left.position || 1;
    const local = (u - left.position) / span;
    const a = stopRgbaChannels(left, brightness, contrast);
    const b = stopRgbaChannels(right, brightness, contrast);
    return channelsToRgb(mixChannels(a, b, local));
  }

  return channelsToRgb(last);
}

function stopRgbaChannels(
  stop: FabricGradientStop,
  brightness: number,
  contrast: number,
) {
  const hex = adjustFabricColor(stop.color, brightness, contrast);
  const { r, g, b } = hexToRgb(hex);
  const a = clamp01(stop.opacity);
  return {
    r: (r / 255) * a + (1 - a),
    g: (g / 255) * a + (1 - a),
    b: (b / 255) * a + (1 - a),
    a,
  };
}

function mixChannels(
  a: { r: number; g: number; b: number; a: number },
  b: { r: number; g: number; b: number; a: number },
  t: number,
) {
  const k = clamp01(t);
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
    a: a.a + (b.a - a.a) * k,
  };
}

function channelsToRgb(c: { r: number; g: number; b: number }) {
  return {
    r: clamp01(c.r),
    g: clamp01(c.g),
    b: clamp01(c.b),
  };
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}