"use client";

import { IMAGE_TYPES, IMAGE_LIMIT_MB, IMAGE_START_MM, PNG_PIXELS_PER_MM } from "@/lib/designDocument";
import { useRef, useState } from "react";
import { ImagePlus, Plus } from "lucide-react";
import { useEditorDesign } from "../EditorDesignContext";
import { requestPatternTool } from "../sewing-pattern/patternToolBridge";
import { PATTERN_PIECES } from "../sewing-pattern/patternData";
import { SidebarSelect } from "./ui/SidebarControls";

export function ArtworkSection({ tool }: { tool: "text" | "image" }) {
  const { addTextLayer, importImageFile, activePieceId, setActivePieceId } = useEditorDesign();
  const [text, setText] = useState("Your text");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isText = tool === "text";
  const targetPiece = isText && activePieceId === "neck-rib" ? "front" : activePieceId;

  function addArtwork() {
    if (!text.trim()) return;
    addTextLayer({ pieceId: targetPiece, text });
    requestPatternTool("select");
  }

  return (
    <section className="space-y-3">
      <label className="flex flex-col gap-1.5 text-xs text-bb-muted">
        Add to
        <SidebarSelect className="max-w-none" value={targetPiece}
          onChange={value => setActivePieceId(value as typeof activePieceId)}>
          {PATTERN_PIECES.filter(piece => !isText || piece.id !== "neck-rib").map(piece => <option key={piece.id} value={piece.id}>{piece.label}</option>)}
        </SidebarSelect>
      </label>
      <input
        hidden
        ref={fileRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        onChange={async event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file && await importImageFile(file)) requestPatternTool("select");
        }}
      />
      {isText ? (
        <label className="flex flex-col gap-1.5 text-xs text-bb-muted">Text
          <input aria-label="New text" value={text} onChange={event => setText(event.target.value)}
            className="h-10 w-full rounded-md border border-bb-border bg-bb-surface px-3 text-sm text-bb-text" />
        </label>
      ) : (
        <button type="button" onClick={() => fileRef.current?.click()}
          onDragOver={event => { event.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={async event => {
            event.preventDefault();
            setDragOver(false);
            const file = event.dataTransfer.files[0];
            if (file && await importImageFile(file)) requestPatternTool("select");
          }}
          className={`bb-button flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm ${dragOver ? "border-bb-accent bg-bb-surface-raised" : "border-bb-border bg-bb-surface"}`}>
          <ImagePlus size={24} />
          <span>Drop your image here</span>
          <span className="text-xs text-bb-muted">Browse files</span>
        </button>
      )}
      {!isText && <p className="text-xs leading-relaxed text-bb-muted">Max {IMAGE_LIMIT_MB} MB · SVG or {IMAGE_START_MM * PNG_PIXELS_PER_MM}+ px recommended.</p>}
      {isText && <button type="button" disabled={!text.trim()} onClick={addArtwork}
        className="bb-button bb-primary flex min-h-10 w-full items-center justify-center gap-2 text-[13px]">
        <Plus size={17} aria-hidden /> Add text
      </button>}
    </section>
  );
}
