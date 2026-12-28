"use client";

import { useRef } from "react";
import { ImageIcon, Type } from "lucide-react";
import { useEditorDesign } from "../EditorDesignContext";
import { requestPatternTool } from "../sewing-pattern/patternToolBridge";

export function ArtworkSection() {
  const { addImageLayer, addTextLayer, activePieceId, selectedLayer } =
    useEditorDesign();
  const fileRef = useRef<HTMLInputElement>(null);
  const selectionLabel =
    selectedLayer?.type === "text"
      ? "«Text»"
      : selectedLayer?.type === "image"
        ? "«Image»"
        : selectedLayer?.type === "shape"
          ? "«Shape»"
          : null;

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        addImageLayer({
          src,
          naturalSize: { w: img.naturalWidth, h: img.naturalHeight },
          name: file.name || "Image",
          pieceId: activePieceId,
        });
        requestPatternTool("select");
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  return (
    <section>
      <h3 className="mb-0.5 text-[14px] font-semibold text-bb-text">Artwork</h3>
      <p className="mb-2.5 text-[12px] leading-snug text-bb-muted">
        {selectionLabel ?? "Add text or an image on the active pattern piece."}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFileChange}
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          data-tooltip="Upload an image to the selected piece"
          onClick={() => fileRef.current?.click()}
          className="flex items-center justify-center gap-2 rounded-md border border-bb-border bg-bb-surface py-2.5 text-[13px] font-medium text-bb-text hover:bg-bb-surface-raised"
        >
          <ImageIcon className="h-4 w-4 text-bb-muted" strokeWidth={1.75} />
          Image
        </button>
        <button
          type="button"
          data-tooltip="Add text to the selected piece"
          onClick={() => {
            addTextLayer({ pieceId: activePieceId });
            requestPatternTool("select");
          }}
          className="flex items-center justify-center gap-2 rounded-md border border-bb-border bg-bb-surface py-2.5 text-[13px] font-medium text-bb-text hover:bg-bb-surface-raised"
        >
          <Type className="h-4 w-4 text-bb-muted" strokeWidth={1.75} />
          Text
        </button>
      </div>
    </section>
  );
}
