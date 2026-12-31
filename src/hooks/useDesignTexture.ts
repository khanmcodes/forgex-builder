"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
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
  type PaintedDecal,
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

// Three caches texture bindings and unpack state. Always use its state manager
// so the next material draw cannot accidentally sample the atlas in another slot.
function bindAtlas(renderer: THREE.WebGLRenderer, texture: THREE.CanvasTexture) {
  const props = renderer.properties.get(texture) as { __webglTexture?: WebGLTexture };
  const gl = renderer.getContext();
  if (!props.__webglTexture || !("UNPACK_SKIP_ROWS" in gl) || gl.isContextLost()) return null;
  renderer.state.activeTexture(gl.TEXTURE0);
  renderer.state.bindTexture(gl.TEXTURE_2D, props.__webglTexture, gl.TEXTURE0);
  return gl;
}

function uploadDirtyRects(
  renderer: THREE.WebGLRenderer,
  texture: THREE.CanvasTexture,
  canvas: HTMLCanvasElement,
  rects: TextureDirtyRect[],
): boolean {
  const gl = bindAtlas(renderer, texture);
  if (!gl) return false;
  const state = renderer.state;
  // The idle frame uses mipmaps. Level zero is the only current level during
  // a drag, so change the actual sampler before publishing any new pixels.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  state.pixelStorei(gl.UNPACK_ROW_LENGTH, canvas.width);
  try {
    for (const { x, y, w, h } of rects) {
      state.pixelStorei(gl.UNPACK_SKIP_PIXELS, x);
      state.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      // WebGL2 can copy a canvas subregion without a synchronous CPU readback.
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    }
  } finally {
    state.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    state.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    state.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    state.unbindTexture();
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
  const { gl, invalidate } = useThree();
  const texSize = useMemo(() => chooseTextureSize(), []);
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const previous = useRef<Map<string, PaintedDecal> | undefined>(undefined);
  const mipmapTimer = useRef(0);
  const pending = useRef(false);
  const frame = useRef({ decals: [] as UvDecal[], stamps: new Map<string, HTMLCanvasElement>() });
  const cache = useRef(new Map<string, ReturnType<typeof rasterizeDecalStamp>>());

  useEffect(() => {
    let cancelled = false;
    void buildFabricBaseCanvas(texSize, svgBlobUrl, baseFabricColor, fabricOpts).then(base => {
      if (cancelled || !base) return;
      baseRef.current = base;
      previous.current = undefined;
      pending.current = true;
      invalidate();
    });
    return () => { cancelled = true; };
  }, [texSize, svgBlobUrl, baseFabricColor, fabricOpts, revision, invalidate]);

  useLayoutEffect(() => {
    let cancelled = false;
    const needed = new Map<string, ReturnType<typeof rasterizeDecalStamp>>();
    const work = decals.map(decal => {
      const key = decalStampContentKey(decal, texSize);
      const stamp = needed.get(key) ?? cache.current.get(key) ?? rasterizeDecalStamp(decal, texSize);
      needed.set(key, stamp);
      return stamp;
    });
    cache.current = needed;

    // Never publish an intermediate frame with a missing stamp, or let a
    // slow decode replace a newer edit. Moving uses the already-resolved work.
    void Promise.all(work).then(stamps => {
      if (cancelled) return;
      const ready = new Map<string, HTMLCanvasElement>();
      stamps.forEach((stamp, i) => {
        if (stamp) ready.set(decals[i].id, stamp);
      });
      frame.current = { decals, stamps: ready };
      pending.current = true;
      invalidate();
    });
    return () => { cancelled = true; };
  }, [decals, texSize, invalidate]);

  // Coalesce pointer events into the latest pose just before Three draws.
  useFrame(() => {
    const base = baseRef.current;
    if (!pending.current || !base) return;
    pending.current = false;
    let tex = textureRef.current;
    if (!tex) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = texSize;
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.anisotropy = gl.capabilities.getMaxAnisotropy();
      textureRef.current = tex;
      setTexture(tex);
    }

    const { dirty, footprints } = paintDesignTextureFast(
      tex.image, base, frame.current.decals, frame.current.stamps, texSize, previous.current,
    );
    previous.current = footprints;
    if (dirty?.length === 0) return;
    clearTimeout(mipmapTimer.current);
    // Keep Three's allocation parameters stable. Initial paint, fabric changes
    // and a restored GL context use its normal full upload with fresh mipmaps.
    if (!dirty || !uploadDirtyRects(gl, tex, tex.image, dirty)) {
      tex.needsUpdate = true;
      return;
    }

    const updated = tex;
    mipmapTimer.current = window.setTimeout(() => {
      const context = bindAtlas(gl, updated);
      if (!context) return;
      context.generateMipmap(context.TEXTURE_2D);
      context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR);
      gl.state.unbindTexture();
      invalidate();
    }, MIPMAP_IDLE_MS);
  });

  useEffect(() => () => {
    clearTimeout(mipmapTimer.current);
    textureRef.current?.dispose();
    textureRef.current = null;
    previous.current = undefined;
  }, []);

  return { texture, texSize };
}
