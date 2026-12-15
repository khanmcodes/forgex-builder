import * as THREE from "three";
import { adjustFabricColor, hexForThreeColor } from "@/lib/fabricColor";
import type { PieceColors } from "@/lib/pieceColors";
import type { PatternPieceId } from "@/lib/designDocument";
import { resolveMeshPieceId } from "@/lib/garmentMeshRegistry";

export function fabricTintColor(
  hex: string,
  brightness: number,
  contrast: number,
): THREE.Color {
  return new THREE.Color(
    hexForThreeColor(adjustFabricColor(hex, brightness, contrast)),
  );
}

/** Solid fabric tint for a mesh from configurator state (mesh identity only). */
export function resolveMeshFabricTint(
  mesh: THREE.Mesh,
  pieceColors: PieceColors,
  uniformHex: string,
  brightness: number,
  contrast: number,
  dedicatedPieceMeshes: boolean,
): THREE.Color {
  const pieceId = resolveMeshPieceId(mesh);
  if (dedicatedPieceMeshes && pieceId) {
    return fabricTintColor(pieceColors[pieceId], brightness, contrast);
  }
  if (dedicatedPieceMeshes && mesh.name.toLowerCase() === "interior") {
    return fabricTintColor(pieceColors.back, brightness, contrast);
  }
  return fabricTintColor(uniformHex, brightness, contrast);
}

export function pieceColorForMesh(
  mesh: THREE.Mesh,
  pieceColors: PieceColors,
): PatternPieceId | null {
  return resolveMeshPieceId(mesh);
}