import { cutHeightCm, MM_PER_CM, type PatternPieceData } from "@/components/editor/sewing-pattern/patternData";
import { buildPiecePath } from "@/components/editor/sewing-pattern/patternShapes";

export function gradedPiecePath(piece: PatternPieceData, scale: { x: number; y: number }, inset = 0) {
  const width = piece.widthCm * MM_PER_CM;
  const height = cutHeightCm(piece) * MM_PER_CM;
  if (!["front", "back", "hoodie-front", "hoodie-back"].includes(piece.id)) return buildPiecePath(piece, inset, inset, width * scale.x, height * scale.y);
  const path = buildPiecePath(piece, 0, 0, width, height);
  const gradedWidth = width * scale.x;
  const gradedHeight = height * scale.y;

  function gradeX(x: number) {
    if (!["front", "back", "hoodie-front", "hoodie-back"].includes(piece.id)) return x * scale.x;
    const center = width / 2;
    const neckHalf = width * 0.2;
    const gradedCenter = gradedWidth / 2;
    const gradedNeckHalf = neckHalf * (1 + (scale.x - 1) * 0.25);
    const distance = Math.abs(x - center);
    const mapped = distance <= neckHalf
      ? distance * gradedNeckHalf / neckHalf
      : gradedNeckHalf + (distance - neckHalf) * (gradedCenter - gradedNeckHalf) / (center - neckHalf);
    return gradedCenter + Math.sign(x - center) * mapped;
  }

  function gradeY(y: number) {
    if (!["front", "back", "hoodie-front", "hoodie-back"].includes(piece.id)) return y * scale.y;
    // Keep the neckline and shoulder depth close to the base block. Add
    // most of the length below the armhole.
    const upper = height * 0.3;
    const gradedUpper = upper * (1 + (scale.y - 1) * 0.4);
    return y <= upper ? y * gradedUpper / upper
      : gradedUpper + (y - upper) * (gradedHeight - gradedUpper) / (height - upper);
  }

  return path.replace(/([ML])(-?[0-9.]+)\s+(-?[0-9.]+)/g, (_, command: string, x: string, y: string) =>
    `${command}${(inset + gradeX(Number(x))).toFixed(2)} ${(inset + gradeY(Number(y))).toFixed(2)}`);
}
