/** Seconds shown on screen before recording starts. */
export const TURNTABLE_COUNTDOWN_SECONDS = 5;

/** Length of the exported turntable clip. */
export const TURNTABLE_RECORD_SECONDS = 8;

export type TurntableExportOverlayPhase = "countdown" | "recording";

export type TurntableExportOverlayState = {
  phase: TurntableExportOverlayPhase;
  secondsLeft: number;
  recordDurationSec: number;
};