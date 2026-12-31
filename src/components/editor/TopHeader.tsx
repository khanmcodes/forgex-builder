"use client";

import Image from "next/image";
import { ChevronDown, Shirt, Moon, Redo2, Save, Sun, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { ViewMode } from "./EditorWorkspace";
import { ExportMenu } from "./ExportMenu";
import { AVAILABLE_MODELS, formatModelSubtitle, getModelById } from "./modelCatalog";

type TopHeaderProps = {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  selectedModelId: string;
  onModelChange: (id: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave?: () => void;
  saveStatus: "loading" | "saving" | "saved" | "error";
  exportBusy?: boolean;
  visualExportReason?: string;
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
  onModelChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  saveStatus,
  exportBusy,
  visualExportReason,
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
        <label className="relative flex shrink-0 items-center gap-1 rounded-lg p-1 min-[900px]:p-1.5 hover:bg-bb-surface focus-within:ring-2 focus-within:ring-bb-accent">
          <select aria-label="Garment model" value={selectedModelId} disabled={exportBusy}
            onChange={event => onModelChange(event.target.value)}
            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0">
            {AVAILABLE_MODELS.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
          <Shirt size={16} className="min-[900px]:hidden" />
          <div className="bb-model-info hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="truncate text-[13px] font-semibold tracking-wide text-bb-text">
              {model?.name ?? "T-SHIRT FLAT"}
            </span>
            <span className="truncate text-[12px] font-medium uppercase tracking-wider text-bb-muted">
              {formatModelSubtitle(model)}
            </span>
          </div>
          <ChevronDown size={14} className="shrink-0 text-bb-muted" />
        </label>

        <button type="button" onClick={onSave} disabled={saveStatus === "loading"}
          aria-label={saveStatus === "error" ? "Draft could not be saved. Retry saving" : saveStatus === "saved" ? "Saved on this device" : saveStatus === "loading" ? "Restoring draft" : "Saving draft on this device"}
          className="bb-button bb-quiet relative flex items-center justify-center gap-1.5 px-2 py-2 text-xs">
          <Save size={16} />
          <span aria-hidden className={cn("absolute right-1 top-1 size-2 rounded-full sm:hidden", saveStatus === "saved" ? "bg-emerald-500" : saveStatus === "error" ? "bg-bb-accent" : "animate-pulse bg-amber-500")} />
          <span role="status" className="max-sm:sr-only sm:min-w-[100px] sm:whitespace-nowrap sm:text-left">{saveStatus === "saved" ? "Saved on device" : saveStatus === "error" ? "Unsaved · Retry" : saveStatus === "loading" ? "Restoring…" : "Saving…"}</span>
        </button>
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
              className="bb-button bb-segment bb-quiet px-3 py-1.5 text-[13px]"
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
        <IconButton label="Undo" shortcut="Control+Z Meta+Z" disabled={!canUndo} onClick={onUndo}>
          <Undo2 className="h-5 w-5" />
        </IconButton>
        <IconButton label="Redo" shortcut="Control+Shift+Z Meta+Shift+Z" disabled={!canRedo} onClick={onRedo}>
          <Redo2 className="h-5 w-5" />
        </IconButton>
        <ExportMenu onExportId={onExport} busy={exportBusy} visualExportReason={visualExportReason} />
      </div>
    </header>
  );
}

function IconButton({
  children,
  label,
  shortcut,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  shortcut: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      disabled={disabled}
      onClick={onClick}
      className="bb-button bb-quiet grid size-9 place-items-center"
    >
      {children}
    </button>
  );
}

function ForgexLogo({ className }: { className?: string }) {
  return (
    <>
      <Image src="/forgex-logo-light.png" alt="Forgex Builder" width={168} height={36} priority
        className={cn("h-11 w-auto max-w-[168px] object-contain object-left dark:hidden", className)} />
      <Image src="/Forgex-Builder-Logo.png" alt="Forgex Builder" width={168} height={36} priority
        className={cn("hidden h-11 w-auto max-w-[168px] object-contain object-left dark:block", className)} />
    </>
  );
}
