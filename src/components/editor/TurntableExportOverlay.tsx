"use client";

import type { TurntableExportOverlayState } from "@/lib/export/turntableExport";

export function TurntableExportOverlay({ state }: { state: TurntableExportOverlayState | null }) {
  if (!state) return null;
  const progress = Math.round(100 * (1 - state.secondsLeft / state.recordDurationSec));
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60" role="status" aria-live="polite">
      <div className="mx-4 w-72 rounded-xl bg-bb-panel p-5 text-bb-text shadow-xl">
        <p className="mb-3 font-semibold">Recording 360° video</p>
        <div role="progressbar" aria-label="Video export" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}
          className="h-2 overflow-hidden rounded-full bg-bb-surface">
          <div className="h-full rounded-full bg-bb-accent transition-[width]" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-xs text-bb-muted">{progress}%</p>
      </div>
    </div>
  );
}
