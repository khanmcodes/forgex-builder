export type PatternUnit = "mm" | "cm" | "in";

export type PatternPieceData = {
  id: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  label: string;
  cut: number;
  kind: "rib" | "sleeve" | "body";
  artwork?: boolean;
  mirror?: boolean;
  showLogo?: boolean;
};

/** BlankBuilder tee-t12 outlines — stacked sheet (neck → sleeves → body). */
export const PATTERN_PIECES: PatternPieceData[] = [
  {
    id: "neck-front",
    xCm: 13.43,
    yCm: 1.5,
    widthCm: 29.33,
    heightCm: 2.12,
    label: "Neck rib · front",
    cut: 1,
    kind: "rib",
  },
  {
    id: "neck-back",
    xCm: 73.7,
    yCm: 1.5,
    widthCm: 19.64,
    heightCm: 2.1,
    label: "Neck rib · back",
    cut: 1,
    kind: "rib",
  },
  {
    id: "sleeve-right",
    xCm: 9.62,
    yCm: 4.87,
    widthCm: 36.96,
    heightCm: 22.09,
    label: "Right sleeve",
    cut: 1,
    kind: "sleeve",
  },
  {
    id: "sleeve-left",
    xCm: 65.03,
    yCm: 4.87,
    widthCm: 36.99,
    heightCm: 22.11,
    label: "Left sleeve",
    cut: 1,
    kind: "sleeve",
    mirror: true,
    showLogo: true,
  },
  {
    id: "front",
    xCm: 1.5,
    yCm: 28.21,
    widthCm: 53.19,
    heightCm: 73.26,
    label: "Front",
    cut: 1,
    kind: "body",
  },
  {
    id: "back",
    xCm: 56.94,
    yCm: 28.21,
    widthCm: 53.16,
    heightCm: 73.23,
    label: "Back",
    cut: 1,
    kind: "body",
  },
];

export const PX_PER_CM = 9;
export const MM_PER_CM = 10;

export function formatPieceSize(
  widthCm: number,
  heightCm: number,
  cut: number,
  unit: PatternUnit,
): string {
  if (unit === "mm") {
    return `${Math.round(widthCm * 10)} × ${Math.round(heightCm * 10)} mm · cut ${cut}`;
  }
  if (unit === "in") {
    const w = widthCm / 2.54;
    const h = heightCm / 2.54;
    return `${w.toFixed(1)} × ${h.toFixed(1)} in · cut ${cut}`;
  }
  return `${widthCm} × ${heightCm} cm · cut ${cut}`;
}

export const PATTERN_LABEL_SPACE_MM = 36;
export const PATTERN_SVG_PAD_MM = 28;

/** Tight bounds of all pieces (mm), for mapping prints → garment UV atlas. */
export function patternPrintSheetBoundsMm() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of PATTERN_PIECES) {
    const x = p.xCm * MM_PER_CM;
    const y = p.yCm * MM_PER_CM;
    const w = p.widthCm * MM_PER_CM;
    const h = p.heightCm * MM_PER_CM;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }
  return {
    minX,
    minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function patternBoundsMm() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of PATTERN_PIECES) {
    const x = p.xCm * MM_PER_CM;
    const y = p.yCm * MM_PER_CM;
    const w = p.widthCm * MM_PER_CM;
    const h = p.heightCm * MM_PER_CM;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y - PATTERN_LABEL_SPACE_MM);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h + PATTERN_LABEL_SPACE_MM);
  }
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

export function patternSvgMetrics() {
  const bounds = patternBoundsMm();
  const pad = PATTERN_SVG_PAD_MM;
  return {
    viewBox: [
      bounds.minX - pad,
      bounds.minY - pad,
      bounds.width + pad * 2,
      bounds.height + pad * 2,
    ].join(" "),
    widthMm: bounds.width + pad * 2,
    heightMm: bounds.height + pad * 2,
  };
}