"use client";

import Image from "next/image";
import { Moon, Redo2, Save, Sun, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { ViewMode } from "./EditorWorkspace";
import { ExportMenu } from "./ExportMenu";
import { formatModelSubtitle, getModelById } from "./modelCatalog";

type TopHeaderProps = {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  selectedModelId: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave?: () => void;
  saveDisabled?: boolean;
  onExport: (exportId: string) => void;
};

const viewModes: { id: ViewMode; label: string }[] = [
  { id: "sewing", label: "Sewing pattern" },
  { id: "split", label: "Split" },
  { id: "3d", label: "3D" },
];

export function TopHeader({
  viewMode,
  onViewModeChange,
  selectedModelId,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  saveDisabled = false,
  onExport,
}: TopHeaderProps) {
  const model = getModelById(selectedModelId);
  const { theme, toggleTheme } = useTheme();

  return (
    <header data-keep-layer-selection className="bb-editor-header flex h-14 shrink-0 items-center justify-between gap-4 border-b border-bb-border bg-bb-panel px-4">
      <div className="bb-brand flex min-w-0 items-center gap-4">
        <div className="flex items-center gap-2.5">
          <ForgexLogo />
        </div>
        <div className="bb-model-info hidden min-w-0 flex-col leading-tight sm:flex">
          <span className="truncate text-[13px] font-semibold tracking-wide text-bb-text">
            {model?.name ?? "T-SHIRT FLAT"}
          </span>
          <span className="truncate text-[12px] font-medium uppercase tracking-wider text-bb-muted">
            {formatModelSubtitle(model)}
          </span>
        </div>
      </div>

      <div className="bb-view-modes flex items-center gap-2">
        <p className="sr-only">Layout</p>
        <div
          className="flex gap-0.5 rounded-lg border border-bb-border bg-bb-surface p-0.5"
          role="group"
          aria-label="Workspace layout"
        >
          {viewModes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onViewModeChange(mode.id)}
              aria-pressed={viewMode === mode.id}
              className="bb-button bb-quiet px-3 py-1.5 text-[13px]"
            >
              {mode.id === "sewing" ? (
                <><span className="max-lg:hidden">{mode.label}</span><span className="lg:hidden">Pattern</span></>
              ) : mode.label}
            </button>
          ))}
        </div>

      </div>

      <div className="bb-header-actions flex items-center gap-1.5">
        <button
          type="button"
          className="bb-button bb-quiet grid size-9 place-items-center"
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={toggleTheme}
        >
          {theme === "dark" ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>
        <IconButton label="Undo" disabled={!canUndo} onClick={onUndo}>
          <Undo2 className="h-5 w-5" />
        </IconButton>
        <IconButton label="Redo" disabled={!canRedo} onClick={onRedo}>
          <Redo2 className="h-5 w-5" />
        </IconButton>
        <div className="hidden lg:flex">
          <IconButton
            label={saveDisabled ? "Save (coming soon)" : "Save"}
            disabled={saveDisabled}
            onClick={saveDisabled ? undefined : onSave}
          >
            <Save className="h-5 w-5" />
          </IconButton>
        </div>
        <ExportMenu onExportId={onExport} />
        <button
          type="button"
          className="bb-button bb-surface-button hidden px-3.5 py-2 text-[13px] lg:block"
        >
          Log in
        </button>
      </div>
    </header>
  );
}

function IconButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="bb-button bb-quiet grid size-9 place-items-center"
    >
      {children}
    </button>
  );
}

function ForgexLogo({ className }: { className?: string }) {
  const { theme } = useTheme();
  return (
    <Image
      src={
        theme === "light"
          ? "/forgex-logo-light.png"
          : "/Forgex-Builder-Logo.png"
      }
      alt="Forgex Builder"
      width={168}
      height={36}
      priority
      className={cn("h-11 w-auto max-w-[168px] object-contain object-left", className)}
    />
  );
}