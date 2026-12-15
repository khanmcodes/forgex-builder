"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import {
  DESIGN_TEXTURE_SIZE_DESKTOP,
  DESIGN_TEXTURE_SIZE_MOBILE,
} from "@/lib/uvConfigurator/constants";
import { compositeDesignTexture } from "@/lib/uvConfigurator/designTexture";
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
  revision?: number;
};

export function useDesignTexture({
  svgBlobUrl,
  decals,
  baseFabricColor = null,
  revision = 0,
}: UseDesignTextureOptions) {
  const { gl } = useThree();
  const texSize = useMemo(() => chooseTextureSize(), []);
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  const decalsKey = useMemo(() => JSON.stringify(decals), [decals]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void compositeDesignTexture(
        texSize,
        svgBlobUrl,
        decals,
        null,
        baseFabricColor,
      ).then((canvas) => {
        if (cancelled || !canvas) return;
        const snapshot = document.createElement("canvas");
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        const sctx = snapshot.getContext("2d");
        if (!sctx) return;
        sctx.drawImage(canvas, 0, 0);

        const tex = new THREE.CanvasTexture(snapshot);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        tex.anisotropy = gl.capabilities.getMaxAnisotropy();
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;

        textureRef.current?.dispose();
        textureRef.current = tex;
        setTexture(tex);
      });
    }, 32);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [svgBlobUrl, decalsKey, baseFabricColor, revision, texSize, gl]);

  useEffect(() => {
    return () => {
      textureRef.current?.dispose();
    };
  }, []);

  return { texture, texSize };
}