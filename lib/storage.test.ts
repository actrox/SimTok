import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createLocalRecord } from "./importExport";
import {
  deleteLocalCard,
  findLocalByPackageId,
  getLocalCard,
  listLocalCards,
  putLocalCard,
  setCardTrusted,
  SimTokDB,
  updateLocalCardPackage,
} from "./storage";
import type { CardPackage } from "./types/card";

const bayes = JSON.parse(
  readFileSync(fileURLToPath(new URL("../public/cards/bayes.simtok.json", import.meta.url)), "utf8"),
) as CardPackage;

let database: SimTokDB;

beforeEach(() => {
  database = new SimTokDB("simtok-test-" + Math.random().toString(36).slice(2));
});

afterEach(async () => {
  await database.delete();
});

describe("IndexedDB card store", () => {
  it("adds, lists, reads, trusts, updates and deletes local cards", async () => {
    const record = createLocalRecord(bayes, "imported", { sourceName: "x.simtok.json" });
    await putLocalCard(record, database);
    expect(await listLocalCards(database)).toHaveLength(1);
    expect((await getLocalCard(record.localId, database))?.pkg.id).toBe(bayes.id);

    await setCardTrusted(record.localId, true, database);
    expect((await getLocalCard(record.localId, database))?.trusted).toBe(true);

    const changed = { ...structuredClone(bayes), title: "Updated", version: 2 };
    await updateLocalCardPackage(record.localId, changed, database);
    expect((await getLocalCard(record.localId, database))?.pkg.title).toBe("Updated");
    expect((await getLocalCard(record.localId, database))?.trusted).toBe(true);

    await deleteLocalCard(record.localId, database);
    expect(await listLocalCards(database)).toHaveLength(0);
  });

  it("finds candidates by package id", async () => {
    const first = createLocalRecord(bayes, "imported");
    const second = createLocalRecord({ ...structuredClone(bayes), id: "other" }, "created");
    await putLocalCard(first, database);
    await putLocalCard(second, database);
    const candidates = await findLocalByPackageId(bayes.id, database);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].localId).toBe(first.localId);
  });
});
