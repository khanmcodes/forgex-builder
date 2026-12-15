import * as THREE from "three";
import type { RegionMapData } from "./types";
import { regionAt } from "./regionMap";
import { UV_JUMP_THRESHOLD } from "./constants";

export type UvPickHit = {
  uv: THREE.Vector2;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  faceIndex: number;
};

export function pickUV(
  mesh: THREE.Mesh,
  raycaster: THREE.Raycaster,
  rejectBackFaces = true,
): UvPickHit | null {
  const hits = raycaster.intersectObject(mesh, false);
  if (hits.length === 0) return null;
  const hit = hits[0];
  if (!hit.uv || !hit.face) return null;
  if (rejectBackFaces && hit.face.normal) {
    const n = hit.face.normal.clone();
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    n.applyNormalMatrix(normalMatrix).normalize();
    if (n.dot(raycaster.ray.direction) >= 0) return null;
  }
  mesh.worldToLocal(hit.point);
  const normal = hit.face.normal.clone();
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  normal.applyNormalMatrix(normalMatrix).normalize();
  return {
    uv: hit.uv.clone(),
    point: hit.point.clone(),
    normal,
    faceIndex: hit.faceIndex ?? 0,
  };
}

export function clampCentre(u: number, v: number, halfW: number, halfH: number) {
  return {
    u: Math.max(halfW, Math.min(1 - halfW, u)),
    v: Math.max(halfH, Math.min(1 - halfH, v)),
  };
}

export type UvSpatialIndex = {
  gridSize: number;
  cells: (number[] | undefined)[][];
};

export function getUvIndex(mesh: THREE.Mesh, gridSize = 64): UvSpatialIndex | null {
  const geo = mesh.geometry;
  const uv = geo.attributes.uv;
  const index = geo.index;
  if (!uv) return null;
  const cells: (number[] | undefined)[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }),
  );
  const triCount = index ? index.count / 3 : uv.count / 3;
  for (let t = 0; t < triCount; t++) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const cu =
      (uv.getX(ia) + uv.getX(ib) + uv.getX(ic)) / 3;
    const cv =
      (uv.getY(ia) + uv.getY(ib) + uv.getY(ic)) / 3;
    const gx = Math.min(gridSize - 1, Math.max(0, Math.floor(cu * gridSize)));
    const gy = Math.min(gridSize - 1, Math.max(0, Math.floor(cv * gridSize)));
    if (!cells[gy][gx]) cells[gy][gx] = [];
    cells[gy][gx]!.push(t);
  }
  return { gridSize, cells };
}

export type SurfaceAnchor = {
  position: THREE.Vector3;
  normal: THREE.Vector3;
};

export function uvToSurface(
  mesh: THREE.Mesh,
  u: number,
  v: number,
  uvIndex: UvSpatialIndex | null,
): SurfaceAnchor | null {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const index = geo.index;
  if (!pos || !uvAttr) return null;

  const candidates: number[] = [];
  if (uvIndex) {
    const gx = Math.min(
      uvIndex.gridSize - 1,
      Math.max(0, Math.floor(u * uvIndex.gridSize)),
    );
    const gy = Math.min(
      uvIndex.gridSize - 1,
      Math.max(0, Math.floor(v * uvIndex.gridSize)),
    );
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const row = uvIndex.cells[gy + oy];
        const cell = row?.[gx + ox];
        if (cell) candidates.push(...cell);
      }
    }
  }

  const triCount = index ? index.count / 3 : pos.count / 3;
  const search = candidates.length > 0 ? candidates : Array.from({ length: triCount }, (_, i) => i);

  let best: { d: number; p: THREE.Vector3; n: THREE.Vector3 } | null = null;
  const p2 = new THREE.Vector2(u, v);

  for (const t of search) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const uvA = new THREE.Vector2(uvAttr.getX(ia), uvAttr.getY(ia));
    const uvB = new THREE.Vector2(uvAttr.getX(ib), uvAttr.getY(ib));
    const uvC = new THREE.Vector2(uvAttr.getX(ic), uvAttr.getY(ic));
    const bary = pointInTriangle2d(p2, uvA, uvB, uvC);
    if (!bary) continue;
    const vA = new THREE.Vector3(pos.getX(ia), pos.getY(ia), pos.getZ(ia));
    const vB = new THREE.Vector3(pos.getX(ib), pos.getY(ib), pos.getZ(ib));
    const vC = new THREE.Vector3(pos.getX(ic), pos.getY(ic), pos.getZ(ic));
    const p = new THREE.Vector3()
      .addScaledVector(vA, bary.w)
      .addScaledVector(vB, bary.u)
      .addScaledVector(vC, bary.v);
    const edge1 = new THREE.Vector3().subVectors(vB, vA);
    const edge2 = new THREE.Vector3().subVectors(vC, vA);
    const n = new THREE.Vector3().crossVectors(edge1, edge2).normalize();
    const cu = (uvA.x + uvB.x + uvC.x) / 3;
    const cv = (uvA.y + uvB.y + uvC.y) / 3;
    const d = (cu - u) ** 2 + (cv - v) ** 2;
    if (!best || d < best.d) best = { d, p, n };
  }
  if (!best) return null;
  return { position: best.p, normal: best.n };
}

function pointInTriangle2d(
  p: THREE.Vector2,
  a: THREE.Vector2,
  b: THREE.Vector2,
  c: THREE.Vector2,
) {
  const v0x = c.x - a.x;
  const v0y = c.y - a.y;
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = p.x - a.x;
  const v2y = p.y - a.y;
  const den = v0x * v1y - v1x * v0y;
  if (Math.abs(den) < 1e-12) return null;
  const u = (v2x * v1y - v1x * v2y) / den;
  const v = (v0x * v2y - v2x * v0y) / den;
  if (u < -0.02 || v < -0.02 || u + v > 1.02) return null;
  return { u: v, v: u, w: 1 - u - v };
}

export function snapPosition(
  u: number,
  v: number,
  grid = 0.02,
): { u: number; v: number } {
  return {
    u: Math.round(u / grid) * grid,
    v: Math.round(v / grid) * grid,
  };
}

export type UvJumpGuard = {
  lastU: number;
  lastV: number;
  stableFrames: number;
};

export function acceptUvJump(
  guard: UvJumpGuard,
  u: number,
  v: number,
  screenDist: number,
  screenThreshold = 24,
): boolean {
  const jump = Math.hypot(u - guard.lastU, v - guard.lastV);
  if (jump < UV_JUMP_THRESHOLD) {
    guard.lastU = u;
    guard.lastV = v;
    guard.stableFrames++;
    return true;
  }
  if (screenDist <= screenThreshold && guard.stableFrames >= 2) {
    guard.lastU = u;
    guard.lastV = v;
    guard.stableFrames++;
    return true;
  }
  guard.stableFrames = 0;
  return false;
}

export function regionAllowed(
  map: RegionMapData | null,
  label: string | null,
  allowed?: (region: string) => boolean,
): boolean {
  if (!label) return false;
  if (!allowed) return true;
  return allowed(label);
}

export function ndcFromPointer(
  event: { clientX: number; clientY: number },
  rect: DOMRect,
) {
  const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  return new THREE.Vector2(x, y);
}