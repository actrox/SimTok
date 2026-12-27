import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  cardContentHash,
  classifyImport,
  createLocalRecord,
  describeImport,
  exportFileName,
  makeAdaptedCopy,
  parseCardPackageJson,
  prepareExport,
  replaceLocalRecord,
  serializeCardPackage,
} from "./importExport";
import { mergeLibrary } from "./library";
import { CardValidationError } from "./validateCard";
import type { CardPackage } from "./types/card";

const bayes = JSON.parse(
  readFileSync(fileURLToPath(new URL("../public/cards/bayes.simtok.json", import.meta.url)), "utf8"),
) as CardPackage;

describe("card export", () => {
  it("serialises only the card package", () => {
    const text = serializeCardPackage(bayes);
    const parsed = JSON.parse(text) as Record<string, unknown>;
    expect(parsed.schema).toBe("simtok.card");
    expect(parsed.id).toBe(bayes.id);
    for (const forbidden of ["apiKey", "localId", "trusted", "seen", "saved", "hidden", "origin"]) {
      expect(forbidden in parsed).toBe(false);
    }
  });

  it("creates a safe .simtok.json filename", () => {
    const file = exportFileName({ ...bayes, id: "my card / bad:text" });
    expect(file.endsWith(".simtok.json")).toBe(true);
    expect(file).not.toMatch(/[/:]/);
  });

  it("refuses export when exportable is false", () => {
    const blocked = { ...structuredClone(bayes), meta: { ...bayes.meta, exportable: false } };
    expect(() => prepareExport(blocked)).toThrow(CardValidationError);
    expect(() => prepareExport(blocked)).toThrow(/不可导出/);
  });

  it("round-trips through JSON and validation", () => {
    const text = JSON.stringify(prepareExport(bayes));
    const parsed = parseCardPackageJson(text);
    expect(parsed.id).toBe(bayes.id);
    expect(parsed.title).toBe(bayes.title);
    expect(parsed.stage.html).toBe(bayes.stage.html);
  });

  it("rejects invalid JSON and oversized files", () => {
    expect(() => parseCardPackageJson("{not json")).toThrow(/JSON/);
    const oversized = "{" + " ".repeat(1024 * 1024 + 1) + "}";
    expect(() => parseCardPackageJson(oversized)).toThrow(/1 MB/);
  });
});

describe("import classification", () => {
  it("classifies new, same-content and conflicting ids", async () => {
    const first = createLocalRecord(bayes, "imported", { sourceName: "a.simtok.json" });
    expect((await classifyImport(bayes, [])).kind).toBe("new");
    expect((await classifyImport(structuredClone(bayes), [first])).kind).toBe("same-content");

    const changed = structuredClone(bayes);
    changed.title = "完全不同的标题";
    changed.version = 2;
    expect((await classifyImport(changed, [first])).kind).toBe("conflict");

    const otherId = { ...structuredClone(bayes), id: "another.id" };
    expect((await classifyImport(otherId, [first])).kind).toBe("new");
  });

  it("produces different hashes for different content", async () => {
    const changed = structuredClone(bayes);
    changed.title = "另一个标题";
    expect(await cardContentHash(changed)).not.toBe(await cardContentHash(bayes));
  });
});

describe("local records", () => {
  it("defaults to untrusted and records origin/source", () => {
    const record = createLocalRecord(bayes, "imported", { sourceName: "friend.simtok.json" });
    expect(record.trusted).toBe(false);
    expect(record.origin).toBe("imported");
    expect(record.sourceName).toBe("friend.simtok.json");
    expect(record.localId).toBeTruthy();
    expect(record.packageId).toBe(bayes.id);
  });

  it("replace resets trust and updates the timestamp", () => {
    const record = createLocalRecord(bayes, "imported", { trusted: true });
    const changed = { ...structuredClone(bayes), title: "Replacement", version: 2 };
    const replaced = replaceLocalRecord(record, changed, "replacement.simtok.json");
    expect(replaced.localId).toBe(record.localId);
    expect(replaced.trusted).toBe(false);
    expect(replaced.pkg.title).toBe("Replacement");
    expect(replaced.sourceName).toBe("replacement.simtok.json");
    expect(replaced.importedAt).toBe(record.importedAt);
  });

  it("adapted copies strip official review marks and keep attribution", () => {
    const [entry] = mergeLibrary([bayes], []);
    const copy = makeAdaptedCopy(entry, "created");
    expect(copy.origin).toBe("created");
    expect(copy.trusted).toBe(false);
    expect(copy.pkg.meta.reviewedBy).toBeUndefined();
    expect(copy.pkg.meta.reviewedAt).toBeUndefined();
    expect(copy.adaptedFrom).toContain(bayes.title);
    expect(copy.pkg.meta.license).toBe(bayes.meta.license);
    expect(copy.pkg.meta.ai?.generated).toBe(false);
  });

  it("describes an imported card without granting review status", () => {
    const info = describeImport(bayes, "friend.simtok.json");
    expect(info.title).toBe(bayes.title);
    expect(info.author).not.toBe("");
    expect(info.note).toContain("friend.simtok.json");
    expect(info.note).toContain("不托管");
    expect(info.reviewedBy).toBe(bayes.meta.reviewedBy);
  });
});
