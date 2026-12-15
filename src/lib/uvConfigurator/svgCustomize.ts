import type { CustomizePanel } from "./types";

const PANEL_SELECTOR = "[ElementName]";

export function parseSvgDocument(svgText: string): Document {
  return new DOMParser().parseFromString(svgText, "image/svg+xml");
}

function panelLabel(el: Element): string {
  return el.getAttribute("ElementName") ?? el.id ?? "Panel";
}

function readFillRgb(fill: string | null): string {
  if (!fill || fill === "none") return "#cccccc";
  return fill;
}

export function extractCustomizeData(svgDoc: Document): CustomizePanel[] {
  const panels: CustomizePanel[] = [];
  svgDoc.querySelectorAll(PANEL_SELECTOR).forEach((el) => {
    const id = el.id;
    if (!id || id.startsWith("ELEMENT")) return;
    const fill = readFillRgb(el.getAttribute("fill"));
    panels.push({
      id,
      label: panelLabel(el),
      color1: fill,
      color2: fill,
      isGradient: false,
      gradientAngle: 90,
      gradientTranslate: 0,
      isPattern: false,
      pattern: null,
      patternColor: "#000000",
      patternColors: [],
      patternScale: 1,
      patternAngle: 0,
    });
  });
  return panels;
}

export function setColorById(svgDoc: Document, id: string, hex: string) {
  const el = svgDoc.getElementById(id);
  if (!el) return;
  el.setAttribute("fill", hex);
}

export function applyGradient(
  svgDoc: Document,
  id: string,
  color1: string,
  color2: string,
  angleDeg: number,
  translateY = 0,
) {
  const el = svgDoc.getElementById(id);
  if (!el) return;
  const gradId = `gradient_${id}`;
  let defs = svgDoc.querySelector("defs");
  if (!defs) {
    defs = svgDoc.createElementNS("http://www.w3.org/2000/svg", "defs");
    svgDoc.documentElement.insertBefore(defs, svgDoc.documentElement.firstChild);
  }
  defs.querySelector(`#${gradId}`)?.remove();

  const rad = (angleDeg * Math.PI) / 180;
  const x1 = 50 + Math.cos(rad + Math.PI) * 50;
  const y1 = 50 + Math.sin(rad + Math.PI) * 50 + translateY;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 + Math.sin(rad) * 50 + translateY;

  const grad = svgDoc.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
  grad.setAttribute("id", gradId);
  grad.setAttribute("gradientUnits", "objectBoundingBox");
  grad.setAttribute("x1", `${x1}%`);
  grad.setAttribute("y1", `${y1}%`);
  grad.setAttribute("x2", `${x2}%`);
  grad.setAttribute("y2", `${y2}%`);
  const stop0 = svgDoc.createElementNS("http://www.w3.org/2000/svg", "stop");
  stop0.setAttribute("offset", "0%");
  stop0.setAttribute("stop-color", color1);
  const stop1 = svgDoc.createElementNS("http://www.w3.org/2000/svg", "stop");
  stop1.setAttribute("offset", "100%");
  stop1.setAttribute("stop-color", color2);
  grad.appendChild(stop0);
  grad.appendChild(stop1);
  defs.appendChild(grad);
  el.setAttribute("fill", `url(#${gradId})`);
}

export async function applyPattern(
  svgDoc: Document,
  id: string,
  patternUrl: string,
  tint: string,
  scale = 1,
  angleDeg = 0,
) {
  const el = svgDoc.getElementById(id);
  if (!el) return;
  const patternId = `pattern_${id}`;
  let defs = svgDoc.querySelector("defs");
  if (!defs) {
    defs = svgDoc.createElementNS("http://www.w3.org/2000/svg", "defs");
    svgDoc.documentElement.insertBefore(defs, svgDoc.documentElement.firstChild);
  }
  defs.querySelector(`#${patternId}`)?.remove();

  const img = await loadImage(patternUrl);
  if (!img) return;

  const pattern = svgDoc.createElementNS("http://www.w3.org/2000/svg", "pattern");
  pattern.setAttribute("id", patternId);
  pattern.setAttribute("patternUnits", "objectBoundingBox");
  pattern.setAttribute("width", String(0.2 * scale));
  pattern.setAttribute("height", String(0.2 * scale));
  pattern.setAttribute("patternTransform", `rotate(${angleDeg})`);

  const image = svgDoc.createElementNS("http://www.w3.org/2000/svg", "image");
  image.setAttribute("href", patternUrl);
  image.setAttribute("width", "100%");
  image.setAttribute("height", "100%");
  image.setAttribute("preserveAspectRatio", "xMidYMid slice");
  pattern.appendChild(image);
  defs.appendChild(pattern);

  el.setAttribute("fill", tint);
  el.setAttribute("fill-opacity", "1");
  el.setAttribute("style", `fill: url(#${patternId});`);
}

export function serializeSvgToBlobUrl(svgDoc: Document): string {
  const serializer = new XMLSerializer();
  const svgText = serializer.serializeToString(svgDoc.documentElement);
  const blob = new Blob([svgText], { type: "image/svg+xml" });
  return URL.createObjectURL(blob);
}

export function applyCustomizePanelsToSvg(
  svgDoc: Document,
  panels: CustomizePanel[],
) {
  for (const panel of panels) {
    if (panel.isPattern && panel.pattern) {
      void applyPattern(
        svgDoc,
        panel.id,
        panel.pattern,
        panel.patternColor,
        panel.patternScale,
        panel.patternAngle,
      );
      continue;
    }
    if (panel.isGradient) {
      applyGradient(
        svgDoc,
        panel.id,
        panel.color1,
        panel.color2,
        panel.gradientAngle,
        panel.gradientTranslate,
      );
    } else {
      setColorById(svgDoc, panel.id, panel.color1);
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function rasterizeSvgBlobToCanvas(
  blobUrl: string,
  size: number,
): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;
  const img = await loadImage(blobUrl);
  if (!img) return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);
  ctx.translate(0, size);
  ctx.scale(1, -1);
  ctx.drawImage(img, 0, 0, size, size);
  return canvas;
}