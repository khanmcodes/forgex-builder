import * as THREE from "three";
import type { PatternPieceId, PrintLayer } from "@/lib/designDocument";
import { classifyGarmentSurfacePosition } from "@/lib/garmentPieceUvMask";
import {
  decalPlacementForLayer,
  pieceOutward,
  worldSizeToShirtLocal,
} from "@/lib/printDecalPlacement";
import { uvRectForLayer } from "@/lib/printUvCalibration";

const UV_SAMPLE_STRICT_PIECES = new Set<PatternPieceId>([
  "front",
  "back",
  "sleeve-left",
  "sleeve-right",
]);

/** Body panels share overlapping UV — only neck (etc.) uses UV-mapped decal transforms. */
export function usesUvMappedDecalPlacement(pieceId: PatternPieceId): boolean {
  return (
    pieceId !== "front" &&
    pieceId !== "back" &&
    pieceId !== "sleeve-left" &&
    pieceId !== "sleeve-right"
  );
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _centroidWorld = new THREE.Vector3();
const _uvA = new THREE.Vector2();
const _uvB = new THREE.Vector2();
const _uvC = new THREE.Vector2();
const _uvP = new THREE.Vector2();

export type UvSurfaceHit = {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  /** Approximate ∂position/∂u in mesh local space. */
  tangentU: THREE.Vector3;
  /** Approximate ∂position/∂v in mesh local space. */
  tangentV: THREE.Vector3;
};

/**
 * Find mesh-local position and tangents at UV (0–1). Brute-force triangle search.
 */
export function sampleMeshSurfaceAtUv(
  mesh: THREE.Mesh,
  u: number,
  v: number,
  pieceId?: PatternPieceId,
): UvSurfaceHit | null {
  const outward = pieceId ? pieceOutward(pieceId) : null;
  const geometry = mesh.geometry;
  const posAttr = geometry.attributes.position;
  const uvAttr = geometry.attributes.uv;
  if (!posAttr || !uvAttr) return null;

  const index = geometry.index;
  const triCount = index ? index.count / 3 : posAttr.count / 3;
  const strictPiece =
    pieceId && UV_SAMPLE_STRICT_PIECES.has(pieceId) ? pieceId : null;
  mesh.updateWorldMatrix(true, false);
  const worldMatrix = mesh.matrixWorld;

  const pointInTriangle = (
    uvP: THREE.Vector2,
    a: THREE.Vector2,
    b: THREE.Vector2,
    c: THREE.Vector2,
  ) => {
    const v0x = c.x - a.x;
    const v0y = c.y - a.y;
    const v1x = b.x - a.x;
    const v1y = b.y - a.y;
    const v2x = uvP.x - a.x;
    const v2y = uvP.y - a.y;
    const dot00 = v0x * v0x + v0y * v0y;
    const dot01 = v0x * v1x + v0y * v1y;
    const dot02 = v0x * v2x + v0y * v2y;
    const dot11 = v1x * v1x + v1y * v1y;
    const dot12 = v1x * v2x + v1y * v2y;
    const invDen = dot00 * dot11 - dot01 * dot01;
    if (Math.abs(invDen) < 1e-12) return null;
    const inv = 1 / invDen;
    const uB = (dot11 * dot02 - dot01 * dot12) * inv;
    const vB = (dot00 * dot12 - dot01 * dot02) * inv;
    if (uB < -0.02 || vB < -0.02 || uB + vB > 1.02) return null;
    return { uB, vB, wA: 1 - uB - vB };
  };

  const pickBest = (requirePieceMatch: boolean): UvSurfaceHit | null => {
    let best: {
      distSq: number;
      hit: UvSurfaceHit;
    } | null = null;

    _uvP.set(u, v);

    for (let t = 0; t < triCount; t++) {
      const ia = index ? index.getX(t * 3) : t * 3;
      const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      _uvA.set(uvAttr.getX(ia), uvAttr.getY(ia));
      _uvB.set(uvAttr.getX(ib), uvAttr.getY(ib));
      _uvC.set(uvAttr.getX(ic), uvAttr.getY(ic));

      const bary = pointInTriangle(_uvP, _uvA, _uvB, _uvC);
      if (!bary) continue;

      _vA.fromBufferAttribute(posAttr, ia);
      _vB.fromBufferAttribute(posAttr, ib);
      _vC.fromBufferAttribute(posAttr, ic);

      const position = new THREE.Vector3()
        .copy(_vA)
        .multiplyScalar(bary.wA)
        .addScaledVector(_vB, bary.vB)
        .addScaledVector(_vC, bary.uB);

      if (strictPiece && requirePieceMatch) {
        _centroidWorld.copy(position).applyMatrix4(worldMatrix);
        if (
          classifyGarmentSurfacePosition(
            _centroidWorld.x,
            _centroidWorld.y,
            _centroidWorld.z,
          ) !== strictPiece
        ) {
          continue;
        }
      }

      const edge1 = new THREE.Vector3().subVectors(_vB, _vA);
      const edge2 = new THREE.Vector3().subVectors(_vC, _vA);
      const normal = new THREE.Vector3().crossVectors(edge1, edge2).normalize();
      if (outward && normal.dot(outward) < 0.12) continue;

      const uvEdgeU = new THREE.Vector2().subVectors(_uvB, _uvA);
      const uvEdgeV = new THREE.Vector2().subVectors(_uvC, _uvA);
      const det = uvEdgeU.x * uvEdgeV.y - uvEdgeU.y * uvEdgeV.x;
      if (Math.abs(det) < 1e-10) continue;

      const invDet = 1 / det;
      const tangentU = new THREE.Vector3()
        .addScaledVector(edge1, uvEdgeV.y * invDet)
        .addScaledVector(edge2, -uvEdgeU.y * invDet);
      const tangentV = new THREE.Vector3()
        .addScaledVector(edge2, uvEdgeU.x * invDet)
        .addScaledVector(edge1, -uvEdgeV.x * invDet);

      const cu = (_uvA.x + _uvB.x + _uvC.x) / 3;
      const cv = (_uvA.y + _uvB.y + _uvC.y) / 3;
      const distSq = (cu - u) ** 2 + (cv - v) ** 2;
      if (!best || distSq < best.distSq) {
        best = {
          distSq,
          hit: { position, normal, tangentU, tangentV },
        };
      }
    }

    return best?.hit ?? null;
  };

  if (strictPiece) {
    const strictHit = pickBest(true);
    if (strictHit) return strictHit;
  }
  return pickBest(false);
}

export function resolveDecalTransformFromUv(
  mesh: THREE.Mesh,
  layer: PrintLayer,
  modelId: string,
  patternSide: "outside" | "inside",
): {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
} | null {
  const rect = uvRectForLayer(
    layer.pieceId,
    layer.transform,
    modelId,
    { side: patternSide },
  );
  if (!rect) return null;

  const uC = (rect.u0 + rect.u1) / 2;
  const vC = (rect.v0 + rect.v1) / 2;
  const center = sampleMeshSurfaceAtUv(mesh, uC, vC, layer.pieceId);
  if (!center) return null;

  const anchor = decalPlacementForLayer(layer);
  if (!anchor) return null;
  const width = Math.max(
    0.02,
    worldSizeToShirtLocal(mesh, anchor.worldScale[0]),
  );
  const height = Math.max(
    0.02,
    worldSizeToShirtLocal(mesh, anchor.worldScale[1]),
  );
  const depth = Math.max(
    0.12,
    worldSizeToShirtLocal(mesh, anchor.worldScale[2]),
  );

  const stackLift = 0.005 + layer.zIndex * 0.0004;
  const liftDir =
    UV_SAMPLE_STRICT_PIECES.has(layer.pieceId)
      ? pieceOutward(layer.pieceId).normalize()
      : center.normal.clone().normalize();
  const pos = center.position.clone().addScaledVector(liftDir, stackLift);

  const align = new THREE.Object3D();
  align.position.copy(pos);
  const inward = pieceOutward(layer.pieceId).negate();
  align.lookAt(pos.clone().add(inward));
  align.rotateZ(Math.PI + (layer.transform.rotationDeg * Math.PI) / 180);

  return {
    position: [pos.x, pos.y, pos.z],
    rotation: [align.rotation.x, align.rotation.y, align.rotation.z],
    scale: [width, height, depth],
  };
}