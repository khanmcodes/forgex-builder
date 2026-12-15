"use client";

import { useEffect, useState } from "react";
import { buildRegionMap, regionAt, regionsCovered } from "@/lib/uvConfigurator/regionMap";
import type { RegionMapData } from "@/lib/uvConfigurator/types";

export function useRegionMap(svgUrl: string | null) {
  const [map, setMap] = useState<RegionMapData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!svgUrl) {
      setMap(null);
      return;
    }
    let cancelled = false;
    setError(null);
    void fetch(svgUrl)
      .then((r) => r.text())
      .then((text) => buildRegionMap(text))
      .then((data) => {
        if (!cancelled) setMap(data);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(String(e));
          setMap(null);
        }
      });
    return () => {
      cancelled = true;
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
    error,
  };
}