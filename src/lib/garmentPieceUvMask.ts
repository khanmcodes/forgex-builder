import * as THREE from "three";
import type { PatternPieceId } from "@/lib/designDocument";

const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _vc = new THREE.Vector3();
const _ua = new THREE.Vector2();
const _ub = new THREE.Vector2();
const _uc = new THREE.Vector2();

/** Normalized garment world space (after preview center + scale). */
export function classifyGarmentSurfacePosition(
  x: number,
  y: number,
  z: number,
): PatternPieceId | null {
  if (x < -0.45 && y > -0.5 && y < 0.9) return "sleeve-left";
  if (x > 0.45 && y > -0.5 && y < 0.9) return "sleeve-right";
  if (z > 0.15 && Math.abs(x) < 0.45) return "front";
  if (z < -0.15 && Math.abs(x) < 0.45) return "back";
  return null;
}

function triangleBelongsToPiece(
  mesh: THREE.Mesh,
  ia: number,
  ib: number,
  ic: number,
  pieceId: PatternPieceId,
): boolean {
  const pos = mesh.geometry.attributes.position;
  mesh.updateWorldMatrix(true, false);
  const m = mesh.matrixWorld;

  _va.fromBufferAttribute(pos, ia).applyMatrix4(m);
  _vb.fromBufferAttribute(pos, ib).applyMatrix4(m);
  _vc.fromBufferAttribute(pos, ic).applyMatrix4(m);

  const a = classifyGarmentSurfacePosition(_va.x, _va.y, _va.z);
  const b = classifyGarmentSurfacePosition(_vb.x, _vb.y, _vb.z);
  const c = classifyGarmentSurfacePosition(_vc.x, _vc.y, _vc.z);
  return a === pieceId || b === pieceId || c === pieceId;
}

/**
 * White = triangles that belong to `pieceId` in UV space (for masked fabric bake).
 */
export function buildPieceUvMaskCanvas(
  mesh: THREE.Mesh,
  pieceId: PatternPieceId,
  textureSize: number,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const uvAttr = mesh.geometry.attributes.uv;
  const posAttr = mesh.geometry.attributes.position;
  if (!uvAttr || !posAttr) return null;

  const canvas = document.createElement("canvas");
  canvas.width = textureSize;
  canvas.height = textureSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, textureSize, textureSize);
  ctx.fillStyle = "#fff";

  const index = mesh.geometry.index;
  const triCount = index ? index.count / 3 : posAttr.count / 3;

  for (let t = 0; t < triCount; t++) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    if (!triangleBelongsToPiece(mesh, ia, ib, ic, pieceId)) continue;

    _ua.set(uvAttr.getX(ia), uvAttr.getY(ia));
    _ub.set(uvAttr.getX(ib), uvAttr.getY(ib));
    _uc.set(uvAttr.getX(ic), uvAttr.getY(ic));

    ctx.beginPath();
    ctx.moveTo(_ua.x * textureSize, _ua.y * textureSize);
    ctx.lineTo(_ub.x * textureSize, _ub.y * textureSize);
    ctx.lineTo(_uc.x * textureSize, _uc.y * textureSize);
    ctx.closePath();
    ctx.fill();
  }

  return canvas;
}