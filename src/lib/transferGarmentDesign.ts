import { ALL_PATTERN_PIECES, MM_PER_CM, piecesForModel, type PatternPieceData } from "@/components/editor/sewing-pattern/patternData";
import type { DesignAppearance } from "@/components/editor/EditorDesignContext";
import { sortLayersByZIndex, type PatternPieceId, type PrintLayer, type PrintTransform } from "./designDocument";
import { gradientForPiece, type FabricGradient } from "./fabricGradient";
import { pieceColorsAreUniform } from "./pieceColors";

export type GarmentDesign = { layers: PrintLayer[]; appearance: DesignAppearance };

// Match by the wearer's side, independent of the packing order in each atlas.
const sharedPanels = [
  ["front", "hoodie-front"],
  ["back", "hoodie-back"],
  ["sleeve-left", "hoodie-sleeve-left"],
  ["sleeve-right", "hoodie-sleeve-right"],
] as const satisfies readonly (readonly [PatternPieceId, PatternPieceId])[];

function matchesPlacement(a: PrintTransform, b: PrintTransform) {
  return Math.abs(a.xMm - b.xMm) < 0.001 &&
    Math.abs(a.yMm - b.yMm) < 0.001 &&
    Math.abs(a.widthMm - b.widthMm) < 0.001 &&
    Math.abs(a.heightMm - b.heightMm) < 0.001;
}

function projectTransform(t: PrintTransform, from: PatternPieceData, to: PatternPieceData) {
  const width = from.widthCm * MM_PER_CM;
  const height = from.heightCm * MM_PER_CM;
  const targetW = to.widthCm * MM_PER_CM;
  const targetH = to.heightCm * MM_PER_CM;
  const cx = (t.xMm + t.widthMm / 2) / width;
  const cy = (t.yMm + t.heightMm / 2) / height;

  // Keep logos at print size and maintain full coverage for panel-sized artwork.
  const coversPanel = t.widthMm >= width - .01 && t.heightMm >= height - .01;
  const scale = coversPanel
    ? Math.max(targetW / t.widthMm, targetH / t.heightMm)
    : Math.min(1, targetW / t.widthMm, targetH / t.heightMm);
  const widthMm = t.widthMm * scale;
  const heightMm = t.heightMm * scale;
  // Only constrain the edges that fit originally. Intentional bleeding and
  // off-panel artwork must still be clipped by the target's sewing outline.
  function position(center: number, size: number, panel: number, offset: number, oldSize: number, oldPanel: number) {
    const start = center * panel - size / 2;
    if (offset < 0 || offset + oldSize > oldPanel) return start;
    return Math.max(0, Math.min(panel - size, start));
  }
  const xMm = position(cx, widthMm, targetW, t.xMm, t.widthMm, width);
  const yMm = position(cy, heightMm, targetH, t.yMm, t.heightMm, height);
  return { ...t, xMm, yMm, widthMm, heightMm };
}

function placeArtwork(
  layer: PrintLayer, from: PatternPieceData, to: PatternPieceData, previous?: PrintLayer,
): PrintLayer {
  const t = layer.transform;
  // Fitting to a smaller sleeve or clipping at an edge can lose information.
  // If the print was left in place, restore its original dimensions exactly.
  const saved = previous?.pieceId === to.id ? previous.transform : undefined;
  const transform = saved && matchesPlacement(projectTransform(saved, to, from), t)
    ? { ...t, xMm: saved.xMm, yMm: saved.yMm, widthMm: saved.widthMm, heightMm: saved.heightMm }
    : projectTransform(t, from, to);
  const copy = { ...layer, pieceId: to.id as PatternPieceId, transform };
  const textScale = copy.transform.widthMm / t.widthMm;
  if (copy.type === "text" && textScale !== 1) {
    copy.fontSize *= textScale;
    if (copy.letterSpacing) copy.letterSpacing *= textScale;
    if (copy.outlineWidth) copy.outlineWidth *= textScale;
    if (copy.backgroundPadding) copy.backgroundPadding *= textScale;
  }
  return copy;
}

// Replace the shared stack in source order, keeping private layers in their
// existing positions in the layer list. Missing source items are deletions.
function mergeArtwork(source: PrintLayer[], target: PrintLayer[], modelId: string) {
  const routes = new Map<PatternPieceId, { from: PatternPieceData; to: PatternPieceData }>();
  const sharedIds = new Set<PatternPieceId>();
  for (const [tee, hoodie] of sharedPanels) {
    const [fromId, toId] = modelId === "hoodie" ? [tee, hoodie] : [hoodie, tee];
    const from = ALL_PATTERN_PIECES.find(p => p.id === fromId)!;
    const to = ALL_PATTERN_PIECES.find(p => p.id === toId)!;
    routes.set(fromId, { from, to });
    sharedIds.add(toId);
  }
  const existing = new Map(target.map(layer => [layer.id, layer]));
  const shared = sortLayersByZIndex(source).flatMap(layer => {
    const route = routes.get(layer.pieceId);
    return route ? [placeArtwork(layer, route.from, route.to, existing.get(layer.id))] : [];
  });
  let index = 0;
  const layers = sortLayersByZIndex(target).flatMap(layer => {
    if (!sharedIds.has(layer.pieceId)) return [layer];
    return index < shared.length ? [shared[index++]] : [];
  });
  return [...layers, ...shared.slice(index)].map((layer, zIndex) =>
    layer.zIndex === zIndex ? layer : { ...layer, zIndex });
}

function sameArtwork(a: PrintLayer[], b: PrintLayer[]) {
  if (a.length !== b.length) return false;
  const ordered = sortLayersByZIndex(b);
  return a.every((layer, i) => {
    // Compare data URLs by value directly without serializing large uploads.
    const { src: srcA, ...fieldsA } = layer.type === "image" ? layer : { ...layer, src: null };
    const { src: srcB, ...fieldsB } = ordered[i].type === "image" ? ordered[i] : { ...ordered[i], src: null };
    fieldsB.zIndex = fieldsA.zIndex; // Only the stacking order matters.
    return srcA === srcB && JSON.stringify(fieldsA) === JSON.stringify(fieldsB);
  });
}

/** The outgoing garment owns the four shared panels. All other pieces keep their own design. */
export function transferGarmentDesign(
  source: GarmentDesign, modelId: string, destination: GarmentDesign, fresh = false,
): GarmentDesign {
  const target = piecesForModel(modelId);
  const colors = { ...destination.appearance.pieceColors };
  const { pieceColors, fabricGradient, colorMode } = source.appearance;
  const panels: NonNullable<FabricGradient["panels"]> = {};
  const uniform = fresh && pieceColorsAreUniform(pieceColors);
  // A uniform fill may initialize an unused model's trims only once.
  const fills = fresh && colorMode === "gradient"
    ? Object.keys(pieceColors).map(id => gradientForPiece(fabricGradient, id))
    : [];
  const globalFill = fills[0] && fills.every(fill =>
    JSON.stringify(fill?.stops) === JSON.stringify(fills[0]?.stops)) ? fills[0] : null;

  for (const piece of target) {
    const id = piece.id as PatternPieceId;
    const pair = sharedPanels.find(([tee, hoodie]) => id === tee || id === hoodie);
    if (pair) {
      const sourceId = modelId === "hoodie" ? pair[0] : pair[1];
      colors[id] = pieceColors[sourceId];
      const fill = colorMode === "gradient" && gradientForPiece(fabricGradient, sourceId);
      if (fill) panels[id] = { stops: fill.stops };
    } else {
      if (uniform) colors[id] = pieceColors.front ?? pieceColors["hoodie-front"];
      const retained = destination.appearance.colorMode === "gradient" &&
        gradientForPiece(destination.appearance.fabricGradient, id);
      const fill = retained || globalFill;
      if (fill) panels[id] = { stops: fill.stops };
    }
  }

  const layers = mergeArtwork(source.layers, destination.layers, modelId);
  const hasGradient = Object.keys(panels).length > 0;
  const appearance: DesignAppearance = {
    ...source.appearance,
    pieceColors: colors,
    colorMode: hasGradient ? "gradient" : "solid",
    fabricGradient: hasGradient ? { stops: fabricGradient.stops, panels } : destination.appearance.fabricGradient,
  };
  const sameAppearance = JSON.stringify(appearance) === JSON.stringify(destination.appearance);
  if (sameAppearance && sameArtwork(layers, destination.layers)) return destination;
  return {
    layers,
    appearance: sameAppearance ? destination.appearance : structuredClone(appearance),
  };
}
