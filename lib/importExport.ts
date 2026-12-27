import { sha256Hex, newLocalId } from "./hash";
import { CardValidationError, validateCardPackage } from "./validateCard";
import type { CardEntry, CardPackage, LocalCardRecord, Provenance } from "./types/card";
import { clonePackage, isExportable, originInfo } from "./library";

export function serializeCardPackage(pkg: CardPackage): string {
  return JSON.stringify(pkg, null, 2);
}

export function exportFileName(pkg: CardPackage): string {
  const base =
    pkg.id
      .trim()
      .replace(/[^a-z0-9._-]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "simtok-card";
  return `${base}.simtok.json`;
}

/** Only a CardPackage is exported; local ids, seen/saved/trusted and API keys are never fields. */
export function prepareExport(pkg: CardPackage): CardPackage {
  if (!isExportable(pkg)) {
    throw new CardValidationError("这张卡的许可设置为不可导出（meta.exportable=false）。");
  }
  return validateCardPackage(clonePackage(pkg));
}

export function parseCardPackageJson(text: string): CardPackage {
  if (new TextEncoder().encode(text).length > 1024 * 1024) {
    throw new CardValidationError("文件超过 1 MB 的卡片包上限。");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new CardValidationError("文件不是有效的 JSON。", [], "读取文件");
  }
  return validateCardPackage(parsed);
}

export async function cardContentHash(pkg: CardPackage): Promise<string> {
  return sha256Hex(JSON.stringify(pkg));
}

export interface CreateLocalOptions {
  sourceName?: string;
  adaptedFrom?: string;
  sourceId?: string;
  localId?: string;
  trusted?: boolean;
}

export function createLocalRecord(
  pkg: CardPackage,
  origin: LocalCardRecord["origin"],
  options: CreateLocalOptions = {},
): LocalCardRecord {
  const now = Date.now();
  return {
    localId: options.localId ?? newLocalId(),
    packageId: pkg.id,
    pkg,
    origin,
    trusted: options.trusted ?? false,
    sourceName: options.sourceName,
    adaptedFrom: options.adaptedFrom,
    sourceId: options.sourceId,
    importedAt: now,
    updatedAt: now,
  };
}

export function replaceLocalRecord(
  existing: LocalCardRecord,
  pkg: CardPackage,
  sourceName?: string,
): LocalCardRecord {
  const now = Date.now();
  return {
    ...existing,
    packageId: pkg.id,
    pkg,
    origin: "imported",
    trusted: false,
    sourceName: sourceName ?? existing.sourceName,
    importedAt: existing.importedAt,
    updatedAt: now,
  };
}

export function adaptedFromLabel(entry: Pick<CardEntry, "pkg">): string {
  const author = entry.pkg.meta.author?.name?.trim();
  return author ? `${entry.pkg.title} · ${author}` : entry.pkg.title;
}

/**
 * Copy a builtin/imported/local card into "my cards". Official review marks
 * are stripped; the original author/license/adaptation note are kept.
 */
export function makeAdaptedCopy(
  entry: CardEntry,
  origin: LocalCardRecord["origin"] = "created",
): LocalCardRecord {
  const pkg = clonePackage(entry.pkg);
  if (pkg.meta) {
    delete pkg.meta.reviewedBy;
    delete pkg.meta.reviewedAt;
    pkg.meta.updatedAt = Date.now();
  }
  // If the source was an imported AI card, keep that transparency note.
  return createLocalRecord(pkg, origin, {
    adaptedFrom: adaptedFromLabel(entry),
    sourceName: entry.sourceName,
    sourceId: entry.localId,
  });
}

export type ImportClassification =
  | { kind: "new" }
  | { kind: "same-content"; existing: LocalCardRecord }
  | { kind: "conflict"; existing: LocalCardRecord };

export async function classifyImport(
  pkg: CardPackage,
  candidates: LocalCardRecord[],
): Promise<ImportClassification> {
  const sameId = candidates.filter((record) => record.packageId === pkg.id);
  if (sameId.length === 0) return { kind: "new" };
  const newHash = await cardContentHash(pkg);
  for (const existing of sameId) {
    if ((await cardContentHash(existing.pkg)) === newHash) {
      return { kind: "same-content", existing };
    }
  }
  return { kind: "conflict", existing: sameId[0] };
}

export interface ImportPreviewInfo {
  title: string;
  author: string;
  license: string;
  aiGenerated: boolean;
  aiProvider?: string;
  origin: Provenance;
  sizeKb: number;
  reviewedBy?: string;
  note: string;
}

export function describeImport(pkg: CardPackage, fileName?: string): ImportPreviewInfo {
  const info = originInfo("imported");
  const sizeKb = new TextEncoder().encode(JSON.stringify(pkg)).length / 1024;
  return {
    title: pkg.title,
    author: pkg.meta.author?.name?.trim() || "未注明",
    license: pkg.meta.license?.trim() || "未声明",
    aiGenerated: pkg.meta.ai?.generated === true,
    aiProvider: pkg.meta.ai?.provider,
    origin: "imported",
    sizeKb: Math.round(sizeKb * 10) / 10,
    reviewedBy: pkg.meta.reviewedBy,
    note: fileName ? `来自文件 ${fileName}。${info.detail}` : info.detail,
  };
}
