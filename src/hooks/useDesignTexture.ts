"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import {
  DESIGN_TEXTURE_SIZE_DESKTOP,
  DESIGN_TEXTURE_SIZE_MOBILE,
} from "@/lib/uvConfigurator/constants";
import {
  compositeDesignTexture,
  type CompositeFabricOpts,
} from "@/lib/uvConfigurator/designTexture";
import type { UvDecal } from "@/lib/uvConfigurator/types";

/** Trailing debounce so drag/pinch don't queue full atlas rebuilds. */
const COMPOSITE_DEBOUNCE_MS = 40;

function chooseTextureSize() {
  if (typeof window === "undefined") return DESIGN_TEXTURE_SIZE_DESKTOP;
  const low =
    window.matchMedia("(max-width: 768px)").matches ||
    navigator.hardwareConcurrency <= 4;
  return low ? DESIGN_TEXTURE_SIZE_MOBILE : DESIGN_TEXTURE_SIZE_DESKTOP;
}

export type UseDesignTextureOptions = {
  svgBlobUrl: string | null;
  decals: UvDecal[];
  baseFabricColor?: string | null;
  fabricOpts?: CompositeFabricOpts | null;
  revision?: number;
};

/**
 * Rebuilds the UV design texture. Debounces + coalesces in-flight work so
 * rapid layer moves stay smooth on the pattern while the 3D preview tracks
 * without stacking expensive composites.
 */
export function useDesignTexture({
  svgBlobUrl,
  decals,
  baseFabricColor = null,
  fabricOpts = null,
  revision = 0,
}: UseDesignTextureOptions) {
  const { gl } = useThree();
  const texSize = useMemo(() => chooseTextureSize(), []);
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const genRef = useRef(0);
  const inFlightRef = useRef(false);
  const rerunRef = useRef(false);
  const latestArgsRef = useRef({
    svgBlobUrl,
    decals,
    baseFabricColor,
    fabricOpts,
  });
  latestArgsRef.current = {
    svgBlobUrl,
    decals,
    baseFabricColor,
    fabricOpts,
  };

  const decalsKey = useMemo(() => JSON.stringify(decals), [decals]);
  const fabricKey = useMemo(
    () => JSON.stringify(fabricOpts ?? null),
    [fabricOpts],
  );

  useEffect(() => {
    let cancelled = false;
    let debounceTimer = 0;

    const applyCanvas = (canvas: HTMLCanvasElement) => {
      let target = canvasRef.current;
      if (
        !target ||
        target.width !== canvas.width ||
        target.height !== canvas.height
      ) {
        target = document.createElement("canvas");
        target.width = canvas.width;
        target.height = canvas.height;
        canvasRef.current = target;
      }
      const sctx = target.getContext("2d");
      if (!sctx) return;
      sctx.clearRect(0, 0, target.width, target.height);
      sctx.drawImage(canvas, 0, 0);

      let tex = textureRef.current;
      if (!tex || tex.image !== target) {
        tex?.dispose();
        tex = new THREE.CanvasTexture(target);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        tex.anisotropy = gl.capabilities.getMaxAnisotropy();
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        textureRef.current = tex;
        setTexture(tex);
      }
      tex.needsUpdate = true;
    };

    const runComposite = () => {
      if (cancelled) return;
      if (inFlightRef.current) {
        rerunRef.current = true;
        return;
      }
      inFlightRef.current = true;
      const gen = ++genRef.current;
      const args = latestArgsRef.current;
      void compositeDesignTexture(
        texSize,
        args.svgBlobUrl,
        args.decals,
        null,
        args.baseFabricColor,
        args.fabricOpts,
      ).then((canvas) => {
        inFlightRef.current = false;
        if (cancelled) return;
        if (canvas && gen === genRef.current) {
          applyCanvas(canvas);
        }
        if (rerunRef.current) {
          rerunRef.current = false;
          runComposite();
        }
      });
    };

    debounceTimer = window.setTimeout(runComposite, COMPOSITE_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(debounceTimer);
    };
  }, [
    svgBlobUrl,
    decalsKey,
    baseFabricColor,
    fabricKey,
    revision,
    texSize,
    gl,
  ]);

  useEffect(() => {
    return () => {
      textureRef.current?.dispose();
    };
  }, []);

  return { texture, texSize };
}
