"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { RegionMapData } from "@/lib/uvConfigurator/types";
import { useEditorDesign } from "../../EditorDesignContext";
import {
  decalFootprintFromUvDecal,
  hitTestDecal,
  regionsCovered,
} from "@/lib/uvConfigurator/regionMap";
import {
  printLayersToUvDecals,
  uvCenterToPieceTopLeftMm,
} from "@/lib/uvConfigurator/printLayerBridge";
import {
  acceptUvJump,
  clampCentre,
  ndcFromPointer,
  pickUV,
  type UvJumpGuard,
} from "@/lib/uvConfigurator/uvMath";
import type { ComponentRef } from "react";
import type { OrbitControls } from "@react-three/drei";

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

type Props = {
  printMesh: THREE.Mesh;
  regionMap: RegionMapData | null;
  patternSide: "outside" | "inside";
  modelId: string;
  controlsRef: React.RefObject<OrbitControlsHandle | null>;
  onControlsDragging?: (dragging: boolean) => void;
};

export function UvConfiguratorInteraction({
  printMesh,
  regionMap,
  patternSide,
  modelId,
  controlsRef,
  onControlsDragging,
}: Props) {
  const { layers, updateLayerTransform } = useEditorDesign();
  const { camera, gl } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const dragRef = useRef<{
    layerId: string;
    du: number;
    dv: number;
    guard: UvJumpGuard;
    lastClientX: number;
    lastClientY: number;
  } | null>(null);
  const rafRef = useRef<number | null>(null);

  const decals = useMemo(
    () => printLayersToUvDecals(layers, modelId, patternSide),
    [layers, modelId, patternSide],
  );
  const aspectById = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of decals) {
      if (d.type === "logo") {
        m.set(d.id, d.w && d.h ? d.w / d.h : 1);
      } else {
        m.set(d.id, d.w && d.h ? d.w / d.h : 2.8);
      }
    }
    return m;
  }, [decals]);

  useEffect(() => {
    const el = gl.domElement;

    const pickFromEvent = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const ndc = ndcFromPointer(e, rect);
      raycaster.setFromCamera(ndc, camera);
      return pickUV(printMesh, raycaster, true);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const hit = pickFromEvent(e);
      if (!hit) return;

      const u = hit.uv.x;
      const v = hit.uv.y;
      const decal = regionMap
        ? hitTestDecal(decals, u, v, aspectById)
        : null;

      if (decal) {
        dragRef.current = {
          layerId: decal.id,
          du: u - decal.u,
          dv: v - decal.v,
          guard: { lastU: decal.u, lastV: decal.v, stableFrames: 2 },
          lastClientX: e.clientX,
          lastClientY: e.clientY,
        };
        if (controlsRef.current) controlsRef.current.enabled = false;
        onControlsDragging?.(true);
        e.preventDefault();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      if (rafRef.current != null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const d = dragRef.current;
        if (!d) return;
        const hit = pickFromEvent(e);
        if (!hit) return;
        let u = hit.uv.x - d.du;
        let v = hit.uv.y - d.dv;
        const layer = layers.find((l) => l.id === d.layerId);
        if (!layer) return;
        const aspect = aspectById.get(layer.id) ?? 2.5;
        const hUv = decals.find((x) => x.id === layer.id)?.h ?? 0.04;
        const clamped = clampCentre(u, v, hUv * aspect * 0.5, hUv * 0.5);
        u = clamped.u;
        v = clamped.v;

        const screenDist = Math.hypot(
          e.clientX - d.lastClientX,
          e.clientY - d.lastClientY,
        );
        if (
          !acceptUvJump(d.guard, u, v, screenDist) &&
          regionMap
        ) {
          return;
        }
        d.lastClientX = e.clientX;
        d.lastClientY = e.clientY;

        if (regionMap) {
          const check = regionsCovered(
            regionMap,
            decalFootprintFromUvDecal(
              { ...decals.find((x) => x.id === layer.id)!, u, v },
              aspect,
            ),
          );
          if (!check.ok) return;
        }

        const pieceId = layer.pieceId;
        const pos = uvCenterToPieceTopLeftMm(
          pieceId,
          u,
          v,
          layer.transform.widthMm,
          layer.transform.heightMm,
          modelId,
          patternSide,
        );
        if (pos) {
          updateLayerTransform(
            layer.id,
            { xMm: pos.xMm, yMm: pos.yMm },
            false,
          );
        }
      });
    };

    const onPointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        if (controlsRef.current) controlsRef.current.enabled = true;
        onControlsDragging?.(false);
      }
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerUp);
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerUp);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [
    gl,
    camera,
    printMesh,
    regionMap,
    decals,
    layers,
    aspectById,
    controlsRef,
    onControlsDragging,
    updateLayerTransform,
    raycaster,
    patternSide,
    modelId,
  ]);

  useFrame(() => {
    printMesh.updateWorldMatrix(true, false);
  });

  return null;
}