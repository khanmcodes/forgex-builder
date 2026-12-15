import type { BackdropLightMode } from "@/lib/previewSceneSettings";

type PreviewBackdropProps = {
  backdropColor: string;
  backdropBrightness: number;
  backdropContrast: number;
  studioBackdrop: boolean;
  backdropLight: BackdropLightMode;
  invertBackdropLight: boolean;
};

export function PreviewBackdrop({
  backdropColor,
  backdropBrightness,
  backdropContrast,
  studioBackdrop,
}: PreviewBackdropProps) {
  return (
    <div
      className="absolute inset-0 z-0"
      style={{
        backgroundColor: backdropColor,
        filter:
          studioBackdrop && (backdropBrightness !== 1 || backdropContrast !== 1)
            ? `brightness(${backdropBrightness}) contrast(${backdropContrast})`
            : undefined,
      }}
      aria-hidden
    />
  );
}