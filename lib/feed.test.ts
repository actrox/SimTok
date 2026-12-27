import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildFeed, feedEmptyCopy, seededShuffle } from "./feed";
import { mergeLibrary } from "./library";
import type { CardEntry, CardPackage, LocalCardRecord } from "./types/card";

const cardsDir = fileURLToPath(new URL("../public/cards", import.meta.url));
const packages: CardPackage[] = readdirSync(cardsDir)
  .filter((file) => file.endsWith(".simtok.json"))
  .map((file) => JSON.parse(readFileSync(join(cardsDir, file), "utf8")) as CardPackage);

function local(index: number): LocalCardRecord {
  return {
    localId: "local-" + index,
    packageId: "local-pkg-" + index,
    pkg: { ...structuredClone(packages[index % packages.length]), id: "local-pkg-" + index },
    origin: index % 2 === 0 ? "created" : "imported",
    trusted: false,
    importedAt: 1,
    updatedAt: 1,
  };
}

const entries: CardEntry[] = mergeLibrary(packages.slice(0, 4), [local(0), local(1)]);
const options = { category: "all" as const, onlyBuiltin: false, refresh: 0 };

describe("local feed building", () => {
  it("filters by category, provenance and hidden flag", () => {
    const math = buildFeed({
      items: entries,
      options: { ...options, category: "math" },
      seen: {},
      hidden: {},
    });
    expect(math.length).toBeGreaterThan(0);
    expect(math.every((entry) => entry.pkg.category === "math")).toBe(true);

    const builtinOnly = buildFeed({
      items: entries,
      options: { ...options, onlyBuiltin: true },
      seen: {},
      hidden: {},
    });
    expect(builtinOnly.every((entry) => entry.origin === "builtin")).toBe(true);

    const hiddenKey = entries[0].key;
    const visible = buildFeed({
      items: entries,
      options,
      seen: {},
      hidden: { [hiddenKey]: true },
    });
    expect(visible.some((entry) => entry.key === hiddenKey)).toBe(false);
  });

  it("puts unseen cards before seen cards", () => {
    const seenKey = entries[4].key;
    const feed = buildFeed({
      items: entries,
      options,
      seen: { [seenKey]: true },
      hidden: {},
    });
    const position = feed.findIndex((entry) => entry.key === seenKey);
    expect(position).toBeGreaterThanOrEqual(entries.length - 1);
    expect(feed.slice(0, entries.length - 1).some((entry) => entry.key === seenKey)).toBe(false);
  });

  it("is deterministic for a refresh and changes order on a new refresh", () => {
    const first = buildFeed({ items: entries, options, seen: {}, hidden: {} }).map((entry) => entry.key);
    const again = buildFeed({ items: entries, options, seen: {}, hidden: {} }).map((entry) => entry.key);
    expect(again).toEqual(first);
    const shuffled = buildFeed({
      items: entries,
      options: { ...options, refresh: 7 },
      seen: {},
      hidden: {},
    }).map((entry) => entry.key);
    expect(shuffled).not.toEqual(first);
    expect(new Set(shuffled)).toEqual(new Set(first));
  });

  it("seededShuffle preserves items and is not mutation", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = seededShuffle(input, 42);
    expect(out).not.toBe(input);
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("offers useful empty-state copy", () => {
    expect(feedEmptyCopy("all", false, 0).title).toContain("没有");
    expect(feedEmptyCopy("math", false, 8).title).toContain("这个分类");
    expect(feedEmptyCopy("all", true, 8).title).toContain("内置");
  });
});
