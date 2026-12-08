"use client";

import { Decal } from "@react-three/drei";
import { createPortal, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { visibleLayersFor3d, type PrintLayer } from "@/lib/designDocument";
import { createLayerDecalTexture } from "@/lib/layerDecalTexture";
import {
  decalPlacementForLayer,
  snapDecalToSurface,
  worldSizeToShirtLocal,
  worldToShirtLocal,
} from "@/lib/printDecalPlacement";

type GarmentShirtDecalsProps = {
  shirtMesh: THREE.Mesh;
  layers: PrintLayer[];
  patternSide?: "outside" | "inside";
  onDraggingChange?: (dragging: boolean) => void;
};

/**
 * Surface-conformed print decals (Approach B / DecalGeometry).
 * Portaled onto the real shirt mesh so projection + transforms stay in sync.
 * Decal meshes stay within the shirt bounds, so Bounds framing remains stable.
 */
export function GarmentShirtDecals({
  shirtMesh,
  layers,
  patternSide,
  onDraggingChange,
}: GarmentShirtDecalsProps) {
  const printable = useMemo(
    () => visibleLayersFor3d(layers, patternSide),
    [layers, patternSide],
  );

  if (printable.length === 0) return null;

  return createPortal(
    <>
      {printable.map((layer) => (
        <LayerDecal
          key={layer.id}
          layer={layer}
          shirtMesh={shirtMesh}
          onDraggingChange={onDraggingChange}
        />
      ))}
    </>,
    shirtMesh,
  );
}

function LayerDecal({
  layer,
  shirtMesh,
  onDraggingChange,
}: {
  layer: PrintLayer;
  shirtMesh: THREE.Mesh;
  onDraggingChange?: (dragging: boolean) => void;
}) {
  const [map, setMap] = useState<THREE.CanvasTexture | null>(null);
  const placement = useMemo(() => decalPlacementForLayer(layer), [layer]);
  const decalRef = useRef<THREE.Mesh>(null);
  const { gl } = useThree();
  const dragRef = useRef(false);

  const layerKey = useMemo(
    () =>
      JSON.stringify({
        id: layer.id,
        pieceId: layer.pieceId,
        t: layer.transform,
        type: layer.type,
        ...(layer.type === "text"
          ? { text: layer.text, fill: layer.fill, fontSize: layer.fontSize }
          : {}),
        ...(layer.type === "image" ? { srcLen: layer.src.length } : {}),
        ...(layer.type === "shape"
          ? {
              shapeKind: layer.shapeKind,
              fill: layer.fill,
              stroke: layer.stroke,
            }
          : {}),
      }),
    [layer],
  );

  const snapped = useMemo(() => {
    if (!placement) return null;
    try {
      shirtMesh.updateWorldMatrix(true, false);
      const worldApprox = new THREE.Vector3(...placement.worldPosition);
      const shirtApprox = worldToShirtLocal(shirtMesh, worldApprox);
      const hit = snapDecalToSurface(shirtMesh, shirtApprox, layer.pieceId);

      // DecalGeometry scale is in shirt geometry local units.
      const sx = Math.max(
        0.05,
        worldSizeToShirtLocal(shirtMesh, placement.worldScale[0]),
      );
      const sy = Math.max(
        0.05,
        worldSizeToShirtLocal(shirtMesh, placement.worldScale[1]),
      );
      const sz = Math.max(0.1, Math.max(sx, sy) * 0.4);
      const scale: [number, number, number] = [sx, sy, sz];

      // Always pass twist as a number so drei auto-orients from surface normals.
      const position = hit
        ? hit.position
            .clone()
            .addScaledVector(hit.normal, 0.004)
            .toArray()
        : ([shirtApprox.x, shirtApprox.y, shirtApprox.z] as [
            number,
            number,
            number,
          ]);

      return {
        position: position as [number, number, number],
        rotation: placement.twist,
        scale,
      };
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement, shirtMesh, layer.pieceId, layerKey]);

  useEffect(() => {
    let disposed = false;
    let tex: THREE.CanvasTexture | null = null;
    void createLayerDecalTexture(layer)
      .then((canvas) => {
        if (!canvas || disposed) return;
        tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        setMap(tex);
      })
      .catch(() => {
        /* ignore rasterize failures */
      });
    return () => {
      disposed = true;
      tex?.dispose();
      setMap(null);
    };
  }, [layer, layerKey]);

  useEffect(() => {
    const el = gl.domElement;
    const endDrag = () => {
      if (!dragRef.current) return;
      dragRef.current = false;
      onDraggingChange?.(false);
    };
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
    return () => {
      el.removeEventListener("pointerup", endDrag);
      el.removeEventListener("pointercancel", endDrag);
      if (dragRef.current) onDraggingChange?.(false);
    };
  }, [gl, onDraggingChange]);

  // Ensure material flags stick after drei Decal applies its defaults.
  useEffect(() => {
    const mesh = decalRef.current;
    if (!mesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      mat.transparent = true;
      mat.depthTest = false;
      mat.depthWrite = false;
      mat.opacity = placement?.opacity ?? 1;
      if ("toneMapped" in mat) {
        (mat as THREE.MeshBasicMaterial).toneMapped = false;
      }
      mat.needsUpdate = true;
    }
  }, [map, snapped, placement]);

  if (!map || !snapped || !placement) return null;

  return (
    <Decal
      ref={decalRef}
      map={map}
      position={snapped.position}
      rotation={snapped.rotation}
      scale={snapped.scale}
      polygonOffsetFactor={-12}
      depthTest={false}
      renderOrder={30}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragRef.current = true;
        onDraggingChange?.(true);
      }}
    >
      <meshBasicMaterial
        map={map}
        transparent
        opacity={placement.opacity}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        polygonOffset
        polygonOffsetFactor={-12}
        polygonOffsetUnits={-12}
      />
    </Decal>
  );
}

/** Locate the exterior shirt mesh inside a loaded garment root. */
export function findShirtMesh(root: THREE.Object3D): THREE.Mesh | null {
  let shirt: THREE.Mesh | null = null;
  let fallback: THREE.Mesh | null = null;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const n = obj.name.toLowerCase();
    if (n === "shirt") shirt = obj;
    else if (!fallback && n !== "interior") fallback = obj;
  });
  return shirt ?? fallback;
}
