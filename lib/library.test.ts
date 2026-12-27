import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  cardBadges,
  cardProvenanceNote,
  isExportable,
  mergeLibrary,
  originInfo,
  reviewLine,
} from "./library";
import { createLocalRecord } from "./importExport";
import type { CardPackage } from "./types/card";

const bayes = JSON.parse(
  readFileSync(fileURLToPath(new URL("../public/cards/bayes.simtok.json", import.meta.url)), "utf8"),
) as CardPackage;

describe("provenance and labels", () => {
  it("maps every provenance to a distinct label", () => {
    expect(originInfo("builtin").label).toBe("内置卡");
    expect(originInfo("imported").label).toContain("未审核");
    expect(originInfo("created").label).toBe("我的卡");
    expect(originInfo("ai").label).toContain("AI 生成");
    expect(originInfo("imported").autoRun).toBe(false);
    expect(originInfo("builtin").autoRun).toBe(true);
  });

  it("never grants a reviewed badge to imported or AI cards", () => {
    const imported = { ...structuredClone(bayes), meta: { ...bayes.meta, reviewedBy: "Fake Reviewer" } };
    expect(cardBadges({ origin: "imported", pkg: imported }).some((badge) => badge.kind === "reviewed")).toBe(false);
    expect(reviewLine({ origin: "imported", pkg: imported })).toBeNull();
    expect(cardBadges({ origin: "builtin", pkg: bayes }).some((badge) => badge.kind === "reviewed")).toBe(true);
    expect(reviewLine({ origin: "builtin", pkg: bayes })).toContain("审核");
  });

  it("marks AI-transparent user cards separately from provenance", () => {
    const aiPkg = { ...structuredClone(bayes), meta: { ...bayes.meta, ai: { generated: true } } };
    const badges = cardBadges({ origin: "imported", pkg: aiPkg });
    expect(badges.some((badge) => badge.kind === "ai-flag")).toBe(true);
    expect(badges.some((badge) => badge.kind === "reviewed")).toBe(false);
  });

  it("merges builtin and local cards with local ids", () => {
    const record = createLocalRecord({ ...structuredClone(bayes), id: "mine" }, "created");
    const merged = mergeLibrary([bayes], [record]);
    expect(merged[0].key).toMatch(/^builtin:/);
    expect(merged[0].trusted).toBe(true);
    expect(merged[1].key).toBe("local:" + record.localId);
    expect(merged[1].localId).toBe(record.localId);
    expect(merged[1].trusted).toBe(false);
  });

  it("honours exportable=false and produces adaptation notes", () => {
    const noExport = { ...structuredClone(bayes), meta: { ...bayes.meta, exportable: false } };
    expect(isExportable(noExport)).toBe(false);
    expect(cardProvenanceNote({ origin: "imported", pkg: noExport, adaptedFrom: "原始卡" })).toContain("改编自");
    expect(cardProvenanceNote({ origin: "builtin", pkg: bayes })).toContain("内置卡");
  });
});
