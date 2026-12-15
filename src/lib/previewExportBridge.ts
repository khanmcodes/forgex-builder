export type PreviewExportApi = {
  capturePng: () => Promise<Blob | null>;
  /**
   * Records the WebGL canvas; caller handles countdown UI. Does not enable auto-rotate.
   */
  captureTurntableVideo: (
    durationMs: number,
    onTick?: (secondsRemaining: number) => void,
  ) => Promise<Blob | null>;
};

let api: PreviewExportApi | null = null;

export function registerPreviewExport(next: PreviewExportApi | null) {
  api = next;
}

export function getPreviewExport(): PreviewExportApi | null {
  return api;
}