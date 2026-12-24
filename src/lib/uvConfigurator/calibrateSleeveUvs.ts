import * as THREE from "three";
import {
  PATTERN_SLEEVE_LEFT_NORM,
  PATTERN_SLEEVE_RIGHT_NORM,
} from "@/components/editor/sewing-pattern/patternReferencePaths";
import { pieceUvWindowFromSvgLayout } from "./uvPanelBounds";
import { sleeveUvFlipU, sleeveUvFlipV } from "./pieceSleeveUvAxes";

type Point = [number, number];

/** Intersect a polygon with a vertical line, including its boundary vertices. */
function spanAt(points: Point[], x: number): [number, number] {
  const hits: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (Math.abs(a[0] - x) < 1e-8) hits.push(a[1]);
    if (x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && Math.abs(b[0] - a[0]) > 1e-10) {
      hits.push(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
    }
  }
  return [Math.min(...hits), Math.max(...hits)];
}

/**
 * Match the combined R-neck GLB's curved sleeve UV islands to the actual
 * sewing outlines. Work on a private geometry clone; never mutate useGLTF's
 * cached asset. V still runs around the arm, U still runs shoulder to cuff.
 */
export function calibrateSleeveUvs(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.clone();
  const uv = geometry.getAttribute("uv");
  if (!uv) return geometry;
  const index = geometry.getIndex();
  const count = index?.count ?? uv.count;
  const vertex = (i: number) => index ? index.getX(i) : i;
  for (const pieceId of ["sleeve-left", "sleeve-right"] as const) {
    const window = pieceUvWindowFromSvgLayout(pieceId)!;
    const { u0, u1, v0, v1 } = window;
    const inside = (i: number) => uv.getX(i) >= u0 - 1e-6 && uv.getX(i) <= u1 + 1e-6 && uv.getY(i) >= v0 - 1e-6 && uv.getY(i) <= v1 + 1e-6;
    const triangles: Point[][] = [];
    const vertices = new Set<number>();
    for (let i = 0; i < count; i += 3) {
      const ids = [vertex(i), vertex(i + 1), vertex(i + 2)];
      if (!ids.every(inside)) continue;
      ids.forEach(id => vertices.add(id));
      // Swap coordinates so spanAt samples atlas U at a given atlas V.
      triangles.push(ids.map(id => [uv.getY(id), uv.getX(id)]));
    }
    const outlineText = pieceId === "sleeve-left" ? PATTERN_SLEEVE_LEFT_NORM : PATTERN_SLEEVE_RIGHT_NORM;
    const outline: Point[] = [...outlineText.matchAll(/[ML]([\d.]+)\s+([\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
    const spans = new Map<number, [number, number]>();
    for (const id of vertices) {
      const v = uv.getY(id);
      let span = spans.get(v);
      if (!span) {
        let min = Infinity, max = -Infinity;
        for (const triangle of triangles) {
          const [lo, hi] = spanAt(triangle, v);
          min = Math.min(min, lo); max = Math.max(max, hi);
        }
        span = [min, max]; spans.set(v, span);
      }
      const t = THREE.MathUtils.clamp((uv.getX(id) - span[0]) / Math.max(1e-9, span[1] - span[0]), 0, 1);
      const x = THREE.MathUtils.clamp((v - v0) / (v1 - v0), 0, 1);
      const [top, bottom] = spanAt(outline, sleeveUvFlipV(pieceId) ? 1 - x : x);
      const y = top + (bottom - top) * (sleeveUvFlipU(pieceId) ? 1 - t : t);
      const u = sleeveUvFlipU(pieceId) ? 1 - y : y;
      uv.setXY(id, u0 + u * (u1 - u0), v);
    }
  }
  uv.needsUpdate = true;
  return geometry;
}
