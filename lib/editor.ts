import { newLocalId } from "./hash";
import type { CardMeta, CardPackage, SimCategory, SimSource } from "./types/card";
import { validateCardPackage } from "./validateCard";

export interface EditorForm {
  title: string;
  subtitle: string;
  category: SimCategory;
  tags: string;
  difficulty: "1" | "2" | "3";
  estimatedMinutes: "1" | "2" | "3";
  prompt: string;
  hasPrediction: boolean;
  predictionQuestion: string;
  predictionOptions: string;
  predictionAnswer: string;
  headline: string;
  body: string;
  takeaway: string;
  tryThis: string;
  sources: string;
  authorName: string;
  authorContact: string;
  license: string;
  html: string;
}

export const DEFAULT_HTML_PLACEHOLDER = "";

export function emptyEditorForm(category: SimCategory = "probability"): EditorForm {
  return {
    title: "",
    subtitle: "",
    category,
    tags: "",
    difficulty: "2",
    estimatedMinutes: "2",
    prompt: "",
    hasPrediction: false,
    predictionQuestion: "",
    predictionOptions: "",
    predictionAnswer: "0",
    headline: "",
    body: "",
    takeaway: "",
    tryThis: "",
    sources: "",
    authorName: "",
    authorContact: "",
    license: "",
    html: "",
  };
}

export function formFromPackage(pkg: CardPackage): EditorForm {
  return {
    title: pkg.title,
    subtitle: pkg.subtitle,
    category: pkg.category,
    tags: pkg.tags.join(", "),
    difficulty: String(pkg.difficulty) as EditorForm["difficulty"],
    estimatedMinutes: String(pkg.estimatedMinutes) as EditorForm["estimatedMinutes"],
    prompt: pkg.prompt ?? "",
    hasPrediction: Boolean(pkg.prediction),
    predictionQuestion: pkg.prediction?.question ?? "",
    predictionOptions: (pkg.prediction?.options ?? []).join("\n"),
    predictionAnswer: String(pkg.prediction?.answerIndex ?? 0),
    headline: pkg.explanation.headline,
    body: pkg.explanation.body,
    takeaway: pkg.explanation.takeaway,
    tryThis: pkg.explanation.tryThis ?? "",
    sources: pkg.explanation.sources
      .map((source) => (source.url ? `${source.title} | ${source.url}` : source.title))
      .join("\n"),
    authorName: pkg.meta.author?.name ?? "",
    authorContact: pkg.meta.author?.contact ?? "",
    license: pkg.meta.license ?? "",
    html: pkg.stage.html,
  };
}

function splitTags(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(/[,，\n]/)) {
    const value = part.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    tags.push(value);
  }
  return tags;
}

function parseSources(raw: string): SimSource[] {
  const sources: SimSource[] = [];
  for (const line of raw.split(/\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const divider = trimmed.indexOf("|");
    const title = (divider >= 0 ? trimmed.slice(0, divider) : trimmed).trim();
    const url = (divider >= 0 ? trimmed.slice(divider + 1) : "").trim();
    if (!title) continue;
    sources.push(url ? { title, url } : { title });
  }
  return sources;
}

function parseOptions(raw: string): string[] {
  return raw
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export interface BuildEditorOptions {
  id: string;
  version: number;
  createdAt: number;
  updatedAt?: number;
  origin: "created" | "ai";
  metaBase?: CardMeta;
}

/**
 * Convert the form into a validated CardPackage. Throws CardValidationError with
 * clear field messages. Bookkeeping fields are owned by the app, not the form.
 */
export function buildEditorPackage(form: EditorForm, options: BuildEditorOptions): CardPackage {
  const tags = splitTags(form.tags);
  const sources = parseSources(form.sources);
  const optionsList = parseOptions(form.predictionOptions);
  const answerIndex = Number.parseInt(form.predictionAnswer, 10);

  const authorName = form.authorName.trim();
  const authorContact = form.authorContact.trim();
  const license = form.license.trim();

  const meta: CardMeta = {
    createdAt: options.createdAt,
    updatedAt: options.updatedAt,
    exportable: options.metaBase?.exportable ?? true,
  };
  if (authorName || authorContact) {
    meta.author = {
      ...(authorName ? { name: authorName } : {}),
      ...(authorContact ? { contact: authorContact } : {}),
    };
  }
  if (license) meta.license = license;

  const baseAi = options.metaBase?.ai;
  if (options.origin === "ai") {
    meta.ai = {
      ...(baseAi && baseAi.provider ? { provider: baseAi.provider } : {}),
      ...(baseAi && baseAi.model ? { model: baseAi.model } : {}),
      generated: true,
    };
  } else if (baseAi) {
    // Preserve transparency when adapting an AI-generated card as "my card".
    meta.ai = { ...baseAi };
  }

  const candidate: CardPackage = {
    schema: "simtok.card",
    schemaVersion: 1,
    id: options.id,
    version: Math.max(1, Math.floor(options.version)),
    title: form.title,
    subtitle: form.subtitle,
    category: form.category,
    tags,
    difficulty: Number(form.difficulty) as CardPackage["difficulty"],
    estimatedMinutes: Number(form.estimatedMinutes) as CardPackage["estimatedMinutes"],
    ...(form.prompt.trim() ? { prompt: form.prompt.trim() } : {}),
    ...(form.hasPrediction
      ? {
          prediction: {
            question: form.predictionQuestion,
            options: optionsList,
            answerIndex: Number.isFinite(answerIndex) ? answerIndex : 0,
          },
        }
      : {}),
    explanation: {
      headline: form.headline,
      body: form.body,
      takeaway: form.takeaway,
      ...(form.tryThis.trim() ? { tryThis: form.tryThis.trim() } : {}),
      sources,
    },
    stage: { runtime: "html-v1", html: form.html },
    meta,
  };

  return validateCardPackage(candidate);
}

export function newMinePackageId(): string {
  return "simtok.mine." + newLocalId();
}

export function newAiPackageId(): string {
  return "simtok.ai." + newLocalId();
}
