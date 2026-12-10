"use client";

import Image from "next/image";
import {
  ChevronDown,
  Download,
  FolderOpen,
  HelpCircle,
  Languages,
  Moon,
  Redo2,
  Save,
  Sun,
  Undo2,
} from "lucide-react";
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
  onSave: () => void;
  onOpen: () => void;
  onQuickExport: () => void;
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
  onOpen,
  onQuickExport,
}: TopHeaderProps) {
  const model = getModelById(selectedModelId);
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-bb-border bg-bb-panel px-4">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex items-center gap-2.5">
          <ForgexLogo />
        </div>
        <div className="hidden h-6 w-px bg-bb-border md:block" />
        <div className="hidden min-w-0 flex-col leading-tight sm:flex">
          <span className="truncate text-[13px] font-semibold tracking-wide text-bb-text">
            {model?.name ?? "T-SHIRT FLAT"}
          </span>
          <span className="truncate text-[12px] font-medium uppercase tracking-wider text-bb-muted">
            {formatModelSubtitle(model)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ForgexLogo className="sm:hidden" />
        <p className="sr-only">Layout</p>
        <div
          className="flex rounded-md border border-bb-border bg-bb-surface p-0.5"
          role="group"
          aria-label="Workspace layout"
        >
          {viewModes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onViewModeChange(mode.id)}
              className={cn(
                "rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors",
                viewMode === mode.id
                  ? "bg-bb-accent text-white shadow-sm"
                  : "text-bb-muted hover:text-bb-text",
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <div className="hidden h-6 w-px bg-bb-border lg:block" />
        <button
          type="button"
          className="flex rounded-md p-1.5 text-bb-muted hover:bg-bb-surface hover:text-bb-text"
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={toggleTheme}
        >
          {theme === "dark" ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>
        <button
          type="button"
          className="hidden rounded-md p-1.5 text-bb-muted hover:bg-bb-surface hover:text-bb-text lg:flex"
          aria-label="Help"
        >
          <HelpCircle className="h-5 w-5" />
        </button>
        <button
          type="button"
          className="hidden items-center gap-1.5 rounded-md border border-bb-border bg-bb-surface px-2.5 py-1.5 text-[13px] text-bb-muted hover:text-bb-text lg:flex"
        >
          <Languages className="h-4 w-4" />
          EN
          <ChevronDown className="h-4 w-4 opacity-60" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <IconButton label="Undo" disabled={!canUndo} onClick={onUndo}>
          <Undo2 className="h-5 w-5" />
        </IconButton>
        <IconButton label="Redo" disabled={!canRedo} onClick={onRedo}>
          <Redo2 className="h-5 w-5" />
        </IconButton>
        <div className="mx-0.5 hidden h-6 w-px bg-bb-border sm:block" />
        <IconButton label="Save" onClick={onSave}>
          <Save className="h-5 w-5" />
        </IconButton>
        <IconButton label="Open folder" onClick={onOpen}>
          <FolderOpen className="h-5 w-5" />
        </IconButton>
        <IconButton label="Download" onClick={onQuickExport}>
          <Download className="h-5 w-5" />
        </IconButton>
        <div className="mx-0.5 hidden h-6 w-px bg-bb-border md:block" />
        <ExportMenu onExportId={onQuickExport} />
        <button
          type="button"
          className="rounded-md border border-bb-border bg-bb-surface-raised px-3.5 py-2 text-[13px] font-medium text-bb-text hover:bg-bb-surface"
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
      className="rounded-md p-2 text-bb-muted hover:bg-bb-surface hover:text-bb-text disabled:cursor-not-allowed disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function ForgexLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/Forgex-Builder-Logo.png"
      alt="Forgex Builder"
      width={168}
      height={36}
      priority
      className={cn("h-11 w-auto max-w-[168px] object-contain object-left", className)}
    />
  );
}