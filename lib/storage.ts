import Dexie, { type Table } from "dexie";
import type { CardPackage, LocalCardRecord } from "./types/card";

export const DB_NAME = "simtok";

export class SimTokDB extends Dexie {
  cards!: Table<LocalCardRecord, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      cards: "localId, packageId, origin, trusted, updatedAt, importedAt",
    });
  }
}

export const db = new SimTokDB();

export async function listLocalCards(database: SimTokDB = db): Promise<LocalCardRecord[]> {
  return database.cards.toArray();
}

export async function putLocalCard(
  record: LocalCardRecord,
  database: SimTokDB = db,
): Promise<void> {
  await database.cards.put(record);
}

export async function deleteLocalCard(
  localId: string,
  database: SimTokDB = db,
): Promise<void> {
  await database.cards.delete(localId);
}

export async function setCardTrusted(
  localId: string,
  trusted: boolean,
  database: SimTokDB = db,
): Promise<void> {
  await database.cards.update(localId, { trusted, updatedAt: Date.now() });
}

export async function updateLocalCardPackage(
  localId: string,
  pkg: CardPackage,
  database: SimTokDB = db,
): Promise<void> {
  await database.cards.update(localId, {
    pkg,
    packageId: pkg.id,
    updatedAt: Date.now(),
  });
}

export async function getLocalCard(
  localId: string,
  database: SimTokDB = db,
): Promise<LocalCardRecord | undefined> {
  return database.cards.get(localId);
}

export async function findLocalByPackageId(
  packageId: string,
  database: SimTokDB = db,
): Promise<LocalCardRecord[]> {
  return database.cards.where("packageId").equals(packageId).toArray();
}
