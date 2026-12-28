"use client";

import { SidebarSlider } from "./sidebar/ui/SidebarControls";
import { StrokeLineJoinRound, X } from "lucide-react";
import type { ImagePrintLayer } from "@/lib/designDocument";
import { useEditorDesign } from "./EditorDesignContext";

export function ImageCornerControl({ layer, onClose }: {
  layer: ImagePrintLayer;
  onClose?: () => void;
}) {
  const { updateLayer } = useEditorDesign();
  return (
    <SidebarSlider
      icon={StrokeLineJoinRound}
      label="Corner radius"
      min={0}
      max={50}
      step={1}
      value={layer.cornerRadius ?? 0}
      format={v => `${v}%`}
      onChange={(cornerRadius, recordHistory) => updateLayer(layer.id, { cornerRadius }, recordHistory)}
      action={onClose && (
        <button type="button" aria-label="Close corner settings" onClick={onClose}
          className="grid size-5 place-items-center rounded-full hover:bg-white/15">
          <X size={14} />
        </button>
      )}
    />
  );
}
