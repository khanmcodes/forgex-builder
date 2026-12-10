"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Search,
  Shirt,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import {
  formatModelSubtitle,
  GARMENT_MODELS,
  MODEL_CATEGORIES,
  type GarmentModel,
  type ModelCategory,
} from "./modelCatalog";

type ModelSelectorProps = {
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
  /** Floating pill on the 3D canvas (default). */
  variant?: "preview";
};

export function ModelSelector({
  selectedId,
  onSelect,
  className,
  variant = "preview",
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ModelCategory>("All");
  const [layout, setLayout] = useState<"grid" | "list">("grid");

  const selected = GARMENT_MODELS.find((m) => m.id === selectedId);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GARMENT_MODELS.filter((m) => {
      if (category !== "All" && m.category !== category) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const pick = (id: string) => {
    onSelect(id);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger
        type="button"
        className={cn(
          variant === "preview" &&
            "flex max-w-[min(100%,260px)] items-center gap-2 rounded-xl border border-bb-border bg-white/90 px-1.5 py-1.5 shadow-lg backdrop-blur-md dark:border-white/10 dark:bg-black/55 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)]",
          open &&
            variant === "preview" &&
            "border-bb-border bg-white dark:border-white/20 dark:bg-black/55",
          className,
        )}
        aria-label="Select garment model"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black/[0.04] dark:bg-white/[0.08]">
          <Shirt
            className="h-[18px] w-[18px] text-bb-muted dark:text-white/70"
            strokeWidth={1.6}
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left leading-none">
          <span className="w-full truncate text-[11px] font-bold tracking-[0.06em] text-bb-text dark:text-white/90">
            {selected?.name ?? "T-SHIRT FLAT"}
          </span>
          <span className="w-full truncate text-[11px] font-normal text-bb-muted dark:text-white/75">
            {formatModelSubtitle(selected)}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "ml-1 h-4 w-4 shrink-0 text-bb-muted transition-transform dark:text-white/45",
            open && "rotate-180",
          )}
          strokeWidth={2}
        />
      </PopoverTrigger>

      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={10}
        className="!gap-0 flex max-h-[min(560px,82vh)] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border-bb-border bg-bb-panel p-0 shadow-2xl ring-bb-border"
      >
        <div className="shrink-0 border-b border-bb-border px-4 pb-3 pt-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-semibold text-bb-text">Models</h3>
              <span className="rounded-md border border-bb-border bg-bb-surface px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-bb-muted">
                {GARMENT_MODELS.length}
              </span>
            </div>
            <div className="flex items-center gap-0.5 rounded-lg border border-bb-border bg-bb-surface p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setLayout("grid")}
                className={cn(
                  "rounded-md p-1.5",
                  layout === "grid"
                    ? "bg-bb-accent text-white"
                    : "text-bb-muted hover:text-bb-text",
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setLayout("list")}
                className={cn(
                  "rounded-md p-1.5",
                  layout === "list"
                    ? "bg-bb-accent text-white"
                    : "text-bb-muted hover:text-bb-text",
                )}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
          <ModelSearch value={query} onChange={setQuery} />
          <ModelCategoryFilters
            category={category}
            onCategoryChange={setCategory}
          />
        </div>

        <div
          className={cn(
            "bb-scrollbar min-h-0 shrink overflow-y-auto overflow-x-hidden px-3 py-3",
            layout === "grid" ? "max-h-[380px]" : "max-h-[min(360px,45vh)]",
          )}
        >
          <ModelCardGrid layout={layout}>
            {filtered.map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                selected={model.id === selectedId}
                layout={layout}
                onPick={() => pick(model.id)}
              />
            ))}
          </ModelCardGrid>
        </div>

        <div className="shrink-0 border-t border-bb-border px-4 py-2.5 text-[12px] text-bb-muted">
          {filtered.length === GARMENT_MODELS.length
            ? `${GARMENT_MODELS.length} models`
            : `${filtered.length} of ${GARMENT_MODELS.length} models`}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ModelCardGrid({
  layout,
  children,
}: {
  layout: "grid" | "list";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        layout === "grid"
          ? "grid grid-cols-2 gap-2.5"
          : "flex flex-col gap-2",
      )}
    >
      {children}
    </div>
  );
}

function ModelSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="relative mb-3">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bb-muted" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search models"
        className="h-10 border-bb-border bg-bb-surface pl-9 text-[13px] placeholder:text-bb-muted-dim"
      />
    </div>
  );
}

function ModelCategoryFilters({
  category,
  onCategoryChange,
}: {
  category: ModelCategory;
  onCategoryChange: (c: ModelCategory) => void;
}) {
  return (
    <div className="flex flex-wrap gap-x-1.5 gap-y-1">
      {MODEL_CATEGORIES.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onCategoryChange(c)}
          className={cn(
            "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
            category === c
              ? "border-bb-accent/40 bg-bb-accent-muted text-white"
              : "border-bb-border bg-bb-surface text-bb-muted hover:text-bb-text",
          )}
        >
          {c}
        </button>
      ))}
    </div>
  );
}

function ModelCard({
  model,
  selected,
  layout,
  onPick,
}: {
  model: GarmentModel;
  selected: boolean;
  layout: "grid" | "list";
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(
        "relative overflow-hidden rounded-xl border text-left transition-colors",
        layout === "list" ? "flex w-full gap-3 p-2" : "flex w-full min-w-0 flex-col",
        selected
          ? "border-bb-accent ring-1 ring-bb-accent/50"
          : "border-bb-border hover:border-bb-muted-dim",
      )}
    >
      <div
        className={cn(
          "relative shrink-0 overflow-hidden",
          layout === "list"
            ? "h-[72px] w-[88px] rounded-lg"
            : "h-[112px] w-full rounded-t-[10px]",
        )}
      >
        <ModelPreview />
        {selected && (
          <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-bb-accent text-white shadow-md">
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
        )}
        <span
          className={cn(
            "absolute right-2 top-2 rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide",
            model.tier === "FREE"
              ? "bg-bb-accent/90 text-white"
              : "border border-bb-border bg-bb-panel/90 text-bb-text",
          )}
        >
          {model.tier}
        </span>
      </div>
      <ModelCardLabels model={model} layout={layout} />
    </button>
  );
}

function ModelCardLabels({
  model,
  layout,
}: {
  model: GarmentModel;
  layout: "grid" | "list";
}) {
  return (
    <div className={cn("min-w-0", layout === "grid" ? "px-2.5 pb-2.5 pt-2" : "py-1 pr-2")}>
      <p className="truncate text-[11px] font-bold tracking-wide text-bb-text">
        {model.name}
      </p>
      <p className="truncate text-[10px] font-medium uppercase tracking-wider text-bb-muted">
        {model.subtitle}
      </p>
    </div>
  );
}

function ModelPreview() {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{
        background:
          "radial-gradient(ellipse 80% 70% at 50% 40%, #52565c 0%, #3a3d42 52%, #2a2c30 100%)",
      }}
    >
      <svg viewBox="0 0 120 140" className="h-[70%] w-[55%] drop-shadow-lg" aria-hidden>
        <path
          d="M36 42 L18 58 L24 118 L96 118 L102 58 L84 42 L72 32 Q60 22 48 32 Z"
          fill="#f8f8f6"
          stroke="#e2e2de"
          strokeWidth="1.2"
        />
        <ellipse cx="60" cy="38" rx="14" ry="6" fill="#f0f0ee" />
      </svg>
    </div>
  );
}