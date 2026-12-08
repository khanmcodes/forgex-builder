import {
  MM_PER_CM,
  PATTERN_PIECES,
} from "@/components/editor/sewing-pattern/patternData";
import type { PatternPieceId, PrintLayer } from "@/lib/designDocument";
import * as THREE from "three";

const DEG = Math.PI / 180;

/**
 * Anchors in normalized garment WORLD space (after center+scale to height ~2.4).
 * Convert to shirt geometry local via worldToLocal before DecalGeometry.
 */
const PIECE_DECAL: Record<
  PatternPieceId,
  {
    base: [number, number, number];
    outward: [number, number, number];
    rot: [number, number, number];
    widthWorld: number;
    heightWorld: number;
  }
> = {
  front: {
    base: [0, 0.08, 0.5],
    outward: [0, 0, 1],
    rot: [0, 0, 0],
    widthWorld: 1.35,
    heightWorld: 1.55,
  },
  back: {
    base: [0, 0.08, -0.5],
    outward: [0, 0, -1],
    rot: [0, Math.PI, 0],
    widthWorld: 1.35,
    heightWorld: 1.55,
  },
  "sleeve-left": {
    base: [-0.85, 0.15, 0.08],
    outward: [-1, 0, 0],
    rot: [0, Math.PI / 2, 0],
    widthWorld: 0.7,
    heightWorld: 0.7,
  },
  "sleeve-right": {
    base: [0.85, 0.15, 0.08],
    outward: [1, 0, 0],
    rot: [0, -Math.PI / 2, 0],
    widthWorld: 0.7,
    heightWorld: 0.7,
  },
  "neck-front": {
    base: [0, 0.85, 0.35],
    outward: [0, 0.35, 1],
    rot: [0, 0, 0],
    widthWorld: 0.5,
    heightWorld: 0.14,
  },
  "neck-back": {
    base: [0, 0.85, -0.35],
    outward: [0, 0.35, -1],
    rot: [0, Math.PI, 0],
    widthWorld: 0.5,
    heightWorld: 0.14,
  },
};

export type DecalPlacement = {
  /** Normalized world-space position (garment height ~2.4). */
  worldPosition: [number, number, number];
  rotation: [number, number, number];
  /** Width, height, depth in normalized world units. */
  worldScale: [number, number, number];
  opacity: number;
  twist: number;
  pieceId: PatternPieceId;
};

export function decalPlacementForLayer(layer: PrintLayer): DecalPlacement | null {
  const piece = PATTERN_PIECES.find((p) => p.id === layer.pieceId);
  const anchor = PIECE_DECAL[layer.pieceId] ?? PIECE_DECAL.front;
  if (!piece) return null;

  const pw = piece.widthCm * MM_PER_CM;
  const ph = piece.heightCm * MM_PER_CM;
  const cx = (layer.transform.xMm + layer.transform.widthMm / 2) / pw - 0.5;
  const cy = 0.5 - (layer.transform.yMm + layer.transform.heightMm / 2) / ph;
  const w = (layer.transform.widthMm / pw) * anchor.widthWorld;
  const h = (layer.transform.heightMm / ph) * anchor.heightWorld;
  const depth = Math.max(0.12, Math.min(0.35, Math.max(w, h) * 0.4));

  const right = new THREE.Vector3(1, 0, 0).applyEuler(
    new THREE.Euler(anchor.rot[0], anchor.rot[1], anchor.rot[2]),
  );
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(...anchor.base)
    .addScaledVector(right, cx * anchor.widthWorld * 0.85)
    .addScaledVector(up, cy * anchor.heightWorld * 0.92);

  return {
    worldPosition: [pos.x, pos.y, pos.z],
    rotation: [
      anchor.rot[0],
      anchor.rot[1],
      anchor.rot[2] + layer.transform.rotationDeg * DEG,
    ],
    worldScale: [Math.max(0.08, w), Math.max(0.08, h), depth],
    opacity: layer.transform.opacity,
    twist: layer.transform.rotationDeg * DEG,
    pieceId: layer.pieceId,
  };
}

/** World point → shirt geometry local (DecalGeometry space). */
export function worldToShirtLocal(
  shirtMesh: THREE.Mesh,
  worldPos: THREE.Vector3,
): THREE.Vector3 {
  shirtMesh.updateWorldMatrix(true, false);
  return shirtMesh.worldToLocal(worldPos.clone());
}

/** World-space size → shirt geometry local size. */
export function worldSizeToShirtLocal(
  shirtMesh: THREE.Mesh,
  worldSize: number,
): number {
  const ws = new THREE.Vector3();
  shirtMesh.getWorldScale(ws);
  const s = Math.max(1e-6, ws.x);
  return worldSize / s;
}

const _raycaster = new THREE.Raycaster();
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _localHit = new THREE.Vector3();
const _worldNormal = new THREE.Vector3();
const _normalMatrix = new THREE.Matrix3();

/**
 * Snap a shirt-local approximate position onto the mesh surface.
 */
export function snapDecalToSurface(
  shirtMesh: THREE.Mesh,
  approxShirtLocal: THREE.Vector3,
  pieceId: PatternPieceId,
): { position: THREE.Vector3; normal: THREE.Vector3 } | null {
  const anchor = PIECE_DECAL[pieceId] ?? PIECE_DECAL.front;
  const outward = new THREE.Vector3(...anchor.outward).normalize();

  shirtMesh.updateWorldMatrix(true, false);

  const castDist = 0.6;
  _origin.copy(approxShirtLocal).addScaledVector(outward, castDist);
  _origin.applyMatrix4(shirtMesh.matrixWorld);
  _dir
    .copy(outward)
    .negate()
    .transformDirection(shirtMesh.matrixWorld)
    .normalize();

  _raycaster.set(_origin, _dir);
  _raycaster.far = 4;
  const hits = _raycaster.intersectObject(shirtMesh, false);
  if (!hits.length || !hits[0].face) {
    _origin.copy(approxShirtLocal).addScaledVector(outward, -0.2);
    _origin.applyMatrix4(shirtMesh.matrixWorld);
    _dir.copy(outward).transformDirection(shirtMesh.matrixWorld).normalize();
    _raycaster.set(_origin, _dir);
    const hits2 = _raycaster.intersectObject(shirtMesh, false);
    if (!hits2.length || !hits2[0].face) return null;
    return finalizeHit(shirtMesh, hits2[0]);
  }
  return finalizeHit(shirtMesh, hits[0]);
}

function finalizeHit(shirtMesh: THREE.Mesh, hit: THREE.Intersection) {
  _localHit.copy(hit.point);
  shirtMesh.worldToLocal(_localHit);
  _normalMatrix.getNormalMatrix(shirtMesh.matrixWorld);
  _worldNormal
    .copy(hit.face!.normal)
    .applyNormalMatrix(_normalMatrix)
    .normalize();
  const inv = new THREE.Matrix4().copy(shirtMesh.matrixWorld).invert();
  const localNormal = _worldNormal.clone().transformDirection(inv).normalize();
  return {
    position: _localHit.clone(),
    normal: localNormal,
  };
}

export function pieceOutward(pieceId: PatternPieceId): THREE.Vector3 {
  const anchor = PIECE_DECAL[pieceId] ?? PIECE_DECAL.front;
  return new THREE.Vector3(...anchor.outward).normalize();
}
