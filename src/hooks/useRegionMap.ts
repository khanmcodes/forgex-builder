"use client";

import { useEffect, useState } from "react";
import { buildRegionMap, regionAt, regionsCovered } from "@/lib/uvConfigurator/regionMap";
import type { RegionMapData } from "@/lib/uvConfigurator/types";

export function useRegionMap(svgUrl: string | null) {
  // A compiled garment atlas has no SVG URL. Only expose regions and errors
  // from the currently selected layout, even during an in-flight switch.
  const [result, setResult] = useState<{
    url: string;
    data: RegionMapData | null;
    error: string | null;
  } | null>(null);
  const current = result?.url === svgUrl ? result : null;
  const map = current?.data ?? null;

  useEffect(() => {
    if (!svgUrl) return;
    const controller = new AbortController();
    void fetch(svgUrl, { signal: controller.signal })
      .then((r) => r.text())
      .then((text) => buildRegionMap(text))
      .then((data) => {
        if (!controller.signal.aborted) setResult({ url: svgUrl, data, error: null });
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setResult({ url: svgUrl, data: null, error: String(e) });
        }
      });
    return () => {
      controller.abort();
    };
  }, [svgUrl]);

  return {
    regionMap: map,
    regionAt: (u: number, v: number) => (map ? regionAt(map, u, v) : null),
    regionsCovered: (
      footprint: Parameters<typeof regionsCovered>[1],
    ) =>
      map
        ? regionsCovered(map, footprint)
        : { ok: false, regions: new Set<string>() },
    error: current?.error ?? null,
  };
}