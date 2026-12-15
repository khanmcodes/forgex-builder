export type PreviewExportApi = {
  capturePng: () => Promise<Blob | null>;
  captureTurntableVideo: (
    setView360: (enabled: boolean) => void,
  ) => Promise<Blob | null>;
};

let api: PreviewExportApi | null = null;

export function registerPreviewExport(next: PreviewExportApi | null) {
  api = next;
}

export function getPreviewExport(): PreviewExportApi | null {
  return api;
}