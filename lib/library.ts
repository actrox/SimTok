import {
  cardKeyForBuiltin,
  cardKeyForLocal,
  type CardEntry,
  type CardPackage,
  type LocalCardRecord,
  type Provenance,
} from "./types/card";

export interface OriginInfo {
  label: string;
  badge: "builtin" | "imported" | "created" | "ai";
  autoRun: boolean;
  untrusted: boolean;
  detail: string;
}

export function originInfo(origin: Provenance): OriginInfo {
  switch (origin) {
    case "builtin":
      return {
        label: "内置卡",
        badge: "builtin",
        autoRun: true,
        untrusted: false,
        detail: "随应用打包。精选实验由 AI 辅助制作，未经过人工学科审核。",
      };
    case "imported":
      return {
        label: "用户卡 · 未审核",
        badge: "imported",
        autoRun: false,
        untrusted: true,
        detail: "来自你选择的文件；应用不托管、不推荐，只在本机运行。",
      };
    case "created":
      return {
        label: "我的卡",
        badge: "created",
        autoRun: false,
        untrusted: true,
        detail: "你自己制作或改编的卡片；内容由你负责。",
      };
    case "ai":
      return {
        label: "AI 生成 · 未审核",
        badge: "ai",
        autoRun: false,
        untrusted: true,
        detail: "由你配置的模型生成；请预览并自查，应用不保证准确性。",
      };
  }
}

export function mergeLibrary(
  builtins: CardPackage[],
  locals: LocalCardRecord[],
): CardEntry[] {
  const builtinEntries: CardEntry[] = builtins.map((pkg) => ({
    key: cardKeyForBuiltin(pkg.id),
    pkg,
    origin: "builtin",
    trusted: true,
  }));
  const localEntries: CardEntry[] = locals.map((record) => ({
    key: cardKeyForLocal(record.localId),
    pkg: record.pkg,
    origin: record.origin,
    trusted: record.trusted,
    localId: record.localId,
    sourceName: record.sourceName,
    adaptedFrom: record.adaptedFrom,
  }));
  return [...builtinEntries, ...localEntries];
}

export function isExportable(pkg: CardPackage): boolean {
  return pkg.meta.exportable !== false;
}

export function isAiGenerated(pkg: CardPackage): boolean {
  return pkg.meta.ai?.generated === true;
}

export function authorLine(pkg: CardPackage): string {
  const name = pkg.meta.author?.name?.trim();
  return name ? `作者 ${name}` : "作者未注明";
}

export function licenseLine(pkg: CardPackage): string {
  return pkg.meta.license?.trim() ? `许可 ${pkg.meta.license.trim()}` : "许可未声明";
}

export function reviewLine(entry: Pick<CardEntry, "origin" | "pkg">): string | null {
  // reviewedBy is only meaningful for bundled cards. Imports can never claim it.
  if (entry.origin !== "builtin") return null;
  const by = entry.pkg.meta.reviewedBy?.trim();
  if (!by) return null;
  const at = entry.pkg.meta.reviewedAt?.trim();
  return at ? `审核 ${by} · ${at}` : `审核 ${by}`;
}

export function cardProvenanceNote(entry: Pick<CardEntry, "origin" | "pkg" | "sourceName" | "adaptedFrom">): string {
  if (entry.origin === "builtin") {
    return "内置卡随应用发布，经过项目方审核。导出后再导入会成为未审核的用户卡。";
  }
  if (entry.adaptedFrom) {
    return `改编自 ${entry.adaptedFrom}。${entry.sourceName ? ` 原始文件：${entry.sourceName}。` : ""}`;
  }
  if (entry.sourceName) return `导入自 ${entry.sourceName}。`;
  if (entry.origin === "ai") return "由你配置的模型生成；未经过项目方审核。";
  if (entry.origin === "created") return "由你在本机制作；未经过项目方审核。";
  return "来自用户文件；未经过项目方审核。应用不托管、不推荐此内容。";
}

export interface CardBadge {
  text: string;
  kind: "builtin" | "imported" | "created" | "ai" | "ai-flag" | "reviewed";
}

/** Labels for a card row/footer. Provenance comes only from the local entry. */
export function cardBadges(entry: Pick<CardEntry, "origin" | "pkg">): CardBadge[] {
  const info = originInfo(entry.origin);
  const badges: CardBadge[] = [{ text: info.label, kind: info.badge }];
  if (entry.origin !== "ai" && entry.origin !== "builtin" && isAiGenerated(entry.pkg)) {
    badges.push({ text: "含 AI 生成内容", kind: "ai-flag" });
  }
  if (entry.origin === "builtin" && entry.pkg.meta.reviewedBy?.trim()) {
    badges.push({ text: "已审核", kind: "reviewed" });
  }
  return badges;
}

export function clonePackage(pkg: CardPackage): CardPackage {
  return JSON.parse(JSON.stringify(pkg)) as CardPackage;
}
