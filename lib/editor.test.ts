import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildEditorPackage,
  emptyEditorForm,
  formFromPackage,
  newAiPackageId,
  newMinePackageId,
} from "./editor";
import { BASIC_STAGE_TEMPLATE } from "./templates";
import { CardValidationError } from "./validateCard";
import type { CardPackage } from "./types/card";

const bayes = JSON.parse(
  readFileSync(fileURLToPath(new URL("../public/cards/bayes.simtok.json", import.meta.url)), "utf8"),
) as CardPackage;

function completeForm(html = BASIC_STAGE_TEMPLATE) {
  return {
    ...emptyEditorForm("math"),
    title: "手动测试卡",
    subtitle: "一个副标题",
    tags: "one, two, one",
    headline: "一句话 aha",
    body: "正文第一段。",
    takeaway: "带走这一句。",
    tryThis: "再试一次。",
    sources: "教材条目 | https://example.com/book\n另一个来源",
    authorName: "测试作者",
    authorContact: "test@example.com",
    license: "CC BY 4.0",
    html,
  };
}

describe("editor form", () => {
  it("converts a package to a form and back", () => {
    const form = formFromPackage(bayes);
    const pkg = buildEditorPackage(form, {
      id: bayes.id,
      version: 2,
      createdAt: bayes.meta.createdAt,
      origin: "created",
      metaBase: bayes.meta,
    });
    expect(pkg.title).toBe(bayes.title);
    expect(pkg.prediction).toEqual(bayes.prediction);
    expect(pkg.explanation.sources).toEqual(bayes.explanation.sources);
    expect(pkg.version).toBe(2);
    expect(pkg.meta.reviewedBy).toBeUndefined();
    expect(pkg.meta.reviewedAt).toBeUndefined();
    expect(pkg.meta.createdAt).toBe(bayes.meta.createdAt);
  });

  it("parses tags, sources and prediction options", () => {
    const form = {
      ...completeForm(),
      hasPrediction: true,
      predictionQuestion: "选一个？",
      predictionOptions: "A\nB\nC",
      predictionAnswer: "2",
    };
    const pkg = buildEditorPackage(form, {
      id: "my.card",
      version: 1,
      createdAt: 123,
      origin: "created",
    });
    expect(pkg.tags).toEqual(["one", "two"]);
    expect(pkg.explanation.sources).toEqual([
      { title: "教材条目", url: "https://example.com/book" },
      { title: "另一个来源" },
    ]);
    expect(pkg.prediction?.answerIndex).toBe(2);
    expect(pkg.prediction?.options).toEqual(["A", "B", "C"]);
    expect(pkg.meta.author).toEqual({ name: "测试作者", contact: "test@example.com" });
    expect(pkg.meta.ai).toBeUndefined();
  });

  it("forces AI cards to be marked generated and preserves provider/model", () => {
    const pkg = buildEditorPackage(completeForm(), {
      id: "ai.card",
      version: 1,
      createdAt: 123,
      origin: "ai",
      metaBase: { ...bayes.meta, ai: { generated: false, provider: "provider-x", model: "model-y" } },
    });
    expect(pkg.meta.ai).toEqual({ generated: true, provider: "provider-x", model: "model-y" });
    expect(pkg.meta.reviewedBy).toBeUndefined();
  });

  it("reports clear validation errors instead of saving partial cards", () => {
    const form = { ...completeForm(), title: "" };
    expect(() =>
      buildEditorPackage(form, { id: "my.card", version: 1, createdAt: 1, origin: "created" }),
    ).toThrow(CardValidationError);
    const badHtml = { ...completeForm("<div>not a full document</div>") };
    expect(() =>
      buildEditorPackage(badHtml, { id: "my.card", version: 1, createdAt: 1, origin: "created" }),
    ).toThrow(/完整/);
  });

  it("makes unique prefixed package ids", () => {
    const mine = newMinePackageId();
    const ai = newAiPackageId();
    expect(mine.startsWith("simtok.mine.")).toBe(true);
    expect(ai.startsWith("simtok.ai.")).toBe(true);
    expect(mine).not.toBe(ai);
  });
});
