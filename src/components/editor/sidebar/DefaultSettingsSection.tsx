"use client";

import { Bookmark, RotateCcw, SlidersHorizontal } from "lucide-react";

type DefaultSettingsSectionProps = {
  onSave: () => void;
  onRestore: () => void;
  onFactory: () => void;
};

export function DefaultSettingsSection({
  onSave,
  onRestore,
  onFactory,
}: DefaultSettingsSectionProps) {
  return (
    <section className="mt-1 rounded-lg border border-bb-border bg-bb-surface/80 p-3.5">
      <h4 className="mb-2.5 text-[13px] font-semibold text-bb-text">
        Default settings
      </h4>
      <button
        type="button"
        onClick={onRestore}
        className="bb-button bb-surface-button flex w-full items-center justify-center gap-2 py-2.5 text-[13px]"
      >
        <RotateCcw className="h-4 w-4 text-bb-muted" strokeWidth={1.75} />
        Reset to saved defaults
      </button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onSave}
          className="bb-button bb-primary flex flex-col items-center justify-center gap-1.5 px-2 py-2.5 text-center text-[12px] leading-tight"
        >
          <Bookmark className="h-4 w-4" strokeWidth={1.75} />
          Save as default
        </button>
        <button
          type="button"
          onClick={onFactory}
          className="bb-button bb-surface-button flex flex-col items-center justify-center gap-1.5 px-2 py-2.5 text-center text-[12px] leading-tight"
        >
          <SlidersHorizontal className="h-4 w-4 text-bb-muted" strokeWidth={1.75} />
          Restore factory settings
        </button>
      </div>
    </section>
  );
}