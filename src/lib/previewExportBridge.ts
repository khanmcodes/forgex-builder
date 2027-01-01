export type PreviewExportApi = {
  capturePng: () => Promise<Blob | null>;
  /**
   * Records the WebGL canvas; caller handles countdown UI. Does not enable auto-rotate.
   */
  captureTurntableVideo: (
    durationMs: number,
    mimeType: string,
    onTick?: (secondsRemaining: number) => void,
  ) => Promise<Blob | null>;
};

let api: PreviewExportApi | null = null;
let status: "loading" | "ready" | "unavailable" = "loading";
const listeners = new Set<() => void>();
export function subscribePreviewStatus(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function getPreviewStatus() { return status; }
export function getServerPreviewStatus(): typeof status { return "loading"; }
export function setPreviewUnavailable(unavailable: boolean) {
  status = unavailable ? "unavailable" : "loading";
  if (unavailable) api = null;
  listeners.forEach(listener => listener());
}

export function registerPreviewExport(next: PreviewExportApi | null) {
  api = next;
  if (status !== "unavailable" || next) status = next ? "ready" : "loading";
  listeners.forEach(listener => listener());
}

export function getPreviewExport(): PreviewExportApi | null {
  return api;
}