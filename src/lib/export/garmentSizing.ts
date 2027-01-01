export const garmentSizes = ["XXS", "XS", "S", "M", "L", "XL", "XXL"] as const;
export type GarmentSize = (typeof garmentSizes)[number];

// Flat garment width and body length in cm. XXS is extrapolated from XS.
// References: noiseorigin.com/size-guideline/ and
// sharpbydesign.com.au/pages/hoods-sweats-sizing-guide
const charts = {
  tee: [[40, 60], [43, 63], [46, 66], [49, 69], [52, 73], [55, 74], [56, 76]],
  hoodie: [[45.7, 63.4], [48.3, 66], [50.8, 68.6], [53.3, 71], [58.4, 73.7], [63.5, 76.2], [67.3, 78.7]],
} as const;

export function garmentMeasurement(modelId: string | undefined, size: GarmentSize) {
  const [widthCm, lengthCm] = charts[modelId === "hoodie" ? "hoodie" : "tee"][garmentSizes.indexOf(size)];
  return { widthCm, lengthCm };
}

export function gradingScale(modelId: string | undefined, size: GarmentSize) {
  const measurement = garmentMeasurement(modelId, size);
  const base = modelId === "hoodie" ? { widthCm: 56.69, lengthCm: 63.93 } : { widthCm: 53.19, lengthCm: 73.26 };
  return { x: measurement.widthCm / base.widthCm, y: measurement.lengthCm / base.lengthCm };
}

export function isGarmentSize(value: string): value is GarmentSize {
  return garmentSizes.some(size => size === value);
}
