"use client";

import Image from "next/image";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check, ChevronDown, Moon, Redo2, Save, Sun, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { ViewMode } from "./EditorWorkspace";
import { ExportMenu } from "./ExportMenu";
import { AVAILABLE_MODELS, formatModelSubtitle } from "./modelCatalog";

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
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const model = AVAILABLE_MODELS.find(option => option.id === selectedModelId) ?? AVAILABLE_MODELS[0];
  const { theme, toggleTheme } = useTheme();

  return (
    <header data-keep-layer-selection className="bb-editor-header flex h-14 shrink-0 items-center justify-between gap-4 border-b border-bb-border bg-bb-panel px-4">
      <div className="bb-brand flex min-w-0 items-center gap-4">
        <div className="flex items-center gap-2.5">
          <ForgexLogo />
        </div>
        <Popover open={modelMenuOpen} onOpenChange={setModelMenuOpen} modal={false}>
          <PopoverTrigger
            type="button"
            aria-label="Garment model"
            disabled={exportBusy}
            className="bb-button flex shrink-0 items-center gap-1.5 rounded-lg p-1 text-left min-[900px]:p-1.5"
          >
            <Image src={model.preview} width={28} height={28} alt="" unoptimized
              className="size-6 shrink-0 rounded bg-bb-surface-raised min-[900px]:hidden" />
            <span className="bb-model-info hidden min-w-0 flex-col leading-tight sm:flex">
              <span className="truncate text-[13px] font-semibold tracking-wide text-bb-text">{model.name}</span>
              <span className="truncate text-xs font-medium uppercase tracking-wider text-bb-muted">
                {formatModelSubtitle(model)}
              </span>
            </span>
            <ChevronDown size={14} className={cn("shrink-0 text-bb-muted transition-transform", modelMenuOpen && "rotate-180")} />
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={8} aria-label="Choose garment model" data-keep-layer-selection
            className="w-[min(264px,calc(100vw-1rem))] max-h-[var(--available-height)] gap-1 overflow-y-auto rounded-xl bg-bb-panel p-1.5 shadow-xl ring-bb-border">
            {AVAILABLE_MODELS.map(option => {
              const selected = option.id === selectedModelId;
              return (
                <button key={option.id} type="button" aria-pressed={selected}
                  onClick={() => {
                    setModelMenuOpen(false);
                    if (!selected) onModelChange(option.id);
                  }}
                  className="bb-button flex w-full items-center gap-3 rounded-lg p-2 text-left">
                  <Image src={option.preview} width={56} height={56} alt="" unoptimized
                    className="size-14 shrink-0 rounded-lg bg-bb-surface-raised object-contain p-1" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[13px] font-semibold text-bb-text">{option.name}</span>
                    <span className="text-xs text-bb-muted">{formatModelSubtitle(option)}</span>
                  </span>
                  {selected && <Check size={16} className="shrink-0 text-bb-accent" />}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>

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
