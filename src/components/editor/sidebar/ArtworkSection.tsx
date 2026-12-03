import { ImageIcon, Type } from "lucide-react";

export function ArtworkSection() {
  return (
    <section>
      <h3 className="mb-0.5 text-[14px] font-semibold text-bb-text">Artwork</h3>
      <p className="mb-2.5 text-[12px] text-bb-muted">Add an image or text</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="flex items-center justify-center gap-2 rounded-md border border-bb-border bg-bb-surface py-2.5 text-[13px] font-medium text-bb-text hover:bg-bb-surface-raised"
        >
          <ImageIcon className="h-4 w-4 text-bb-muted" strokeWidth={1.75} />
          Image
        </button>
        <button
          type="button"
          className="flex items-center justify-center gap-2 rounded-md border border-bb-border bg-bb-surface py-2.5 text-[13px] font-medium text-bb-text hover:bg-bb-surface-raised"
        >
          <Type className="h-4 w-4 text-bb-muted" strokeWidth={1.75} />
          Text
        </button>
      </div>
    </section>
  );
}