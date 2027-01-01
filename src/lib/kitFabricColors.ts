/** Sport / kit-forward palette — 3×6 grid in Fabric sidebar. */
export const KIT_FABRIC_SWATCHES = [
  // Neutrals & blues
  "#FFFFFF",
  "#0A0A0A",
  "#1B2A4A",
  "#1E4D9C",
  "#3B82F6",
  "#00A3E0",
  // Reds, orange, gold
  "#C8102E",
  "#8B1E3F",
  "#E85D04",
  "#F5C518",
  "#FFED00",
  "#D4A017",
  // Greens, teal, purple, grey
  "#0B6E4F",
  "#00843D",
  "#2ECC71",
  "#0D9488",
  "#5B2C6F",
  "#6B7280",
] as const;

/** 7th swatch — default kit colour on first load. */
export const DEFAULT_FABRIC_COLOR: string = KIT_FABRIC_SWATCHES[6];


const COLOR_NAMES = ["White", "Black", "Navy", "Royal blue", "Blue", "Sky blue", "Crimson", "Burgundy", "Orange", "Gold", "Yellow", "Mustard", "Forest green", "Emerald", "Green", "Teal", "Purple", "Gray"];
export function fabricColorLabel(hex: string) {
  const index = KIT_FABRIC_SWATCHES.findIndex(color => color.toUpperCase() === hex.toUpperCase());
  return `${COLOR_NAMES[index] ?? "Custom color"} · ${hex.toUpperCase()}`;
}
