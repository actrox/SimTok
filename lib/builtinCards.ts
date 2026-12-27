import { assetPath } from "./paths";
import { CardValidationError, validateCardPackage } from "./validateCard";
import type { CardPackage } from "./types/card";

export interface BuiltinLoadResult {
  cards: CardPackage[];
  errors: string[];
}

interface ManifestShape {
  schema: "simtok.manifest";
  version: 1;
  cards: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseManifest(raw: unknown): ManifestShape {
  if (!isRecord(raw) || raw.schema !== "simtok.manifest" || raw.version !== 1) {
    throw new Error("内置卡 manifest 格式不正确。");
  }
  if (!Array.isArray(raw.cards) || raw.cards.some((file) => typeof file !== "string")) {
    throw new Error("内置卡 manifest 缺少 cards 列表。");
  }
  if (raw.cards.length > 64) throw new Error("内置卡 manifest 数量过多。");
  return raw as unknown as ManifestShape;
}

export async function loadBuiltinCards(signal?: AbortSignal): Promise<BuiltinLoadResult> {
  const response = await fetch(assetPath("/cards/manifest.json"), {
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    throw new Error("读取内置卡 manifest 失败（" + response.status + "）。");
  }
  const manifest = parseManifest(await response.json());
  const errors: string[] = [];
  const results = await Promise.all(
    manifest.cards.map(async (file) => {
      try {
        const res = await fetch(assetPath("/cards/" + file), { cache: "no-store", signal });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const pkg = validateCardPackage(await res.json());
        return pkg;
      } catch (caught) {
        const reason =
          caught instanceof CardValidationError
            ? caught.issues[0] ?? caught.message
            : caught instanceof Error
              ? caught.message
              : "未知错误";
        errors.push(file + "：" + reason);
        return null;
      }
    }),
  );
  return { cards: results.filter((pkg): pkg is CardPackage => pkg !== null), errors };
}
