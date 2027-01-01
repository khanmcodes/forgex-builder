"use client";

import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";

const widthKey = "editor-tools-width";
const heightKey = "editor-tools-height";
const layersKey = "editor-layers-width";

function readSize(key: string) {
  try {
    return Number(sessionStorage.getItem(key)) || null;
  } catch {
    return null;
  }
}

function dimension(layers: boolean, horizontal: boolean) {
  if (layers) return { key: layersKey, property: "--layers-width" };
  return horizontal
    ? { key: heightKey, property: "--tools-height" }
    : { key: widthKey, property: "--tools-width" };
}

function growthDirection(panel: HTMLElement) {
  // Reversed rows dock right, reversed columns dock below the canvas.
  return getComputedStyle(panel).flexDirection.endsWith("reverse") ? -1 : 1;
}

type SidebarResizerProps = {
  panel: "layers" | "tools";
  detachedLayers?: boolean;
};

export function SidebarResizer({ panel: target, detachedLayers }: SidebarResizerProps) {
  const isLayers = target === "layers";
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef({ start: 0, size: 0, direction: 1 });
  const preferred = useRef<Record<string, number | null>>({});
  const panelRef = useRef<HTMLElement | null>(null);
  const [limits, setLimits] = useState({ horizontal: false, min: 320, max: 600, size: 345 });

  useLayoutEffect(() => {
    const workspace = handle.current!.parentElement!;
    const tools = workspace.querySelector<HTMLElement>(".bb-inspector")!;
    const layers = workspace.querySelector<HTMLElement>(".bb-layer-panel");
    const panel = isLayers ? layers! : tools;
    const neighbor = isLayers ? tools : layers;
    const rail = tools.querySelector<HTMLElement>(".bb-tool-rail")!;
    panelRef.current = panel;
    preferred.current = {
      [widthKey]: readSize(widthKey),
      [heightKey]: readSize(heightKey),
      [layersKey]: readSize(layersKey),
    };

    function measure() {
      const horizontal = !isLayers && getComputedStyle(panel).flexDirection === "column-reverse";
      const available = workspace.clientWidth - (neighbor?.offsetWidth ?? 0);
      const reserved = isLayers || detachedLayers || workspace.clientWidth < 1060 ? 240 : 440;
      const min = isLayers ? 220 : horizontal
        ? Math.min(200, Math.floor(workspace.clientHeight / 2)) : rail.offsetWidth + 245;
      const max = Math.max(min, horizontal
        ? Math.min(680, workspace.clientHeight - 156)
        : Math.min(isLayers ? 480 : 600, available - reserved));
      const { key, property } = dimension(isLayers, horizontal);
      const requested = preferred.current[key];
      // On a window resize, restore Layers first and fit Tools into the
      // remaining space. This avoids the panels repeatedly shrinking each other.
      const upper = isLayers ? 480 : max;
      if (requested) panel.style.setProperty(property, Math.min(upper, Math.max(min, requested)) + "px");
      else panel.style.removeProperty(property);
      const size = horizontal ? panel.offsetHeight : panel.offsetWidth;
      setLimits(old => old.horizontal === horizontal && old.min === min && old.max === max && old.size === size
        ? old : { horizontal, min, max, size });
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(workspace);
    observer.observe(panel);
    if (neighbor) observer.observe(neighbor);
    return () => observer.disconnect();
  }, [isLayers, detachedLayers]);

  const { horizontal, min, max, size } = limits;
  const { key, property } = dimension(isLayers, horizontal);

  function resize(value: number | null, persist = true) {
    const panel = panelRef.current!;
    const pixels = value === null ? null : Math.round(Math.min(max, Math.max(min, value)));
    preferred.current[key] = pixels;
    if (pixels === null) panel.style.removeProperty(property);
    else panel.style.setProperty(property, pixels + "px");
    if (!persist) return;
    try {
      if (pixels === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, String(pixels));
    } catch {
      // The in-memory preference still works when storage is blocked.
    }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { start, size, direction } = drag.current;
    const delta = (horizontal ? event.clientY : event.clientX) - start;
    if (delta === 0 && preferred.current[key] === null) return;
    resize(size + direction * delta, event.type === "pointerup");
  }

  return (
    <div ref={handle} className="bb-pane-divider bb-sidebar-resizer" data-sidebar={target}
      data-keep-layer-selection role="separator" tabIndex={0}
      aria-controls={isLayers ? "editor-layer-panel" : "editor-settings"}
      aria-label={isLayers ? "Resize layers" : "Resize editor tools"}
      data-tooltip="Drag to resize · Double-click to reset"
      aria-orientation={horizontal ? "horizontal" : "vertical"}
      aria-valuemin={min} aria-valuemax={max} aria-valuenow={Math.min(max, Math.max(min, size))}
      aria-valuetext={`${size} pixels`}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        const panel = panelRef.current!;
        drag.current = {
          start: horizontal ? event.clientY : event.clientX,
          size: horizontal ? panel.offsetHeight : panel.offsetWidth,
          direction: growthDirection(panel),
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={move}
      onDoubleClick={() => resize(null)}
      onKeyDown={event => {
        const step = (event.shiftKey ? 32 : 8) * growthDirection(panelRef.current!);
        if (event.key === (horizontal ? "ArrowUp" : "ArrowLeft")) resize(size - step);
        else if (event.key === (horizontal ? "ArrowDown" : "ArrowRight")) resize(size + step);
        else if (event.key === "Home") resize(min);
        else if (event.key === "End") resize(max);
        else if (event.key === "Enter") resize(null);
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    />
  );
}
