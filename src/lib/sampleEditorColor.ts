import { getPreviewExport } from "./previewExportBridge";
import { rgbToHex } from "./color";

async function captureSurface(surface: Element) {
  // WebGL can discard the previous frame. Capture a freshly rendered one.
  const blob = surface instanceof HTMLCanvasElement
    ? await getPreviewExport()?.capturePng()
    : new Blob([new XMLSerializer().serializeToString(surface)], { type: "image/svg+xml" });
  if (!blob) return null;
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0);
    return context;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

// Keep one snapshot per visible surface for the duration of a single pick.
export function createEditorSampler() {
  const snapshots = new Map<Element, ReturnType<typeof captureSurface>>();
  return async (x: number, y: number, lens: HTMLCanvasElement | null) => {
    const surfaces = document.querySelectorAll('canvas[data-engine], svg[aria-label="Sewing pattern pieces"]');
    for (const surface of surfaces) {
      const rect = surface.getBoundingClientRect();
      if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) continue;
      let snapshot = snapshots.get(surface);
      if (!snapshot) {
        snapshot = captureSurface(surface);
        snapshots.set(surface, snapshot);
      }
      const context = await snapshot;
      if (!context) continue;
      const sx = Math.floor((x - rect.left) * context.canvas.width / rect.width);
      const sy = Math.floor((y - rect.top) * context.canvas.height / rect.height);
      const [r, g, b, alpha] = context.getImageData(sx, sy, 1, 1).data;
      if (!alpha) continue;
      const zoom = lens?.getContext("2d");
      if (zoom) {
        const radius = Math.floor(zoom.canvas.width / 2);
        zoom.clearRect(0, 0, zoom.canvas.width, zoom.canvas.height);
        zoom.drawImage(context.canvas, radius - sx, radius - sy);
      }
      return rgbToHex({ r, g, b });
    }
    return null;
  };
}
