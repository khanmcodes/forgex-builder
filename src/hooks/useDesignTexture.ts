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
 * Rebuilds the UV design texture. Coalesces rapid transform updates to the
 * next animation frame (no multi-frame debounce) and reuses one CanvasTexture
 * so move/scale feels live without changing mapping logic.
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
  const decalsKey = useMemo(() => JSON.stringify(decals), [decals]);
  const fabricKey = useMemo(
    () => JSON.stringify(fabricOpts ?? null),
    [fabricOpts],
  );

  useEffect(() => {
    let cancelled = false;
    const gen = ++genRef.current;
    const raf = window.requestAnimationFrame(() => {
      void compositeDesignTexture(
        texSize,
        svgBlobUrl,
        decals,
        null,
        baseFabricColor,
        fabricOpts,
      ).then((canvas) => {
        if (cancelled || !canvas || gen !== genRef.current) return;

        let target = canvasRef.current;
        if (!target || target.width !== canvas.width || target.height !== canvas.height) {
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
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = true;
          textureRef.current = tex;
          setTexture(tex);
        }
        tex.needsUpdate = true;
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, [
    svgBlobUrl,
    decalsKey,
    baseFabricColor,
    fabricKey,
    revision,
    texSize,
    gl,
    decals,
    fabricOpts,
  ]);

  useEffect(() => {
    return () => {
      textureRef.current?.dispose();
    };
  }, []);

  return { texture, texSize };
}
