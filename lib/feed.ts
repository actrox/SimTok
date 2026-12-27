import { makeSeed } from "./messages";
import type { CardEntry, SimCategory } from "./types/card";

export interface FeedOptions {
  category: SimCategory | "all";
  onlyBuiltin: boolean;
  refresh: number;
}

export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  let state = (seed >>> 0) || 1;
  for (let i = result.length - 1; i > 0; i -= 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export interface BuildFeedArgs {
  items: readonly CardEntry[];
  options: FeedOptions;
  seen: Record<string, boolean>;
  hidden: Record<string, boolean>;
}

/**
 * Local feed only: no server ranking, no personalization. Unseen cards come
 * first, then seen cards; both groups are locally shuffled. Hidden cards are
 * excluded. A refresh number re-shuffles without changing selections.
 */
export function buildFeed({ items, options, seen, hidden }: BuildFeedArgs): CardEntry[] {
  const filtered = items.filter((item) => {
    if (hidden[item.key]) return false;
    if (options.onlyBuiltin && item.origin !== "builtin") return false;
    if (options.category !== "all" && item.pkg.category !== options.category) return false;
    return true;
  });
  const unseen = filtered.filter((item) => !seen[item.key]);
  const seenItems = filtered.filter((item) => Boolean(seen[item.key]));
  const seed = makeSeed(
    `${options.refresh}|${options.category}|${options.onlyBuiltin ? "builtin" : "all"}`,
  );
  return [...seededShuffle(unseen, seed), ...seededShuffle(seenItems, seed ^ 0x9e3779b9)];
}

export function feedEmptyCopy(
  category: SimCategory | "all",
  onlyBuiltin: boolean,
  librarySize: number,
): { title: string; body: string } {
  if (librarySize === 0) {
    return {
      title: "还没有内置卡",
      body: "开发模式下没有找到内置卡。可以先去卡库导入或新建一张。",
    };
  }
  if (onlyBuiltin) {
    return {
      title: "内置卡里没有这一张",
      body: "关掉“只看内置卡”就能看到你导入/制作/AI 生成的卡。",
    };
  }
  if (category !== "all") {
    return {
      title: "这个分类暂时没有卡",
      body: "换一个分类，或者去卡库导入 / 新建一张。",
    };
  }
  return {
    title: "这一栏暂时没有卡",
    body: "所有卡可能都被隐藏了。到卡库取消隐藏，或导入新卡。",
  };
}
