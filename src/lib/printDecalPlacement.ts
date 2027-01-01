import {
  MM_PER_CM,
  PATTERN_PIECES,
} from "@/components/editor/sewing-pattern/patternData";
import type { HoodiePieceId, PatternPieceId, PrintLayer } from "@/lib/designDocument";
import { PREVIEW_TARGET_HEIGHT } from "@/lib/garmentPreview";
import * as THREE from "three";

const DEG = Math.PI / 180;

/**
 * Pattern body height (front piece) in mm — used so 1mm on the SVG
 * maps to a consistent world size on the normalized garment (height ~2.4).
 */
const REFERENCE_BODY_HEIGHT_MM =
  (PATTERN_PIECES.find((p) => p.id === "front")?.heightCm ?? 73.26) * MM_PER_CM;

/** World units per pattern millimetre (isotropic). */
export const MM_TO_WORLD = PREVIEW_TARGET_HEIGHT / REFERENCE_BODY_HEIGHT_MM;

/**
 * Anchors in normalized garment WORLD space (after center+scale to height ~2.4).
 * Sizes use MM_TO_WORLD so 2D mm and 3D world stay consistent (squares stay squares).
 */
const PIECE_DECAL: Record<
  Exclude<PatternPieceId, HoodiePieceId>,
  {
    base: [number, number, number];
    outward: [number, number, number];
    rot: [number, number, number];
    /** Extra projector depth so DecalGeometry wraps curved areas (sleeves/sides). */
    depthMul: number;
  }
> = {
  front: {
    base: [0, 0.02, 0.42],
    outward: [0, 0, 1],
    rot: [0, 0, 0],
    depthMul: 1.2,
  },
  back: {
    base: [0, 0.02, -0.42],
    outward: [0, 0, -1],
    rot: [0, Math.PI, 0],
    depthMul: 1.2,
  },
  "sleeve-left": {
    base: [-0.78, 0.18, 0.02],
    outward: [-1, 0, 0.15],
    rot: [0, Math.PI / 2, 0],
    depthMul: 2.4,
  },
  "sleeve-right": {
    base: [0.78, 0.18, 0.02],
    outward: [1, 0, 0.15],
    rot: [0, -Math.PI / 2, 0],
    depthMul: 2.4,
  },
  "neck-rib": {
    base: [0, 0.88, 0.05],
    outward: [0, 0.55, 0.85],
    rot: [0, 0, 0],
    depthMul: 1.5,
  },
};

// This approximation is only used by the legacy projector fallback.
function anchorForPiece(pieceId: PatternPieceId) {
  return PIECE_DECAL[pieceId as keyof typeof PIECE_DECAL] ?? PIECE_DECAL.front;
}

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
  const anchor = anchorForPiece(layer.pieceId);
  if (!piece) return null;

  const pw = piece.widthCm * MM_PER_CM;
  const ph = piece.heightCm * MM_PER_CM;

  // Centre of the layer in piece-local mm, relative to piece centre.
  const centerXmm = layer.transform.xMm + layer.transform.widthMm / 2 - pw / 2;
  const centerYmm = layer.transform.yMm + layer.transform.heightMm / 2 - ph / 2;

  // Isotropic mm → world (same scale on X and Y so aspect matches the SVG).
  const w = Math.max(0.02, layer.transform.widthMm * MM_TO_WORLD);
  const h = Math.max(0.02, layer.transform.heightMm * MM_TO_WORLD);
  // Deep projector for wrap-around (especially sleeves / side seams).
  const depth = Math.max(
    0.22,
    Math.min(0.95, Math.max(w, h) * 0.55 * anchor.depthMul),
  );

  const right = new THREE.Vector3(1, 0, 0).applyEuler(
    new THREE.Euler(anchor.rot[0], anchor.rot[1], anchor.rot[2]),
  );
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(...anchor.base)
    .addScaledVector(right, centerXmm * MM_TO_WORLD)
    .addScaledVector(up, -centerYmm * MM_TO_WORLD);

  return {
    worldPosition: [pos.x, pos.y, pos.z],
    rotation: [
      anchor.rot[0],
      anchor.rot[1],
      anchor.rot[2] + layer.transform.rotationDeg * DEG,
    ],
    worldScale: [w, h, depth],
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
 * Tries the piece outward first, then a few fallback directions for sleeves.
 */
export function snapDecalToSurface(
  shirtMesh: THREE.Mesh,
  approxShirtLocal: THREE.Vector3,
  pieceId: PatternPieceId,
): { position: THREE.Vector3; normal: THREE.Vector3 } | null {
  const anchor = anchorForPiece(pieceId);
  const primary = new THREE.Vector3(...anchor.outward).normalize();

  shirtMesh.updateWorldMatrix(true, false);

  const directions = [primary];
  // Sleeve / side fallbacks — cast around the cylinder so prints stick.
  if (pieceId === "sleeve-left" || pieceId === "sleeve-right") {
    const side = pieceId === "sleeve-left" ? -1 : 1;
    directions.push(
      new THREE.Vector3(side, 0, 0.6).normalize(),
      new THREE.Vector3(side, 0, -0.6).normalize(),
      new THREE.Vector3(side, 0.35, 0).normalize(),
      new THREE.Vector3(side, -0.2, 0.2).normalize(),
    );
  } else if (pieceId === "back") {
    directions.push(new THREE.Vector3(0, 0.2, -1).normalize());
  } else if (pieceId === "front") {
    // Near side seams: also try slightly sideways so edge prints wrap.
    directions.push(
      new THREE.Vector3(0.35, 0, 1).normalize(),
      new THREE.Vector3(-0.35, 0, 1).normalize(),
    );
  }

  for (const outward of directions) {
    const hit = castToward(shirtMesh, approxShirtLocal, outward, 0.85);
    if (hit) return hit;
  }

  // Last resort: cast from outside the mesh toward the approx point.
  const worldApprox = approxShirtLocal
    .clone()
    .applyMatrix4(shirtMesh.matrixWorld);
  const fromCam = worldApprox.clone().add(new THREE.Vector3(0, 0, 2));
  _dir.copy(worldApprox).sub(fromCam).normalize();
  _raycaster.set(fromCam, _dir);
  _raycaster.far = 6;
  const hits = _raycaster.intersectObject(shirtMesh, false);
  if (hits.length && hits[0].face) return finalizeHit(shirtMesh, hits[0]);

  return null;
}

function castToward(
  shirtMesh: THREE.Mesh,
  approxShirtLocal: THREE.Vector3,
  outward: THREE.Vector3,
  castDist: number,
) {
  _origin.copy(approxShirtLocal).addScaledVector(outward, castDist);
  _origin.applyMatrix4(shirtMesh.matrixWorld);
  _dir
    .copy(outward)
    .negate()
    .transformDirection(shirtMesh.matrixWorld)
    .normalize();

  _raycaster.set(_origin, _dir);
  _raycaster.far = 5;
  const hits = _raycaster.intersectObject(shirtMesh, false);
  if (hits.length && hits[0].face) return finalizeHit(shirtMesh, hits[0]);

  // Reverse cast
  _origin.copy(approxShirtLocal).addScaledVector(outward, -0.25);
  _origin.applyMatrix4(shirtMesh.matrixWorld);
  _dir.copy(outward).transformDirection(shirtMesh.matrixWorld).normalize();
  _raycaster.set(_origin, _dir);
  const hits2 = _raycaster.intersectObject(shirtMesh, false);
  if (hits2.length && hits2[0].face) return finalizeHit(shirtMesh, hits2[0]);
  return null;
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
  const anchor = anchorForPiece(pieceId);
  return new THREE.Vector3(...anchor.outward).normalize();
}
