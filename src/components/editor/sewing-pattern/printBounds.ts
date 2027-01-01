import type { PrintLayer } from "@/lib/designDocument";
import { ALL_PATTERN_PIECES, MM_PER_CM, type PatternPieceData } from "./patternData";
import { buildPiecePath } from "./patternShapes";

type Point = { x: number; y: number };
const outlines = new Map<string, Point[]>();

// Use the same piece-local millimetre paths as the SVG print clip. The
// imported outlines are polygons. Rib corners use short quadratic curves.
function outlinePoints(piece: PatternPieceData) {
  const cached = outlines.get(piece.id);
  if (cached) return cached;
  const path = buildPiecePath(piece, 0, 0, piece.widthCm * MM_PER_CM, piece.heightCm * MM_PER_CM);
  const points: Point[] = [];
  for (const [, command, coords] of path.matchAll(/([MLQ])([^MLQZ]+)/g)) {
    const [x, y, endX, endY] = coords.trim().split(/[ ,]+/).map(Number);
    if (command === "Q") {
      const start = points[points.length - 1];
      for (let i = 1; i <= 12; i++) {
        const t = i / 12, u = 1 - t;
        points.push({
          x: u * u * start.x + 2 * u * t * x + t * t * endX,
          y: u * u * start.y + 2 * u * t * y + t * t * endY,
        });
      }
    } else points.push({ x, y });
  }
  outlines.set(piece.id, points);
  return points;
}

// Segment vs open rectangle, using the two box axes and the edge normal.
// Checking just the corners misses necklines and other concave cutouts.
function crossesBox(a: Point, b: Point, w: number, h: number) {
  if (Math.min(a.x, b.x) >= w || Math.max(a.x, b.x) <= -w ||
      Math.min(a.y, b.y) >= h || Math.max(a.y, b.y) <= -h) return false;
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(a.x * dy - a.y * dx) < w * Math.abs(dy) + h * Math.abs(dx);
}

const results = new WeakMap<PrintLayer, boolean>();

export function needsStitchReview(layer: PrintLayer) {
  if (!layer.visible || layer.type === "shape" || layer.allowOverhang) return false;
  const cached = results.get(layer);
  if (cached !== undefined) return cached;
  const piece = ALL_PATTERN_PIECES.find(p => p.id === layer.pieceId);
  if (!piece) return false;
  const { xMm, yMm, widthMm, heightMm, rotationDeg } = layer.transform;
  const angle = rotationDeg * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const cx = xMm + widthMm / 2, cy = yMm + heightMm / 2;
  // Ignore sub-pixel rounding when a print lies exactly on a straight seam.
  const w = Math.max(0, widthMm / 2 - 0.01), h = Math.max(0, heightMm / 2 - 0.01);
  const points = outlinePoints(piece);
  function local(point: Point) {
    const x = point.x - cx, y = point.y - cy;
    return { x: x * cos + y * sin, y: y * cos - x * sin };
  }

  // The full box is inside iff its centre is inside and no boundary segment
  // crosses its interior. Work in the rotated artwork's local axes.
  let inside = false;
  let previous = local(points[points.length - 1]);
  for (const vertex of points) {
    const next = local(vertex);
    if (crossesBox(previous, next, w, h)) {
      results.set(layer, true);
      return true;
    }
    if ((previous.y > 0) !== (next.y > 0) &&
        previous.x - previous.y * (next.x - previous.x) / (next.y - previous.y) > 0) inside = !inside;
    previous = next;
  }
  results.set(layer, !inside);
  return !inside;
}
