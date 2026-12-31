"use client";

import { ChevronDown } from "lucide-react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";

const Accordion = createContext<{
  active: string | null | undefined;
  select: (title: string | null) => void;
} | null>(null);

export function SidebarAccordion({ children, tab, requested }: { children: ReactNode; tab: string; requested?: { token: number; title: string } }) {
  const [sections, setSections] = useState<Record<string, string | null>>({});
  const [lastRequest, setLastRequest] = useState(0);
  if (requested && requested.token !== lastRequest) {
    setLastRequest(requested.token);
    setSections(old => ({ ...old, color: requested.title }));
  }
  return (
    <Accordion value={{
      active: sections[tab],
      select: title => setSections(old => ({ ...old, [tab]: title })),
    }}>{children}</Accordion>
  );
}

export function SidebarSectionTrigger({ title, expanded, controls, onToggle }: {
  title: string;
  expanded: boolean;
  controls: string;
  onToggle: () => void;
}) {
  return (
    <button type="button" aria-expanded={expanded} aria-controls={controls} onClick={onToggle}
      className="flex min-h-10 w-full items-center justify-between gap-2 py-2 text-left text-sm font-medium text-bb-text transition-opacity hover:opacity-65 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-bb-accent">
      {title}
      <ChevronDown size={14} className={`shrink-0 text-bb-muted transition-transform ${expanded ? "rotate-180" : ""}`} />
    </button>
  );
}

export function SidebarSection({ title, children, open = false, collapsible = true, onExpand }: {
  title: string; children: ReactNode; open?: boolean; collapsible?: boolean; onExpand?: () => void;
}) {
  const accordion = useContext(Accordion);
  const [local, setLocal] = useState(open);
  const id = useId();
  const expanded = accordion ? accordion.active === undefined ? open : accordion.active === title : local;
  if (!collapsible) {
    return (
      <section className="pb-2">
        <h3 className="py-2.5 text-base font-semibold text-bb-text">{title}</h3>
        <div className="space-y-3">{children}</div>
      </section>
    );
  }
  return (
    <section className="border-b border-bb-border last:border-b-0">
      <SidebarSectionTrigger title={title} expanded={expanded} controls={id}
        onToggle={() => {
          if (!expanded) onExpand?.();
          if (accordion) accordion.select(expanded ? null : title);
          else setLocal(!expanded);
        }} />
      <div id={id} aria-hidden={!expanded} inert={!expanded} className="bb-section-reveal" data-open={expanded || undefined}>
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-3 pb-3 pt-1">{children}</div>
        </div>
      </div>
    </section>
  );
}
