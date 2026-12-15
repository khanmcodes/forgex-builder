"use client";

import { Decal } from "@react-three/drei";
import { createPortal, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { visibleLayersFor3d, type PrintLayer } from "@/lib/designDocument";
import { createLayerDecalTexture } from "@/lib/layerDecalTexture";
import {
  decalPlacementForLayer,
  pieceOutward,
  snapDecalToSurface,
  worldSizeToShirtLocal,
  worldToShirtLocal,
} from "@/lib/printDecalPlacement";
import { isSleeveUvPiece } from "@/lib/sleeveUvPrint";
import {
  resolveDecalTransformFromUv,
  useUvMappedDecalPlacement,
} from "@/lib/uvMeshPlacement";

type GarmentShirtDecalsProps = {
  shirtMesh: THREE.Mesh;
  layers: PrintLayer[];
  patternSide?: "outside" | "inside";
  modelId: string;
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
  modelId,
  onDraggingChange,
}: GarmentShirtDecalsProps) {
  const printable = useMemo(
    () =>
      visibleLayersFor3d(layers, patternSide).filter(
        (layer) => !isSleeveUvPiece(layer.pieceId),
      ),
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
          modelId={modelId}
          patternSide={patternSide}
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
  modelId,
  patternSide = "outside",
  onDraggingChange,
}: {
  layer: PrintLayer;
  shirtMesh: THREE.Mesh;
  modelId: string;
  patternSide?: "outside" | "inside";
  onDraggingChange?: (dragging: boolean) => void;
}) {
  const [map, setMap] = useState<THREE.CanvasTexture | null>(null);
  const placement = useMemo(() => decalPlacementForLayer(layer), [layer]);
  const decalRef = useRef<THREE.Mesh>(null);
  const { gl } = useThree();
  const dragRef = useRef(false);

  /** Content only — dragging must not rebuild the texture / remount the Decal. */
  const contentKey = useMemo(
    () =>
      JSON.stringify({
        id: layer.id,
        type: layer.type,
        ...(layer.type === "text"
          ? {
              text: layer.text,
              fill: layer.fill,
              fontSize: layer.fontSize,
              fontWeight: layer.fontWeight,
              fontFamily: layer.fontFamily,
              align: layer.align,
              lineHeight: layer.lineHeight,
              letterSpacing: layer.letterSpacing,
              italic: layer.italic,
              uppercase: layer.uppercase,
              mirrored: layer.mirrored,
            }
          : {}),
        ...(layer.type === "image" ? { srcLen: layer.src.length } : {}),
        ...(layer.type === "shape"
          ? {
              shapeKind: layer.shapeKind,
              fill: layer.fill,
              stroke: layer.stroke,
              strokeWidth: layer.strokeWidth,
            }
          : {}),
        w: layer.transform.widthMm,
        h: layer.transform.heightMm,
      }),
    [layer],
  );

  const snapped = useMemo(() => {
    if (!placement) return null;
    try {
      shirtMesh.updateWorldMatrix(true, false);
      if (useUvMappedDecalPlacement(layer.pieceId)) {
        const fromUv = resolveDecalTransformFromUv(
          shirtMesh,
          layer,
          modelId,
          patternSide,
        );
        if (fromUv) return fromUv;
      }
      const worldApprox = new THREE.Vector3(...placement.worldPosition);
      const shirtApprox = worldToShirtLocal(shirtMesh, worldApprox);
      const hit = snapDecalToSurface(shirtMesh, shirtApprox, layer.pieceId);

      const sx = Math.max(
        0.02,
        worldSizeToShirtLocal(shirtMesh, placement.worldScale[0]),
      );
      const sy = Math.max(
        0.02,
        worldSizeToShirtLocal(shirtMesh, placement.worldScale[1]),
      );
      const sz = Math.max(
        0.12,
        worldSizeToShirtLocal(shirtMesh, placement.worldScale[2]),
      );
      const scale: [number, number, number] = [sx, sy, sz];

      // Lift higher zIndex layers slightly farther from the surface so
      // overlapping prints stack the same way as SVG (low = back, high = front).
      const stackLift = 0.005 + layer.zIndex * 0.0004;
      const pos = hit
        ? hit.position.clone().addScaledVector(hit.normal, stackLift)
        : shirtApprox.clone();

      // Stable piece-facing Euler (array, not number). A number rotation makes
      // drei re-pick the closest vertex normal on every move, which flips the
      // tangent frame mid-drag. Piece outward keeps L→R locked while dragging.
      // rotateZ(π) rights the glyphs (lookAt alone leaves them 180° spun);
      // no rotateY(π) — that was the horizontal mirror.
      const inward = pieceOutward(layer.pieceId).negate();
      const orient = new THREE.Object3D();
      orient.position.copy(pos);
      orient.lookAt(pos.clone().add(inward));
      orient.rotateZ(Math.PI + placement.twist);

      return {
        position: [pos.x, pos.y, pos.z] as [number, number, number],
        rotation: [orient.rotation.x, orient.rotation.y, orient.rotation.z] as [
          number,
          number,
          number,
        ],
        scale,
      };
    } catch {
      return null;
    }
  }, [
    placement,
    shirtMesh,
    layer,
    modelId,
    patternSide,
    layer.pieceId,
    layer.zIndex,
  ]);

  useEffect(() => {
    let cancelled = false;
    void createLayerDecalTexture(layer)
      .then((canvas) => {
        if (!canvas || cancelled) return;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        setMap((prev) => {
          prev?.dispose();
          return tex;
        });
      })
      .catch(() => {
        /* ignore rasterize failures */
      });
    return () => {
      cancelled = true;
    };
  }, [contentKey]); // eslint-disable-line react-hooks/exhaustive-deps -- layer read via contentKey

  // Dispose texture when the layer unmounts.
  useEffect(() => {
    return () => {
      setMap((prev) => {
        prev?.dispose();
        return null;
      });
    };
  }, []);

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

  // Tag + lock material so fabric recolor passes never restyle print decals.
  useEffect(() => {
    const mesh = decalRef.current;
    if (!mesh) return;
    mesh.userData.isPrintDecal = true;
    mesh.name = `print-decal-${layer.id}`;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      mat.transparent = true;
      mat.depthTest = false;
      mat.depthWrite = false;
      mat.opacity = placement?.opacity ?? 1;
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -12 - layer.zIndex;
      mat.polygonOffsetUnits = -12;
      if ("map" in mat && map) {
        (mat as THREE.MeshBasicMaterial).map = map;
      }
      if ("toneMapped" in mat) {
        (mat as THREE.MeshBasicMaterial).toneMapped = false;
      }
      mat.needsUpdate = true;
    }
  }, [map, snapped, placement, layer.id, layer.zIndex]);

  if (!map || !snapped || !placement) return null;

  return (
    <Decal
      ref={decalRef}
      map={map}
      position={snapped.position}
      rotation={snapped.rotation}
      scale={snapped.scale}
      polygonOffsetFactor={-12 - layer.zIndex}
      depthTest={false}
      renderOrder={30 + layer.zIndex}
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
        polygonOffsetFactor={-12 - layer.zIndex}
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
    if (n === "shirt" || n === "front") shirt = obj;
    else if (!fallback && n !== "interior") fallback = obj;
  });
  return shirt ?? fallback;
}
