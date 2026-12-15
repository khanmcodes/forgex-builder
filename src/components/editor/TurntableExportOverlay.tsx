"use client";

import type { TurntableExportOverlayState } from "@/lib/export/turntableExport";

export function TurntableExportOverlay({
  state,
}: {
  state: TurntableExportOverlayState | null;
}) {
  if (!state) return null;

  const { phase, secondsLeft, recordDurationSec } = state;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-[1px]"
      aria-live="polite"
      role="status"
    >
      <div className="mx-4 max-w-md text-center text-white">
        {phase === "countdown" && (
          <>
            <p className="text-[13px] leading-relaxed text-white/90">
              A{" "}
              <span className="font-semibold text-white">
                {recordDurationSec}-second
              </span>{" "}
              video of the 3D preview will be recorded. After the countdown you
              can drag to rotate and frame the garment—the canvas stays
              interactive while recording.
            </p>
            <p
              className="mt-6 text-[72px] font-semibold leading-none tabular-nums"
              aria-label={`${secondsLeft} seconds until recording`}
            >
              {secondsLeft}
            </p>
            <p className="mt-3 text-[12px] uppercase tracking-widest text-white/70">
              Starting soon
            </p>
          </>
        )}
        {phase === "recording" && (
          <>
            <div className="mb-3 flex items-center justify-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-wide">
                Recording
              </span>
            </div>
            <p className="text-[40px] font-semibold tabular-nums leading-none">
              {secondsLeft}
            </p>
            <p className="mt-3 text-[13px] text-white/85">
              Interact with the 3D preview now—orbit, zoom, and frame your shot.
            </p>
          </>
        )}
      </div>
    </div>
  );
}