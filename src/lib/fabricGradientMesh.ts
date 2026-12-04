import * as THREE from "three";
import { sampleFabricGradientRgb, type FabricGradient } from "@/lib/fabricGradient";

export type FabricHeightBounds = {
  minY: number;
  maxY: number;
};

export function computeFabricHeightBounds(
  root: THREE.Object3D,
  isFabricMesh: (mesh: THREE.Mesh) => boolean,
): FabricHeightBounds | null {
  const box = new THREE.Box3();
  let hasMesh = false;

  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (!isFabricMesh(object)) return;
    object.updateWorldMatrix(true, false);
    const meshBox = new THREE.Box3().setFromObject(object);
    if (meshBox.isEmpty()) return;
    if (!hasMesh) {
      box.copy(meshBox);
      hasMesh = true;
    } else {
      box.union(meshBox);
    }
  });

  if (!hasMesh) return null;
  return { minY: box.min.y, maxY: box.max.y };
}

export function paintMeshWorldYGradient(
  mesh: THREE.Mesh,
  gradient: FabricGradient,
  bounds: FabricHeightBounds,
  brightness: number,
  contrast: number,
) {
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  if (!position) return;

  mesh.updateWorldMatrix(true, false);
  const vertex = new THREE.Vector3();
  const span = Math.max(bounds.maxY - bounds.minY, 1e-6);
  const colors = new Float32Array(position.count * 3);

  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    vertex.applyMatrix4(mesh.matrixWorld);
    const t = (bounds.maxY - vertex.y) / span;
    const { r, g, b } = sampleFabricGradientRgb(
      gradient,
      t,
      brightness,
      contrast,
    );
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.attributes.color.needsUpdate = true;
}

export function clearMeshVertexColors(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  if (geometry.attributes.color) {
    geometry.deleteAttribute("color");
  }
}