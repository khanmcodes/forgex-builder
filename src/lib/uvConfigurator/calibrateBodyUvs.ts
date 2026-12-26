import { MathUtils, type BufferGeometry } from "three";
import { PATTERN_FRONT_NORM, PATTERN_BACK_NORM } from "@/components/editor/sewing-pattern/patternReferencePaths";
import { resolvePieceUvMapping } from "@/lib/printUvCalibration";

// Seam landmarks measured in the R-neck GLB's original normalized islands.
// The last rows of each island fold back under the visible hem.

const panels = {
  front: { path: PATTERN_FRONT_NORM, neck: .7244, shoulder: .0444, underarm: .3551, hem: .97935 },
  back: { path: PATTERN_BACK_NORM, neck: .7295, shoulder: .0696, underarm: .3806, hem: .98018 },
};

type Point = [number, number];
const samples = 1024;

function interpolate(points: Point[], x: number) {
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return MathUtils.lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return points[points.length - 1][1];
}

// Sample the original mesh silhouette, including between adjacent vertices.
// Folding both sides around the centre lets the two armholes share one curve.
function traceEdge(table: Float64Array, x: number, y: number, endX: number, endY: number) {
  if (endX < x) return traceEdge(table, endX, endY, x, y);
  const last = table.length - 1;
  const start = Math.round(x * last), end = Math.round(endX * last);
  for (let i = start; i <= end; i++) {
    const t = (i - start) / Math.max(1, end - start);
    table[i] = Math.min(table[i], MathUtils.lerp(y, endY, t));
  }
}

/** Align the model's fabric edges to the same print frame as the cut SVG. */
export function calibrateBodyUvs(geometry: BufferGeometry, modelId: string) {
  const uv = geometry.getAttribute("uv");
  if (!uv) return;
  const index = geometry.getIndex();
  for (const id of ["front", "back"] as const) {
    const mapping = resolvePieceUvMapping(modelId, id);
    if (!mapping) continue;
    const { window: win, content } = mapping;
    const source = panels[id];
    const top = new Float64Array(samples + 1).fill(1);
    const side = new Float64Array(samples + 1).fill(.5);
    const vertices = new Map<number, Point>();
    for (let i = 0; i < uv.count; i++) {
      const x = (uv.getX(i) - win.u0) / (win.u1 - win.u0);
      const y = (uv.getY(i) - win.v0) / (win.v1 - win.v0);
      if (x < -.0001 || x > 1.0001 || y < -.0001 || y > 1.0001) continue;
      vertices.set(i, [MathUtils.clamp(x, 0, 1), MathUtils.clamp(y, 0, 1)]);
    }
    for (let i = 0; i < (index?.count ?? uv.count); i += 3) {
      const a = vertices.get(index ? index.getX(i) : i);
      if (!a) continue;
      const b = vertices.get(index ? index.getX(i + 1) : i + 1);
      const c = vertices.get(index ? index.getX(i + 2) : i + 2);
      if (!b || !c) continue;
      const triangle = [a, b, c];
      for (let k = 0; k < 3; k++) {
        const [x, y] = triangle[k];
        const [x2, y2] = triangle[(k + 1) % 3];
        if (Math.min(y, y2) > source.underarm) continue;
        traceEdge(top, x, y, x2, y2);
        traceEdge(side, y, Math.min(x, 1 - x), y2, Math.min(x2, 1 - x2));
      }
    }

    // The sewing path runs from the right hem up the armhole to the
    // shoulder and then across the neck. Split it at the shoulder apex.
    const outline: Point[] = [...source.path.matchAll(/[ML]([\d.]+)\s+([\d.]+)/g)]
      .map(m => [Number(m[1]), Number(m[2])]);
    const apex = outline.findIndex(p => p[1] === 0);
    const [neckX] = outline[apex];
    const arm: Point[] = outline.slice(1, apex).reverse().map(([x, y]) => [y, x]);
    const neckline = outline.slice(apex).reverse().filter(([x]) => x >= .5);
    const armY = arm.find(([, x]) => x === 1)?.[0];
    if (armY == null) continue;
    const shoulderX = 1 - side[Math.round(source.shoulder * samples)];
    // Keep the mesh a couple of atlas pixels inside the cut. Texture
    // filtering and straight triangle chords otherwise expose the base colour.
    const insetX = 1.5 / mapping.pieceW;
    const insetY = 1.5 / mapping.pieceH;
    const rows: Point[] = [[0, 0], [source.shoulder, arm[0][0]], [source.underarm, armY], [source.hem, 1]];
    const topAt = (x: number) => x <= neckX
      ? interpolate(neckline, x)
      : arm[0][0] * (x - neckX) / (arm[0][1] - neckX);
    for (const [i, [u, v]] of vertices) {
      // Work on the right half and reflect back after fitting the seams.
      // Below the armholes only the visible hem length needs correction.
      const x = .5 + Math.abs(u - .5);
      let y = interpolate(rows, v);
      let mappedX = x;
      if (v < source.underarm) {
        const outer = 1 - side[Math.round(Math.max(v, source.shoulder) * samples)];
        const target = interpolate(arm, y);
        const neck = MathUtils.lerp(neckX, source.neck, v / source.underarm);
        const neckWeight = ((x - .5) / (source.neck - .5)) ** 3;
        if (x <= source.neck) {
          // The pattern neck has a steeper tangent at the shoulder. Ease
          // the horizontal correction there to keep the seam continuous.
          mappedX = x + (neck - source.neck) * neckWeight;
        } else {
          const t = MathUtils.clamp((x - source.neck) / (outer - source.neck), 0, 1);
          mappedX = MathUtils.lerp(neck, target, t);
        }
        // Follow the neckline at the top, blending into the common torso
        // rows by the underarm so chest artwork stays centred.
        const topY = top[Math.round(u * samples)];
        const seam = x <= source.neck ? topY : Math.min(source.shoulder, topY);
        const patternTop = x <= source.neck
          ? topAt(x + (neckX - source.neck) * neckWeight)
          : arm[0][0] * (x - source.neck) / (shoulderX - source.neck);
        const depth = MathUtils.clamp((v - seam) / (source.underarm - seam), 0, 1);
        const weight = 1 - MathUtils.smoothstep(x, source.neck, shoulderX);
        y = MathUtils.lerp(y, MathUtils.lerp(patternTop, armY, depth), weight);
      }
      // Move the side seam inwards and the neckline down, tapering both
      // corrections to zero away from the stitching.
      const rightEdge = y >= armY ? 1 : interpolate(arm, y);
      mappedX -= insetX * MathUtils.smoothstep(mappedX, rightEdge - .08, rightEdge);
      const cut = topAt(mappedX);
      y += insetY * (1 - MathUtils.smoothstep(y, cut, cut + .06));
      y -= insetY * MathUtils.smoothstep(y, .94, 1);
      const px = u < .5 ? 1 - mappedX : mappedX;
      uv.setXY(i, MathUtils.lerp(content.u0, content.u1, px), MathUtils.lerp(content.v0, content.v1, y));
    }
  }
  uv.needsUpdate = true;
}
