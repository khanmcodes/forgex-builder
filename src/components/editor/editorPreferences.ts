"use client";

import { useSyncExternalStore } from "react";
import { AVAILABLE_MODELS, DEFAULT_MODEL_ID } from "./modelCatalog";
import type { PatternUnit } from "./sewing-pattern/patternData";

// Preferences belong to the workspace. Garment drafts and their undo stacks
// only store design data. The server always renders the built-in defaults.
function preference<T extends string>(key: string, fallback: T, choices: readonly T[]) {
  const listeners = new Set<() => void>();
  let current: T | undefined;

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }

  function read() {
    if (current !== undefined) return current;
    try {
      const stored = localStorage.getItem(key);
      current = choices.find(choice => choice === stored) ?? fallback;
    } catch {
      current = fallback;
    }
    return current;
  }

  function write(value: T) {
    if (!choices.includes(value)) return;
    current = value;
    try {
      localStorage.setItem(key, value);
    } catch {
      // Still share the preference between tools and models in this session.
    }
    listeners.forEach(notify => notify());
  }

  return function usePreference() {
    const value = useSyncExternalStore(subscribe, read, () => fallback);
    return [value, write] as const;
  };
}

export const useSelectedModel = preference("editor-model", DEFAULT_MODEL_ID, AVAILABLE_MODELS.map(model => model.id));
export const usePatternUnit = preference<PatternUnit>("editor-unit", "cm", ["cm", "mm", "in"]);
