"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import {
  DESIGN_TEXTURE_SIZE_DESKTOP,
  DESIGN_TEXTURE_SIZE_MOBILE,
} from "@/lib/uvConfigurator/constants";
import {
  buildFabricBaseCanvas,
  decalStampContentKey,
  paintDesignTextureFast,
  rasterizeDecalStamp,
  type CompositeFabricOpts,
  type TextureDirtyRect,
} from "@/lib/uvConfigurator/designTexture";
import type { UvDecal } from "@/lib/uvConfigurator/types";

const MIPMAP_IDLE_MS = 140;

function chooseTextureSize() {
  if (typeof window === "undefined") return DESIGN_TEXTURE_SIZE_DESKTOP;
  const low =
    window.matchMedia("(max-width: 768px)").matches ||
    navigator.hardwareConcurrency <= 4;
  return low ? DESIGN_TEXTURE_SIZE_MOBILE : DESIGN_TEXTURE_SIZE_DESKTOP;
}

function uploadDirtyRects(
  renderer: THREE.WebGLRenderer,
  texture: THREE.CanvasTexture,
  canvas: HTMLCanvasElement,
  rects: TextureDirtyRect[],
): boolean {
  const props = renderer.properties.get(texture) as {
    __webglTexture?: WebGLTexture;
  };
  const glTexture = props?.__webglTexture;
  if (!glTexture) return false;
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) return false;
  const gl = renderer.getContext();
  gl.bindTexture(gl.TEXTURE_2D, glTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, texture.flipY ? 1 : 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
  for (const r of rects) {
    const data = ctx2d.getImageData(r.x, r.y, r.w, r.h);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      r.x,
      r.y,
      r.w,
      r.h,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      data.data,
    );
  }
  return true;
}

export type UseDesignTextureOptions = {
  svgBlobUrl: string | null;
  decals: UvDecal[];
  baseFabricColor?: string | null;
  fabricOpts?: CompositeFabricOpts | null;
  revision?: number;
};

/**
 * Live UV design texture for the 3D preview.
 *
 * 4k atlas + cached stamps for quality. Drag only restores/redraws dirty
 * regions and uploads those texels so the preview stays smooth.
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
  const fabricBaseRef = useRef<HTMLCanvasElement | null>(null);
  const fabricKeyRef = useRef("");
  const stampCacheRef = useRef(new Map<string, HTMLCanvasElement>());
  const stampPendingRef = useRef(new Map<string, Promise<void>>());
  const footprintsRef = useRef(new Map<string, TextureDirtyRect>());
  const rafRef = useRef(0);
  const mipmapTimerRef = useRef(0);
  const decalsRef = useRef(decals);
  useLayoutEffect(() => {
    decalsRef.current = decals;
  }, [decals]);
  const forceFullPaintRef = useRef(true);

  const fabricKey = useMemo(
    () =>
      JSON.stringify({
        svgBlobUrl,
        baseFabricColor,
        fabricOpts,
        revision,
        texSize,
      }),
    [svgBlobUrl, baseFabricColor, fabricOpts, revision, texSize],
  );

  const poseKey = useMemo(
    () =>
      decals
        .map(({ id, layer, u, v, rot }) => [
          id, layer.pieceId, layer.transform.opacity,
          u.toFixed(5), v.toFixed(5), rot.toFixed(4),
          Boolean(layer.mirrored), layer.type === "image" && Boolean(layer.flippedVertical),
        ].join(":"))
        .join("|"),
    [decals],
  );

  const contentKey = useMemo(
    () => decals.map((d) => decalStampContentKey(d, texSize)).join("||"),
    [decals, texSize],
  );

  const ensureTarget = () => {
    let target = canvasRef.current;
    if (!target || target.width !== texSize || target.height !== texSize) {
      target = document.createElement("canvas");
      target.width = texSize;
      target.height = texSize;
      canvasRef.current = target;
      forceFullPaintRef.current = true;
    }
    return target;
  };

  const ensureTexture = (target: HTMLCanvasElement) => {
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
    return tex;
  };

  const scheduleMipmaps = (tex: THREE.CanvasTexture) => {
    if (mipmapTimerRef.current) window.clearTimeout(mipmapTimerRef.current);
    mipmapTimerRef.current = window.setTimeout(() => {
      mipmapTimerRef.current = 0;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.needsUpdate = true;
    }, MIPMAP_IDLE_MS);
  };

  const paintNow = useEffectEvent(() => {
    const base = fabricBaseRef.current;
    if (!base) return;
    const target = ensureTarget();
    const prev = forceFullPaintRef.current ? undefined : footprintsRef.current;
    const { dirty, footprints } = paintDesignTextureFast(
      target,
      base,
      decalsRef.current,
      stampCacheRef.current,
      texSize,
      prev,
    );
    footprintsRef.current = footprints;
    forceFullPaintRef.current = false;
    const tex = ensureTexture(target);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    if (dirty && dirty.length > 0 && uploadDirtyRects(gl, tex, target, dirty)) {
      // Partial upload — skip full texImage2D this frame.
    } else {
      tex.needsUpdate = true;
    }
    scheduleMipmaps(tex);
  });

  const schedulePaint = useEffectEvent(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      paintNow();
    });
  });

  useEffect(() => {
    let cancelled = false;
    fabricKeyRef.current = fabricKey;
    void buildFabricBaseCanvas(
      texSize,
      svgBlobUrl,
      baseFabricColor,
      fabricOpts,
    ).then((base) => {
      if (cancelled || !base || fabricKeyRef.current !== fabricKey) return;
      fabricBaseRef.current = base;
      forceFullPaintRef.current = true;
      schedulePaint();
    });
    return () => {
      cancelled = true;
    };
  }, [fabricKey, texSize, svgBlobUrl, baseFabricColor, fabricOpts]);

  useEffect(() => {
    const cache = stampCacheRef.current;
    const pending = stampPendingRef.current;
    const needed = new Set<string>();

    for (const decal of decals) {
      const key = decalStampContentKey(decal, texSize);
      needed.add(key);
      if (cache.has(key) || pending.has(key)) continue;
      const work = rasterizeDecalStamp(decal, texSize).then((stamp) => {
        pending.delete(key);
        if (!stamp) return;
        cache.set(key, stamp);
        forceFullPaintRef.current = true;
        schedulePaint();
      });
      pending.set(key, work.then(() => undefined));
    }

    for (const key of [...cache.keys()]) {
      if (!needed.has(key)) cache.delete(key);
    }
  }, [contentKey, texSize, decals]);

  useLayoutEffect(() => {
    paintNow();
  }, [contentKey, poseKey, texSize]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (mipmapTimerRef.current) window.clearTimeout(mipmapTimerRef.current);
      textureRef.current?.dispose();
    };
  }, []);

  return { texture, texSize };
}
