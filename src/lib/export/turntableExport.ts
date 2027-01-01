export const TURNTABLE_RECORD_SECONDS = 5;

export const videoFormats = [
  { id: "mp4", mime: "video/mp4", label: "MP4", bitrate: 3_000_000 },
] as const;

export function supportsVideoFormat(mime: string) {
  return typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" &&
    !!HTMLCanvasElement.prototype.captureStream && MediaRecorder.isTypeSupported(mime);
}

export type TurntableExportOverlayState = {
  phase: "recording";
  secondsLeft: number;
  recordDurationSec: number;
};
