import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CARD_LIMITS, CardValidationError, validateCardPackage } from "./validateCard";
import type { CardPackage } from "./types/card";

const cardsDir = fileURLToPath(new URL("../public/cards", import.meta.url));

function builtinCards(): CardPackage[] {
  const files = readdirSync(cardsDir).filter((file) => file.endsWith(".simtok.json"));
  return files.map(
    (file) => JSON.parse(readFileSync(join(cardsDir, file), "utf8")) as CardPackage,
  );
}

describe("built-in card packages", () => {
  it("ships 58 validated cards covering all four categories", () => {
    const cards = builtinCards();
    expect(cards).toHaveLength(58);
    for (const card of cards) {
      expect(() => validateCardPackage(card)).not.toThrow();
      expect(card.schema).toBe("simtok.card");
      expect(card.schemaVersion).toBe(1);
      expect(card.stage.runtime).toBe("html-v1");
      if (card.tags.includes("精选实验")) {
        expect(card.meta.ai?.generated).toBe(true);
        expect(card.meta.reviewedBy).toBeUndefined();
      } else {
        expect(card.meta.ai?.generated).toBe(false);
        expect(card.meta.reviewedBy).toBeTruthy();
      }
      expect(card.stage.html).toContain("simtok-card");
      expect(card.stage.html).toContain("ready");
    }
    expect(new Set(cards.map((card) => card.category))).toEqual(
      new Set(["probability", "math", "cs", "physics"]),
    );
    const manifest = JSON.parse(
      readFileSync(join(cardsDir, "manifest.json"), "utf8"),
    ) as { schema: string; cards: string[] };
    expect(manifest.schema).toBe("simtok.manifest");
    expect(manifest.cards).toHaveLength(58);
  });
});

describe("validateCardPackage", () => {
  const base = (): CardPackage => structuredClone(builtinCards()[0]);

  it("strips unknown fields", () => {
    const input = { ...base(), extraField: "ignored" } as unknown;
    const pkg = validateCardPackage(input);
    expect("extraField" in pkg).toBe(false);
  });

  it("rejects a missing title", () => {
    const pkg = base();
    // @ts-expect-error deliberately invalid for the test
    delete pkg.title;
    expect(() => validateCardPackage(pkg)).toThrow(CardValidationError);
  });

  it("rejects an unsupported schemaVersion and runtime", () => {
    const pkg = base() as unknown as Record<string, unknown>;
    pkg.schemaVersion = 2;
    expect(() => validateCardPackage(pkg)).toThrow(CardValidationError);
    const runtime = base() as unknown as { stage: { runtime: string } };
    runtime.stage.runtime = "html-v2";
    expect(() => validateCardPackage(runtime)).toThrow(CardValidationError);
  });

  it("rejects an out-of-range prediction answer", () => {
    const pkg = base();
    if (!pkg.prediction) throw new Error("fixture has no prediction");
    pkg.prediction.answerIndex = pkg.prediction.options.length;
    try {
      validateCardPackage(pkg);
      throw new Error("expected validation to fail");
    } catch (caught) {
      expect(caught).toBeInstanceOf(CardValidationError);
      if (caught instanceof CardValidationError) {
        expect(caught.issues.join(" ")).toContain("预测题答案");
      }
    }
  });

  it("requires a complete HTML document and enforces the stage size limit", () => {
    const fragment = base();
    fragment.stage.html = "<div>not a document</div>";
    expect(() => validateCardPackage(fragment)).toThrow(/完整/);

    const huge = base();
    huge.stage.html = "<!doctype html><html><body>" + "x".repeat(CARD_LIMITS.stageBytes) + "</body></html>";
    expect(() => validateCardPackage(huge)).toThrow(/超过/);
  });

  it("accepts optional prediction/source/author fields and empty sources", () => {
    const pkg = base();
    delete pkg.prediction;
    delete pkg.meta.author;
    delete pkg.meta.license;
    pkg.explanation.sources = [];
    pkg.prompt = undefined as unknown as string;
    const validated = validateCardPackage(pkg);
    expect(validated.prediction).toBeUndefined();
    expect(validated.explanation.sources).toEqual([]);
  });
});
