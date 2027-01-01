"use client";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import Image from "next/image";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check, ChevronDown, LayoutDashboard, LoaderCircle, FileWarning, RotateCcw, Moon, Redo2, Save, Sun, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { ViewMode } from "./EditorWorkspace";
import { ExportMenu } from "./ExportMenu";
import { AVAILABLE_MODELS, formatModelSubtitle } from "./modelCatalog";

const layouts = [
  { id: "classic", name: "Classic", description: "Tools left, pattern and 3D side by side" },
  { id: "focus", name: "Pattern focus", description: "Layers left, tools right, tap to swap views" },
  { id: "mirror", name: "Right tools", description: "3D left, pattern in the middle" },
  { id: "preview", name: "3D focus", description: "Large 3D view with a pattern inset" },
] as const;

export type WorkspaceLayout = (typeof layouts)[number]["id"];

type TopHeaderProps = {
  layout: WorkspaceLayout;
  onLayoutChange: (layout: WorkspaceLayout) => void;
  onReset: () => void;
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

const draftMessages = {
  loading: "Restoring draft…",
  saving: "Saving on this device…",
  saved: "Saved on this device",
  error: "Draft could not be saved. Retry saving",
};

export function TopHeader({
  layout,
  onLayoutChange,
  onReset,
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
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const model = AVAILABLE_MODELS.find(option => option.id === selectedModelId) ?? AVAILABLE_MODELS[0];
  const { theme, toggleTheme } = useTheme();
  const saving = saveStatus === "loading" || saveStatus === "saving";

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
            aria-description={`Current model: ${model.label}, ${formatModelSubtitle(model)}. Choose another model.`}
            disabled={exportBusy}
            className="bb-model-picker bb-button bb-surface-button flex shrink-0 items-center gap-2 rounded-xl py-1 pl-1 pr-2 text-left"
          >
            <Image src={model.preview} width={36} height={36} alt="" unoptimized
              className="size-8 shrink-0 rounded-lg bg-bb-surface-raised object-contain p-0.5" />
            <span className="bb-model-info flex flex-col items-start">
              <span className="bb-model-label text-[11px] font-medium leading-[14px] text-bb-muted">Model</span>
              <span className="text-[13px] font-semibold leading-4 text-bb-text">{model.label}</span>
            </span>
            <ChevronDown size={15} className={cn("shrink-0 text-bb-muted transition-transform", modelMenuOpen && "rotate-180")} />
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={8} aria-label="Choose garment model" data-keep-layer-selection
            className="w-[min(264px,calc(100vw-1rem))] max-h-[var(--available-height)] gap-1 overflow-y-auto rounded-xl bg-bb-panel p-1.5 shadow-xl ring-bb-border">
            <h2 className="px-2 pt-1.5 pb-1 text-xs font-medium text-bb-muted">Choose a model</h2>
            {AVAILABLE_MODELS.map(option => {
              const selected = option.id === model.id;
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
                    <span className="text-[13px] font-semibold text-bb-text">{option.label}</span>
                    <span className="text-xs text-bb-muted">{formatModelSubtitle(option)}</span>
                  </span>
                  {selected && <Check size={16} className="shrink-0 text-bb-accent" />}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>

        <Popover open={layoutOpen} onOpenChange={setLayoutOpen} modal={false}>
          <PopoverTrigger type="button" aria-label="Choose workspace layout" disabled={exportBusy}
            className="bb-button bb-quiet flex shrink-0 items-center gap-1.5 px-2 py-2 text-[13px]">
            <LayoutDashboard size={17} />
            <span className="max-[1199px]:hidden">Layout</span>
            <ChevronDown size={14} className={cn("text-bb-muted transition-transform", layoutOpen && "rotate-180")} />
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={8} aria-label="Layout options" data-keep-layer-selection
            className="w-[min(304px,calc(100vw-1rem))] max-h-[var(--available-height)] gap-1 overflow-y-auto rounded-xl bg-bb-panel p-1.5 shadow-xl ring-bb-border">
            {layouts.map(option => (
              <button key={option.id} type="button" aria-pressed={layout === option.id}
                className="bb-button flex w-full items-center gap-3 rounded-lg p-2 text-left"
                onClick={() => { setLayoutOpen(false); onLayoutChange(option.id); }}>
                <span aria-hidden className="bb-layout-diagram" data-layout={option.id}>
                  <span /><span /><span />
                </span>
                <span className="flex-1">
                  <span className="block text-[13px] font-semibold text-bb-text">{option.name}</span>
                  <span className="block text-xs leading-4 text-bb-muted">{option.description}</span>
                </span>
                {layout === option.id && <Check size={16} className="text-bb-accent" />}
              </button>
            ))}
          </PopoverContent>
        </Popover>

        <button type="button" onClick={onSave} disabled={saveStatus === "loading"}
          aria-label={draftMessages[saveStatus]} aria-busy={saving}
          className="bb-button bb-quiet grid size-9 shrink-0 place-items-center">
          {saving ? <LoaderCircle aria-hidden size={17} className="motion-safe:animate-spin" />
            : saveStatus === "error" ? <FileWarning aria-hidden size={17} className="text-[var(--bb-danger)]" />
            : <Save aria-hidden size={17} />}
          <span role="status" className="sr-only">{draftMessages[saveStatus]}</span>
        </button>
      </div>

      <div className="bb-view-modes flex items-center gap-2">
        <p className="sr-only">View</p>
        <div
          className="flex gap-0.5 rounded-lg border border-bb-border bg-bb-surface p-0.5"
          role="group"
          aria-label="Workspace view"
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
        <Dialog>
          <DialogTrigger type="button" aria-label="Reset design" disabled={exportBusy || saveStatus === "loading"}
            className="bb-button bb-quiet grid size-9 place-items-center">
            <RotateCcw size={19} />
          </DialogTrigger>
          <DialogContent data-keep-layer-selection showCloseButton={false} className="bg-bb-panel p-5 text-bb-text ring-bb-border">
            <DialogTitle className="text-lg font-semibold">Reset design?</DialogTitle>
            <DialogDescription className="text-sm leading-5 text-bb-muted">
              Both the T-shirt and hoodie will return to their defaults. This removes all edits from both saved drafts, including artwork on individual parts. You can’t undo this.
            </DialogDescription>
            <div className="mt-1 flex justify-end gap-2">
              <DialogClose className="bb-button bb-surface-button px-4 py-2">Cancel</DialogClose>
              <DialogClose className="bb-button bb-primary px-4 py-2" onClick={onReset}>Reset design</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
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
