export const SIM_CATEGORIES = [
  { id: "probability", label: "概率统计", shortLabel: "概率", accent: "#ffbf5b", accent2: "#ff8a5b" },
  { id: "math", label: "数学", shortLabel: "数学", accent: "#65d8ff", accent2: "#3aa0ff" },
  { id: "cs", label: "编程", shortLabel: "编程", accent: "#73e6a5", accent2: "#2fa88d" },
  { id: "physics", label: "物理", shortLabel: "物理", accent: "#b39bff", accent2: "#7c6cff" },
] as const;

export type SimCategory = (typeof SIM_CATEGORIES)[number]["id"];

export interface SimPrediction {
  question: string;
  /** 2–4 options */
  options: string[];
  answerIndex: number;
}

export interface SimSource {
  title: string;
  url?: string;
}

export interface SimExplanation {
  /** One-sentence aha */
  headline: string;
  /** Markdown, sanitized before rendering */
  body: string;
  takeaway: string;
  tryThis?: string;
  sources: SimSource[];
}

export interface CardMeta {
  author?: { name?: string; contact?: string };
  license?: string;
  ai?: { generated: boolean; provider?: string; model?: string };
  /** Meaningful only for bundled, reviewed cards. Never grants trust to imports. */
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: number;
  updatedAt?: number;
  /** Default true. false hides export in the UI. */
  exportable?: boolean;
}

export interface CardPackage {
  schema: "simtok.card";
  schemaVersion: 1;
  /** Package identity. Local card records have a separate localId. */
  id: string;
  version: number;
  title: string;
  subtitle: string;
  category: SimCategory;
  tags: string[];
  difficulty: 1 | 2 | 3;
  estimatedMinutes: 1 | 2 | 3;
  prompt?: string;
  prediction?: SimPrediction;
  explanation: SimExplanation;
  stage: {
    runtime: "html-v1";
    html: string;
  };
  meta: CardMeta;
}

/** Provenance is assigned by the app from where the card came from — never read from the package. */
export type Provenance = "builtin" | "imported" | "created" | "ai";

export interface LocalCardRecord {
  /** Local uuid; used for keys/conflicts. */
  localId: string;
  /** CardPackage.id */
  packageId: string;
  pkg: CardPackage;
  origin: "imported" | "created" | "ai";
  /** User cards must be explicitly run once before the flag becomes true. */
  trusted: boolean;
  sourceName?: string;
  /** Original local id when a conflicting import is saved under a new local id. Not exported. */
  sourceId?: string;
  /** Display-only note, e.g. "改编自 贝叶斯诊断". Not exported. */
  adaptedFrom?: string;
  importedAt: number;
  updatedAt: number;
}

export interface CardEntry {
  key: string;
  pkg: CardPackage;
  origin: Provenance;
  trusted: boolean;
  localId?: string;
  sourceName?: string;
  adaptedFrom?: string;
}

export function cardKeyForBuiltin(packageId: string): string {
  return `builtin:${packageId}`;
}

export function cardKeyForLocal(localId: string): string {
  return `local:${localId}`;
}

export function categoryMeta(category: SimCategory) {
  return SIM_CATEGORIES.find((item) => item.id === category) ?? SIM_CATEGORIES[0];
}

export function isLocalOrigin(origin: Provenance): origin is LocalCardRecord["origin"] {
  return origin === "imported" || origin === "created" || origin === "ai";
}

export function isSimCategory(value: unknown): value is SimCategory {
  return SIM_CATEGORIES.some((item) => item.id === value);
}
