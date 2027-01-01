import type { PatternPieceId, PrintLayer } from "@/lib/designDocument";
import { piecesForId, ALL_PATTERN_PIECES, MM_PER_CM } from "@/components/editor/sewing-pattern/patternData";
import { measureTextLayerBoxMm, MM_PER_FONT_UNIT, TEXT_PAD_X_MM, TEXT_PAD_Y_MM } from "./textLayerMeasure";

export type PlaceAtPreset = {
  mark: "panel" | "name" | "number" | "logo" | "text" | "label";
  label: string;
  pieceId: Exclude<PatternPieceId, "neck-rib">;
  cx: number;
  cy: number;
  widthMm: number;
  heightMm: number;
};

// Centres are fractions of the piece. Print limits are in millimetres.
// Left and right are from the wearer's perspective.
const textPresets: PlaceAtPreset[] = [
  { label: "Player name", mark: "name", pieceId: "back", cx: .5, cy: .19, widthMm: 300, heightMm: 65 },
  { label: "Player number", mark: "number", pieceId: "back", cx: .5, cy: .47, widthMm: 240, heightMm: 295 },
  { label: "Chest", mark: "text", pieceId: "front", cx: .5, cy: .33, widthMm: 290, heightMm: 80 },
  { label: "Left chest", mark: "label", pieceId: "front", cx: .72, cy: .26, widthMm: 100, heightMm: 38 },
  { label: "Right chest", mark: "label", pieceId: "front", cx: .28, cy: .26, widthMm: 100, heightMm: 38 },
  { label: "Left sleeve", mark: "text", pieceId: "sleeve-left", cx: .5, cy: .66, widthMm: 140, heightMm: 45 },
  { label: "Right sleeve", mark: "text", pieceId: "sleeve-right", cx: .5, cy: .66, widthMm: 140, heightMm: 45 },
];

function fullPanel(pieceId: "front" | "back"): PlaceAtPreset {
  const piece = ALL_PATTERN_PIECES.find(p => p.id === pieceId)!;
  return {
    label: pieceId === "front" ? "Full chest" : "Full back",
    mark: "panel",
    pieceId,
    cx: 0.5,
    cy: 0.5,
    widthMm: piece.widthCm * MM_PER_CM,
    heightMm: piece.heightCm * MM_PER_CM,
  };
}

const imagePresets: PlaceAtPreset[] = [
  { label: "Left chest", mark: "logo", pieceId: "front", cx: .72, cy: .26, widthMm: 90, heightMm: 90 },
  { label: "Right chest", mark: "logo", pieceId: "front", cx: .28, cy: .26, widthMm: 90, heightMm: 90 },
  { label: "Chest", mark: "logo", pieceId: "front", cx: .5, cy: .38, widthMm: 270, heightMm: 250 },
  fullPanel("front"),
  fullPanel("back"),
  { label: "Left sleeve", mark: "logo", pieceId: "sleeve-left", cx: .5, cy: .46, widthMm: 85, heightMm: 85 },
  { label: "Right sleeve", mark: "logo", pieceId: "sleeve-right", cx: .5, cy: .46, widthMm: 85, heightMm: 85 },
  { label: "Back neck", mark: "logo", pieceId: "back", cx: .5, cy: .11, widthMm: 65, heightMm: 55 },
  { label: "Front hem", mark: "label", pieceId: "front", cx: .75, cy: .9, widthMm: 70, heightMm: 40 },
];

export function presetsForLayer(layer: PrintLayer) {
  const presets = layer.type === "text" ? textPresets : imagePresets;
  if (!piecesForId(layer.pieceId)[0].atlas) return presets;
  const mapped: PlaceAtPreset[] = presets.map(preset => {
    const pieceId = ("hoodie-" + preset.pieceId) as PlaceAtPreset["pieceId"];
    const piece = ALL_PATTERN_PIECES.find(p => p.id === pieceId)!;
    if (preset.mark === "panel") {
      return { ...preset, pieceId, widthMm: piece.widthCm * MM_PER_CM, heightMm: piece.heightCm * MM_PER_CM };
    }
    return { ...preset, pieceId };
  });
  mapped.push({
    label: "Pocket", mark: layer.type === "text" ? "text" : "logo", pieceId: "pocket",
    cx: .5, cy: .5, widthMm: layer.type === "text" ? 200 : 100, heightMm: layer.type === "text" ? 45 : 100,
  });
  return mapped;
}

export function presetCenter(preset: PlaceAtPreset) {
  const piece = ALL_PATTERN_PIECES.find(p => p.id === preset.pieceId)!;
  return {
    x: piece.widthCm * MM_PER_CM * preset.cx,
    y: piece.heightCm * MM_PER_CM * preset.cy,
  };
}

export function transformForPlaceAt(layer: PrintLayer, preset: PlaceAtPreset): Partial<PrintLayer> {
  const { x, y } = presetCenter(preset);
  const { widthMm, heightMm } = preset;
  const transform = { ...layer.transform, rotationDeg: 0 };
  if (layer.type === "text") {
    const text = preset.mark === "number" && !/^\d+$/.test(layer.text.trim())
      ? "11"
      : layer.text;
    const measure = (fontSize: number) => measureTextLayerBoxMm({
      ...layer, fontSize, text: layer.uppercase ? text.toUpperCase() : text,
    });
    // Keep padding and tracking in mm while fitting the actual glyphs.
    let fontSize = (heightMm - 2 * TEXT_PAD_Y_MM) / MM_PER_FONT_UNIT;
    let box = measure(fontSize);
    for (let i = 0; i < 4 && (box.widthMm > widthMm || box.heightMm > heightMm); i++) {
      const scale = Math.min(
        (widthMm - 2 * TEXT_PAD_X_MM) / (box.widthMm - 2 * TEXT_PAD_X_MM),
        (heightMm - 2 * TEXT_PAD_Y_MM) / (box.heightMm - 2 * TEXT_PAD_Y_MM),
      );
      fontSize = Math.max(1, Math.floor(fontSize * scale * 10) / 10);
      box = measure(fontSize);
    }
    transform.widthMm = Math.min(widthMm, box.widthMm);
    transform.heightMm = Math.min(heightMm, box.heightMm);
    transform.xMm = x - transform.widthMm / 2;
    transform.yMm = y - transform.heightMm / 2;
    return { pieceId: preset.pieceId, transform, fontSize, text, fixedWidth: false };
  }

  const ratio = layer.type === "image" && layer.naturalSize.w > 0 && layer.naturalSize.h > 0
    ? layer.naturalSize.w / layer.naturalSize.h
    : transform.widthMm / transform.heightMm;
  // Cover the full sewing piece, leaving excess artwork outside its cut line.
  const fit = preset.mark === "panel" ? Math.max : Math.min;
  transform.widthMm = fit(widthMm, heightMm * ratio);
  transform.heightMm = transform.widthMm / ratio;
  transform.xMm = x - transform.widthMm / 2;
  transform.yMm = y - transform.heightMm / 2;
  return { pieceId: preset.pieceId, transform, ...(layer.type === "image" ? { crop: undefined } : {}) };
}
