import { DEFAULT_GARMENT_GLB } from "@/lib/garmentPreview";

export type ModelTier = "FREE" | "BASIC";

export type GarmentModel = {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  tier: ModelTier;
  /** When set, 3D preview loads this GLB from `public/`. */
  glbUrl?: string;
};

export const MODEL_CATEGORIES = [
  "All",
  "T-shirts",
  "Polo",
  "Shirts",
  "Hoodies",
  "Motocross",
] as const;

export type ModelCategory = (typeof MODEL_CATEGORIES)[number];

const seedModels: Omit<GarmentModel, "id">[] = [
  {
    name: "T-SHIRT FLAT",
    subtitle: "MEN'S CREW NECK",
    category: "T-shirts",
    tier: "FREE",
  },
  {
    name: "T-SHIRT DRAPED",
    subtitle: "MEN'S CREW NECK",
    category: "T-shirts",
    tier: "FREE",
  },
  {
    name: "T-SHIRT ON BODY",
    subtitle: "MEN'S CREW NECK",
    category: "T-shirts",
    tier: "BASIC",
  },
  {
    name: "T-SHIRT FLAT",
    subtitle: "WOMEN'S CREW NECK",
    category: "T-shirts",
    tier: "FREE",
  },
  {
    name: "T-SHIRT FLAT",
    subtitle: "MEN'S V-NECK",
    category: "T-shirts",
    tier: "FREE",
  },
  {
    name: "POLO FLAT",
    subtitle: "MEN'S CLASSIC",
    category: "Polo",
    tier: "BASIC",
  },
  {
    name: "OXFORD SHIRT",
    subtitle: "MEN'S BUTTON-DOWN",
    category: "Shirts",
    tier: "BASIC",
  },
  {
    name: "HOODIE FLAT",
    subtitle: "MEN'S PULLOVER",
    category: "Hoodies",
    tier: "BASIC",
  },
  {
    name: "MOTO JERSEY",
    subtitle: "MEN'S RACE FIT",
    category: "Motocross",
    tier: "BASIC",
  },
];

function slugify(name: string, subtitle: string, index: number) {
  return `${name}-${subtitle}-${index}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** 30 catalogue entries for the model picker. */
export const GARMENT_MODELS: GarmentModel[] = Array.from(
  { length: 30 },
  (_, i) => {
    const base = seedModels[i % seedModels.length];
    return {
      id: slugify(base.name, base.subtitle, i),
      ...base,
      ...(i === 0 ? { glbUrl: DEFAULT_GARMENT_GLB } : {}),
    };
  },
);

export const AVAILABLE_MODELS = [
  { ...GARMENT_MODELS[0], label: "T-shirt", preview: "/models/tee-preview.png" },
  { id: "hoodie", label: "Hoodie", preview: "/models/hoodie-preview.png", name: "HOODIE", subtitle: "PULLOVER", category: "Hoodies", tier: "FREE", glbUrl: "/models/hoodie.glb" },
] satisfies (GarmentModel & { label: string; preview: string })[];

export function getGlbUrlForModel(modelId: string): string {
  return getModelById(modelId)?.glbUrl ?? DEFAULT_GARMENT_GLB;
}

export const DEFAULT_MODEL_ID = GARMENT_MODELS[0].id;

export function getModelById(id: string): GarmentModel | undefined {
  return AVAILABLE_MODELS.find(m => m.id === id) ?? GARMENT_MODELS.find((m) => m.id === id);
}

/** Title-case subtitle for header / pills (e.g. Men's Crew neck). */
export function formatModelSubtitle(model: GarmentModel | undefined) {
  if (!model) return "Men's Crew neck";
  const lower = model.subtitle.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}