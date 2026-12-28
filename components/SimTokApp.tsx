"use client";

import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadBuiltinCards } from "@/lib/builtinCards";
import { buildFeed, feedEmptyCopy } from "@/lib/feed";
import {
  clearAiKey,
  DEFAULT_AI_SETTINGS,
  loadAiKey,
  loadAiSettings,
  saveAiKey,
  saveAiSettings,
  type AiSettings,
} from "@/lib/aiSettings";
import { clonePackage, mergeLibrary } from "@/lib/library";
import { createLocalRecord, makeAdaptedCopy } from "@/lib/importExport";
import {
  deleteLocalCard,
  listLocalCards,
  putLocalCard,
  setCardTrusted,
} from "@/lib/storage";
import { hasOpenModalLayer } from "@/lib/useModalLayer";
import { useStoredState } from "@/lib/useStoredState";
import { useToast } from "@/lib/useToast";
import {
  cardKeyForLocal,
  categoryMeta,
  type CardEntry,
  type CardPackage,
  type LocalCardRecord,
  type SimCategory,
} from "@/lib/types/card";
import { AiGenerateSheet } from "./AiGenerateSheet";
import { CardMenuSheet } from "./CardMenuSheet";
import { CardShell } from "./CardShell";
import { ConfirmDialog } from "./ConfirmDialog";
import { CreatorSheet } from "./CreatorSheet";
import { ExplanationSheet } from "./ExplanationSheet";
import { ExportSheet } from "./ExportSheet";
import { FeedTabs, type FeedTab } from "./FeedTabs";
import { ImportSheet } from "./ImportSheet";
import { LibrarySheet } from "./LibrarySheet";
import { PredictionSheet } from "./PredictionSheet";
import { SettingsSheet } from "./SettingsSheet";
import { Toast } from "./Toast";
import {
  IconAlert,
  IconArrowDown,
  IconArrowUp,
  IconLibrary,
  IconPlus,
  IconSettings,
  IconShield,
  IconShuffle,
  IconSparkles,
  IconStar,
  IconUpload,
  LogoMark,
} from "./icons";

type SheetView =
  | { kind: "library" }
  | { kind: "settings" }
  | { kind: "import" }
  | { kind: "ai" }
  | {
      kind: "creator";
      initialPkg?: CardPackage | null;
      existingLocalId?: string;
      saveOrigin: "created" | "ai";
      adaptedFrom?: string;
      defaultCategory?: SimCategory;
    }
  | { kind: "export"; key: string }
  | { kind: "prediction"; key: string }
  | { kind: "explanation"; key: string }
  | { kind: "actions"; key: string };

function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  if (!(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return next;
}

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error && caught.message ? caught.message : fallback;
}

export function SimTokApp() {
  const { toast, showToast, dismissToast } = useToast();

  const [builtins, setBuiltins] = useState<CardPackage[]>([]);
  const [builtinsLoaded, setBuiltinsLoaded] = useState(false);
  const [builtinError, setBuiltinError] = useState<string | null>(null);
  const [localCards, setLocalCards] = useState<LocalCardRecord[]>([]);
  const [localLoaded, setLocalLoaded] = useState(false);
  const localErrorShownRef = useRef(false);
  const builtinAbortRef = useRef<AbortController | null>(null);

  const [sheet, setSheet] = useState<SheetView | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CardEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FeedTab>("all");
  const [onlyBuiltin, setOnlyBuiltin, onlyBuiltinLoaded] = useStoredState<boolean>(
    "simtok:only-builtin",
    false,
  );
  const [seen, setSeen, seenLoaded] = useStoredState<Record<string, number>>("simtok:seen", {});
  const [saved, setSaved] = useStoredState<Record<string, number>>("simtok:saved", {});
  const [hidden, setHidden] = useStoredState<Record<string, boolean>>("simtok:hidden", {});
  const [answers, setAnswers] = useStoredState<Record<string, number>>("simtok:answers", {});
  const [refresh, setRefresh] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [seenSnapshot, setSeenSnapshot] = useState<Record<string, boolean>>({});
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [aiSettings, setAiSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [apiKey, setApiKey] = useState("");

  const feedScrollRef = useRef<HTMLDivElement>(null);
  const activeKeyRef = useRef<string | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const refreshMountedRef = useRef(false);
  const pendingTopResetRef = useRef(false);

  const refreshLocalCards = useCallback(async () => {
    try {
      const cards = await listLocalCards();
      setLocalCards(cards);
    } catch (caught) {
      if (!localErrorShownRef.current) {
        localErrorShownRef.current = true;
        showToast(
          "本地卡库不可用：" + errorMessage(caught, "IndexedDB 打开失败") + "。内置卡仍可玩。",
          "error",
          6000,
        );
      }
    } finally {
      setLocalLoaded(true);
    }
  }, [showToast]);

  const loadBuiltins = useCallback(async () => {
    builtinAbortRef.current?.abort();
    const controller = new AbortController();
    builtinAbortRef.current = controller;
    setBuiltinsLoaded(false);
    setBuiltinError(null);
    try {
      const result = await loadBuiltinCards(controller.signal);
      if (controller.signal.aborted) return;
      setBuiltins(result.cards);
      if (result.errors.length > 0) {
        setBuiltinError(result.errors.slice(0, 2).join("；"));
        showToast("部分内置卡加载失败：" + result.errors[0], "error", 5000);
      }
      setBuiltinsLoaded(true);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setBuiltins([]);
      setBuiltinError(errorMessage(caught, "加载内置卡失败。"));
      setBuiltinsLoaded(true);
    }
  }, [showToast]);

  useEffect(() => {
    void loadBuiltins();
    return () => builtinAbortRef.current?.abort();
  }, [loadBuiltins]);

  useEffect(() => {
    void refreshLocalCards();
  }, [refreshLocalCards]);

  useEffect(() => {
    const loaded = loadAiSettings();
    setAiSettings(loaded);
    let active=true;
    void loadAiKey(loaded).then(key=>{if(active)setApiKey(key)});
    return ()=>{active=false};
  }, []);

  const allItems = useMemo(
    () => mergeLibrary(builtins, localCards),
    [builtins, localCards],
  );

  const seenFlags = useMemo(() => {
    const flags: Record<string, boolean> = {};
    for (const key of Object.keys(seen)) flags[key] = true;
    return flags;
  }, [seen]);

  const seenRef = useRef(seenFlags);
  seenRef.current = seenFlags;

  useEffect(() => {
    setSeenSnapshot(seenRef.current);
    // Intentionally not depending on seenFlags: opening an explanation marks the
    // current card seen without reordering the feed under the reader's finger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, onlyBuiltin, refresh, seenLoaded]);

  const feedItems = useMemo(
    () =>
      buildFeed({
        items: allItems,
        options: { category: activeCategory, onlyBuiltin, refresh },
        seen: seenSnapshot,
        hidden,
      }),
    [allItems, activeCategory, onlyBuiltin, refresh, seenSnapshot, hidden],
  );

  const activeEntry =
    feedItems.length > 0
      ? feedItems[Math.min(activeIndex, feedItems.length - 1)]
      : null;
  const activeCategoryLabel =
    activeCategory === "all" ? "全部" : categoryMeta(activeCategory).label;
  const seenCount = useMemo(
    () => allItems.filter((item) => Boolean(seen[item.key])).length,
    [allItems, seen],
  );
  const savedCount = useMemo(
    () => allItems.filter((item) => Boolean(saved[item.key])).length,
    [allItems, saved],
  );

  const findEntry = useCallback(
    (key: string) => allItems.find((item) => item.key === key) ?? null,
    [allItems],
  );

  const scrollToIndex = useCallback(
    (index: number, behavior: ScrollBehavior = "smooth") => {
      const el = feedScrollRef.current;
      if (!el) return;
      const item = feedItems[index];
      activeKeyRef.current = item ? item.key : null;
      setActiveIndex(index);
      el.scrollTo({ top: index * el.clientHeight, behavior });
    },
    [feedItems],
  );

  const currentVisibleIndex = useCallback(() => {
    const el = feedScrollRef.current;
    if (!el || el.clientHeight <= 0 || feedItems.length === 0) return activeIndex;
    return Math.min(
      feedItems.length - 1,
      Math.max(0, Math.round(el.scrollTop / el.clientHeight)),
    );
  }, [activeIndex, feedItems.length]);

  const handleScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = feedScrollRef.current;
      if (!el || el.clientHeight <= 0 || feedItems.length === 0) return;
      const index = Math.min(
        feedItems.length - 1,
        Math.max(0, Math.round(el.scrollTop / el.clientHeight)),
      );
      setActiveIndex(index);
      activeKeyRef.current = feedItems[index]?.key ?? null;
    });
  }, [feedItems]);

  const resetForFilter = useCallback(() => {
    activeKeyRef.current = null;
    pendingTopResetRef.current = true;
    setFocusKey(null);
    setActiveIndex(0);
    feedScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const handleNext = useCallback(() => {
    if (feedItems.length === 0) return;
    const current = currentVisibleIndex();
    if (current >= feedItems.length - 1) {
      activeKeyRef.current = null;
      pendingTopResetRef.current = true;
      setFocusKey(null);
      setRefresh((value) => value + 1);
      showToast("这一轮结束，已回到开头并重新随机排序", "info", 2200);
      return;
    }
    scrollToIndex(current + 1, "smooth");
  }, [currentVisibleIndex, feedItems.length, scrollToIndex, setFocusKey, showToast]);

  const handlePrev = useCallback(() => {
    if (feedItems.length === 0) return;
    const current = currentVisibleIndex();
    if (current <= 0) return;
    scrollToIndex(current - 1, "smooth");
  }, [currentVisibleIndex, feedItems.length, scrollToIndex]);

  const markSeen = useCallback(
    (key: string) => {
      setSeen((previous) =>
        previous[key] ? previous : { ...previous, [key]: Date.now() },
      );
    },
    [setSeen],
  );

  const handleToggleSaved = useCallback(
    (entry: CardEntry) => {
      const wasSaved = Boolean(saved[entry.key]);
      setSaved((previous) => {
        const next = { ...previous };
        if (next[entry.key]) delete next[entry.key];
        else next[entry.key] = Date.now();
        return next;
      });
      showToast(wasSaved ? "已取消收藏" : "已收藏", "success", 1600);
    },
    [saved, setSaved, showToast],
  );

  const handleOpenPrediction = useCallback((entry: CardEntry) => {
    setSheet({ kind: "prediction", key: entry.key });
  }, []);

  const handleOpenExplanation = useCallback(
    (entry: CardEntry) => {
      markSeen(entry.key);
      setSheet({ kind: "explanation", key: entry.key });
    },
    [markSeen],
  );

  const handleSetTrust = useCallback(
    async (entry: CardEntry, trusted: boolean, closeSheet = false) => {
      if (!entry.localId) return;
      try {
        await setCardTrusted(entry.localId, trusted);
        await refreshLocalCards();
        showToast(
          trusted ? "已信任此卡，会自动运行；可到卡库撤销" : "已撤销信任，下次运行会重新确认",
          "success",
          2200,
        );
        if (closeSheet) setSheet(null);
      } catch (caught) {
        showToast("更新信任状态失败：" + errorMessage(caught, "未知错误"), "error");
      }
    },
    [refreshLocalCards, showToast],
  );

  const handleToggleHide = useCallback(
    async (entry: CardEntry, closeSheet = false) => {
      if (entry.origin !== "builtin") return;
      const wasHidden = Boolean(hidden[entry.key]);
      setHidden((previous) => {
        const next = { ...previous };
        if (wasHidden) delete next[entry.key];
        else next[entry.key] = true;
        return next;
      });
      showToast(
        wasHidden ? "已取消隐藏" : "已隐藏这张内置卡；可在卡库恢复",
        "info",
        2200,
      );
      if (closeSheet) setSheet(null);
    },
    [hidden, setHidden, showToast],
  );

  const handleSaveCopy = useCallback(
    async (entry: CardEntry) => {
      try {
        let record: LocalCardRecord;
        if (entry.origin === "builtin" || entry.origin === "imported") {
          record = makeAdaptedCopy(entry, "created");
        } else {
          record = createLocalRecord(clonePackage(entry.pkg), entry.origin, {
            sourceName: entry.sourceName,
            adaptedFrom: entry.adaptedFrom,
            sourceId: entry.localId,
          });
        }
        await putLocalCard(record);
        await refreshLocalCards();
        showToast(
          entry.origin === "builtin" || entry.origin === "imported"
            ? "已复制为我的卡"
            : "已复制副本",
          "success",
          2200,
        );
        if (sheet?.kind === "actions") setSheet(null);
      } catch (caught) {
        showToast("复制卡片失败：" + errorMessage(caught, "未知错误"), "error");
      }
    },
    [refreshLocalCards, sheet, showToast],
  );

  const handleRequestDelete = useCallback(
    (entry: CardEntry, fromActionMenu = false) => {
      if (!entry.localId) return;
      setConfirmDelete(entry);
      if (fromActionMenu) setSheet(null);
    },
    [],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!confirmDelete || !confirmDelete.localId) return;
    const key = confirmDelete.key;
    setDeleting(true);
    try {
      await deleteLocalCard(confirmDelete.localId);
      setSeen((previous) => withoutKey(previous, key));
      setSaved((previous) => withoutKey(previous, key));
      setHidden((previous) => withoutKey(previous, key));
      setAnswers((previous) => withoutKey(previous, key));
      await refreshLocalCards();
      setConfirmDelete(null);
      showToast("已从本机删除这张卡及其已看/收藏状态", "success", 2400);
    } catch (caught) {
      showToast("删除失败：" + errorMessage(caught, "未知错误"), "error");
    } finally {
      setDeleting(false);
    }
  }, [confirmDelete, refreshLocalCards, setAnswers, setHidden, setSaved, setSeen, showToast]);

  const jumpToLocal = useCallback(
    async (localId: string, message: string) => {
      await refreshLocalCards();
      setSheet(null);
      activeKeyRef.current = null;
      if (activeCategory !== "all") setActiveCategory("all");
      if (onlyBuiltin) setOnlyBuiltin(false);
      setFocusKey(cardKeyForLocal(localId));
      showToast(message, "success", 2600);
    },
    [activeCategory, onlyBuiltin, refreshLocalCards, setOnlyBuiltin, showToast],
  );

  const handleImported = useCallback(
    async (result: { localId: string; replaced: boolean; origin: "imported" }) => {
      const key = cardKeyForLocal(result.localId);
      if (result.replaced) {
        setSeen((previous) => withoutKey(previous, key));
        setAnswers((previous) => withoutKey(previous, key));
      }
      await jumpToLocal(
        result.localId,
        result.replaced
          ? "已替换本地卡片；新内容仍未信任"
          : "已导入卡片（未审核）；点击运行后才生效",
      );
    },
    [jumpToLocal, setAnswers, setSeen],
  );

  const handleCreatorSaved = useCallback(
    async (localId: string, origin: "created" | "ai") => {
      await jumpToLocal(
        localId,
        origin === "ai" ? "AI 卡片已保存（未审核）" : "卡片已保存到本机",
      );
    },
    [jumpToLocal],
  );

  const handleSaveAiCard = useCallback(
    async (pkg: CardPackage) => {
      const record = createLocalRecord(pkg, "ai", { trusted: false });
      await putLocalCard(record);
      await jumpToLocal(record.localId, "AI 卡片已保存（未审核）");
    },
    [jumpToLocal],
  );

  const handleCategoryChange = useCallback(
    (next: FeedTab) => {
      if (next === activeCategory) return;
      setActiveCategory(next);
      resetForFilter();
    },
    [activeCategory, resetForFilter],
  );

  const handleToggleBuiltinOnly = useCallback(() => {
    setOnlyBuiltin((value) => !value);
    resetForFilter();
  }, [resetForFilter, setOnlyBuiltin]);

  const handleShuffle = useCallback(() => {
    activeKeyRef.current = null;
    pendingTopResetRef.current = true;
    setFocusKey(null);
    setRefresh((value) => value + 1);
    showToast("已重新随机排序", "info", 1600);
  }, [setFocusKey, showToast]);

  const handleOpenCardFromLibrary = useCallback(
    (entry: CardEntry) => {
      activeKeyRef.current = null;
      setSheet(null);
      if (activeCategory !== "all") setActiveCategory("all");
      if (onlyBuiltin && entry.origin !== "builtin") setOnlyBuiltin(false);
      setFocusKey(entry.key);
    },
    [activeCategory, onlyBuiltin, setOnlyBuiltin],
  );

  const handleSelectPrediction = useCallback(
    (key: string, index: number) => {
      setAnswers((previous) => ({ ...previous, [key]: index }));
    },
    [setAnswers],
  );

  const handleClose = useCallback(() => setSheet(null), []);

  // Keep the card under the reader when the library changes (e.g. hiding another card).
  useEffect(() => {
    if (pendingTopResetRef.current) {
      pendingTopResetRef.current = false;
      activeKeyRef.current = null;
      setActiveIndex(0);
      const el = feedScrollRef.current;
      if (el) el.scrollTop = 0;
      return;
    }
    const key = activeKeyRef.current;
    if (!key) return;
    const index = feedItems.findIndex((item) => item.key === key);
    if (index < 0) {
      activeKeyRef.current = null;
      setActiveIndex(0);
      feedScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    const el = feedScrollRef.current;
    if (el && Math.round(el.scrollTop / Math.max(1, el.clientHeight)) !== index) {
      el.scrollTo({ top: index * el.clientHeight, behavior: "auto" });
      setActiveIndex(index);
    }
  }, [feedItems]);

  // Refresh always restarts the feed from the top with a new local shuffle.
  useEffect(() => {
    if (!refreshMountedRef.current) {
      refreshMountedRef.current = true;
      return;
    }
    feedScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
    setActiveIndex(0);
    activeKeyRef.current = null;
  }, [refresh]);

  useEffect(() => {
    if (!focusKey) return;
    const index = feedItems.findIndex((item) => item.key === focusKey);
    if (index < 0) return;
    scrollToIndex(index, "auto");
    setFocusKey(null);
  }, [feedItems, focusKey, scrollToIndex]);

  useEffect(() => {
    if (!sheet) return;
    if ("key" in sheet && !allItems.some((item) => item.key === sheet.key)) {
      setSheet(null);
    }
  }, [allItems, sheet]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (hasOpenModalLayer()) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        handleNext();
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        handlePrev();
        return;
      }
      if (!activeEntry) return;
      const key = event.key.toLowerCase();
      if (key === "e") {
        event.preventDefault();
        handleOpenExplanation(activeEntry);
      } else if (key === "s" && !event.shiftKey) {
        event.preventDefault();
        handleToggleSaved(activeEntry);
      } else if (key === "p" && activeEntry.pkg.prediction) {
        event.preventDefault();
        handleOpenPrediction(activeEntry);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeEntry,
    handleNext,
    handleOpenExplanation,
    handleOpenPrediction,
    handlePrev,
    handleToggleSaved,
  ]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let remove: (() => void) | undefined;
    void CapacitorApp.addListener("backButton", () => {
      if (confirmDelete) {
        setConfirmDelete(null);
        return;
      }
      if (sheet) {
        setSheet(null);
        return;
      }
      void CapacitorApp.exitApp();
    }).then((handle) => {
      remove = () => void handle.remove();
    });
    return () => remove?.();
  }, [confirmDelete, sheet]);

  const loading = !builtinsLoaded || !localLoaded;
  const sheetEntry = sheet && "key" in sheet ? findEntry(sheet.key) : null;
  const emptyCopy = feedEmptyCopy(activeCategory, onlyBuiltin, allItems.length);

  return (
    <div className="stage">
      <div className="stage-ambient" aria-hidden="true">
        <span className="orb orb-one" />
        <span className="orb orb-two" />
        <span className="orb orb-three" />
        <div className="stage-grid-lines" />
        <span className="stage-giant-word">SIMTOK</span>
      </div>

      <aside className="stage-side stage-side-left" aria-label="关于 SimTok">
        <div className="stage-brand">
          <LogoMark size={38} />
          <span>SimTok</span>
        </div>
        <span className="stage-kicker">PLAY A SMALL IDEA</span>
        <h2 className="stage-title">
          刷一张卡，
          <br />
          <span>动手想一下。</span>
        </h2>
        <p className="stage-lead">
          一屏一个可交互小实验，1–3 分钟。先动手，再猜一下，最后看解释。
          卡片能像文件一样导出、导入、自己做，也可以让你自己的 AI 起草。
        </p>
        <ul className="stage-points">
          <li>
            <span>01</span>
            <div>
              <strong>先动手，后解释</strong>
              <p>拖动控件、改变变量，看读数怎么变；每张卡只讲一件事。</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>卡片就是文件</strong>
              <p>.simtok.json 单文件卡片，可导出/导入/改编；没有在线卡片库。</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>无账号，无服务器</strong>
              <p>用户卡只在本机；AI 是可选 BYOK，直接由你调用。</p>
            </div>
          </li>
        </ul>
        <div className="stage-keys">
          <kbd><IconArrowUp size={12} /></kbd>
          <kbd><IconArrowDown size={12} /></kbd>
          <span>换一张 · E 解释 · S 收藏 · P 预测</span>
        </div>
      </aside>

      <div className="phone-shell">
        <header className="app-topbar">
          <div className="brand">
            <LogoMark size={30} />
            <span className="brand-name">SimTok</span>
            <span className="brand-beta">LOCAL</span>
          </div>
          <div className="topbar-actions">
            <span className="topbar-live">
              <i aria-hidden="true" />
              NO SERVER
            </span>
            <button
              type="button"
              className={"account-button" + (onlyBuiltin ? " is-active" : "")}
              onClick={handleToggleBuiltinOnly}
              aria-pressed={onlyBuiltin}
              aria-label={onlyBuiltin ? "关闭只看内置卡" : "只看内置卡"}
              title={onlyBuiltin ? "正在只看内置卡" : "只看内置卡"}
              data-testid="toggle-builtin-only"
            >
              <IconShield size={18} />
            </button>
            <button
              type="button"
              className="account-button"
              onClick={handleShuffle}
              aria-label="随机重刷卡片顺序"
              title="随机重刷"
              data-testid="shuffle-feed"
            >
              <IconShuffle size={18} />
            </button>
            <button
              type="button"
              className="library-button"
              onClick={() => setSheet({ kind: "library" })}
              aria-label={"打开卡库，本机有 " + localCards.length + " 张用户卡"}
              title="卡库"
              data-testid="open-library"
            >
              <IconLibrary size={20} />
              {localCards.length > 0 && (
                <span className="library-count">
                  {localCards.length > 99 ? "99+" : localCards.length}
                </span>
              )}
            </button>
            <button
              type="button"
              className="account-button"
              onClick={() => setSheet({ kind: "settings" })}
              aria-label="设置"
              title="设置"
              data-testid="open-settings"
            >
              <IconSettings size={18} />
            </button>
          </div>
        </header>

        <FeedTabs active={activeCategory} onChange={handleCategoryChange} />

        <div
          className="feed-area"
          id="feed-panel"
          role="tabpanel"
          aria-labelledby={"feed-tab-" + activeCategory}
          aria-busy={loading}
        >
          {loading ? (
            <div className="feed-state" data-testid="feed-loading">
              <span className="spinner" aria-hidden="true" />
              <span className="eyebrow">LOADING CARDS</span>
              <h2>正在准备卡片…</h2>
              <p>内置卡来自静态文件；用户卡来自本机 IndexedDB。</p>
            </div>
          ) : builtinError && allItems.length === 0 ? (
            <div className="feed-state" data-testid="feed-error">
              <span className="state-icon state-icon-warm" aria-hidden="true">
                <IconAlert size={26} />
              </span>
              <span className="eyebrow">BUILTIN CARDS FAILED</span>
              <h2>内置卡暂时没加载出来</h2>
              <p>{builtinError}</p>
              <div className="state-actions">
                <button type="button" className="btn-primary" onClick={() => void loadBuiltins()}>
                  重新加载
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSheet({ kind: "library" })}
                >
                  打开卡库
                </button>
              </div>
            </div>
          ) : feedItems.length === 0 ? (
            <div className="feed-state" data-testid="feed-empty">
              <span className="state-icon" aria-hidden="true">
                <IconSparkles size={26} />
              </span>
              <span className="eyebrow">
                {allItems.length === 0 ? "NO CARDS YET" : "NOTHING HERE"}
              </span>
              <h2>{emptyCopy.title}</h2>
              <p>{emptyCopy.body}</p>
              <div className="state-actions">
                {allItems.length === 0 ? (
                  <>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setSheet({ kind: "import" })}
                    >
                      <IconUpload size={15} />
                      导入卡片
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() =>
                        setSheet({ kind: "creator", saveOrigin: "created" })
                      }
                    >
                      <IconPlus size={15} />
                      新建卡片
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setSheet({ kind: "ai" })}
                    >
                      <IconSparkles size={15} />
                      用 AI 生成
                    </button>
                  </>
                ) : (
                  <>
                    {(activeCategory !== "all" || onlyBuiltin) && (
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          setActiveCategory("all");
                          if (onlyBuiltin) setOnlyBuiltin(false);
                          resetForFilter();
                        }}
                      >
                        查看全部
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setSheet({ kind: "library" })}
                    >
                      打开卡库
                    </button>
                  </>
                )}
              </div>
              {allItems.length === 0 && (
                <p className="state-footnote">
                  首次打开会显示内置卡；如果这里为空，说明内置卡文件缺失。也可以导入一张自己的卡。
                </p>
              )}
            </div>
          ) : (
            <div
              className="feed-scroll"
              ref={feedScrollRef}
              onScroll={handleScroll}
              aria-label={activeCategoryLabel + "卡片，共 " + feedItems.length + " 张"}
              tabIndex={0}
            >
              {feedItems.map((entry, index) => (
                <CardShell
                  key={entry.key}
                  entry={entry}
                  active={index === activeIndex}
                  seen={Boolean(seen[entry.key])}
                  saved={Boolean(saved[entry.key])}
                  answer={answers[entry.key]}
                  onToggleSaved={() => handleToggleSaved(entry)}
                  onOpenPrediction={() => handleOpenPrediction(entry)}
                  onOpenExplanation={() => handleOpenExplanation(entry)}
                  onNext={handleNext}
                  onMenu={() => setSheet({ kind: "actions", key: entry.key })}
                  onTrust={() => void handleSetTrust(entry, true)}
                />
              ))}
            </div>
          )}
        </div>

        {sheet?.kind === "library" && (
          <LibrarySheet
            entries={allItems}
            hidden={hidden}
            seen={seen}
            saved={saved}
            onClose={handleClose}
            onImport={() => setSheet({ kind: "import" })}
            onCreate={() =>
              setSheet({
                kind: "creator",
                saveOrigin: "created",
                defaultCategory:
                  activeCategory === "all" ? "probability" : activeCategory,
              })
            }
            onAiGenerate={() => setSheet({ kind: "ai" })}
            onOpenCard={handleOpenCardFromLibrary}
            onExport={(entry) => setSheet({ kind: "export", key: entry.key })}
            onSaveCopy={(entry) => void handleSaveCopy(entry)}
            onEdit={(entry) =>
              setSheet({
                kind: "creator",
                initialPkg: entry.pkg,
                existingLocalId: entry.localId,
                saveOrigin: entry.origin === "ai" ? "ai" : "created",
                adaptedFrom: entry.adaptedFrom,
              })
            }
            onToggleTrust={(entry) => void handleSetTrust(entry, !entry.trusted)}
            onToggleHide={(entry) => void handleToggleHide(entry)}
            onDelete={(entry) => handleRequestDelete(entry)}
          />
        )}

        {sheet?.kind === "settings" && (
          <SettingsSheet
            aiSettings={aiSettings}
            apiKey={apiKey}
            onSave={(settings, key) => {
              const saved = saveAiSettings(settings);
              saveAiKey(saved, key);
              setAiSettings(saved);
              setApiKey(key.trim());
              setSheet(null);
              showToast("设置已保存", "success", 1800);
            }}
            onClearKey={() => {
              clearAiKey();
              setApiKey("");
            }}
            onClose={handleClose}
          />
        )}

        {sheet?.kind === "import" && (
          <ImportSheet
            onImported={(result) => void handleImported(result)}
            onClose={handleClose}
          />
        )}

        {sheet?.kind === "creator" && (
          <CreatorSheet
            initialPkg={sheet.initialPkg}
            existingLocalId={sheet.existingLocalId}
            saveOrigin={sheet.saveOrigin}
            adaptedFrom={sheet.adaptedFrom}
            defaultCategory={sheet.defaultCategory}
            onSaved={(localId, origin) => void handleCreatorSaved(localId, origin)}
            onClose={handleClose}
          />
        )}

        {sheet?.kind === "ai" && (
          <AiGenerateSheet
            settings={aiSettings}
            apiKey={apiKey}
            onSaveCard={handleSaveAiCard}
            onEditGenerated={(pkg) =>
              setSheet({
                kind: "creator",
                initialPkg: pkg,
                saveOrigin: "ai",
                adaptedFrom: "AI 生成",
              })
            }
            onOpenSettings={() => setSheet({ kind: "settings" })}
            onClose={handleClose}
          />
        )}

        {sheet?.kind === "export" && sheetEntry && (
          <ExportSheet entry={sheetEntry} onClose={handleClose} />
        )}

        {sheet?.kind === "prediction" && sheetEntry && (
          <PredictionSheet
            entry={sheetEntry}
            selected={answers[sheetEntry.key]}
            onSelect={(index) => handleSelectPrediction(sheetEntry.key, index)}
            onOpenExplanation={() => handleOpenExplanation(sheetEntry)}
            onClose={handleClose}
          />
        )}

        {sheet?.kind === "explanation" && sheetEntry && (
          <ExplanationSheet
            entry={sheetEntry}
            selected={answers[sheetEntry.key]}
            onClose={handleClose}
          />
        )}

        {sheet?.kind === "actions" && sheetEntry && (
          <CardMenuSheet
            entry={sheetEntry}
            hidden={Boolean(hidden[sheetEntry.key])}
            onExport={() => setSheet({ kind: "export", key: sheetEntry.key })}
            onSaveCopy={() => void handleSaveCopy(sheetEntry)}
            onEdit={() => {
              if (sheetEntry.origin === "created" || sheetEntry.origin === "ai") {
                setSheet({
                  kind: "creator",
                  initialPkg: sheetEntry.pkg,
                  existingLocalId: sheetEntry.localId,
                  saveOrigin: sheetEntry.origin === "ai" ? "ai" : "created",
                  adaptedFrom: sheetEntry.adaptedFrom,
                });
              }
            }}
            onToggleTrust={() => void handleSetTrust(sheetEntry, !sheetEntry.trusted, true)}
            onToggleHide={() => void handleToggleHide(sheetEntry, true)}
            onDelete={() => handleRequestDelete(sheetEntry, true)}
            onClose={handleClose}
          />
        )}

        {confirmDelete && (
          <ConfirmDialog
            title="从本机删除这张卡？"
            message={
              <div>
                <p>
                  <strong>{confirmDelete.pkg.title}</strong>
                </p>
                <p>
                  只删除这台设备上的本地卡记录，以及它的已看、收藏、隐藏、预测选择和信任状态。
                  这个操作不能撤销；没有云端副本。
                </p>
                {confirmDelete.sourceName && (
                  <p>原始文件：{confirmDelete.sourceName}。原文件不会被删除。</p>
                )}
              </div>
            }
            confirmLabel="删除"
            cancelLabel="取消"
            danger
            busy={deleting}
            onConfirm={() => void handleConfirmDelete()}
            onCancel={() => setConfirmDelete(null)}
            testId="delete-card-dialog"
          />
        )}

        <Toast toast={toast} onDismiss={dismissToast} />
      </div>

      <aside className="stage-side stage-side-right" aria-label="当前卡片流">
        <div className="stage-panel">
          <div className="stage-panel-head">
            <span className="stage-kicker">NOW IN FEED</span>
            <span className="stage-panel-tab">{activeCategoryLabel}</span>
          </div>
          <p className="stage-panel-rule">
            本机内置卡 + 你导入/制作/AI 生成的卡；没有在线目录，也没有推荐算法。
          </p>
          <div className="stage-panel-list">
            {feedItems.slice(0, 5).map((entry, index) => {
              const cat = categoryMeta(entry.pkg.category);
              return (
                <div className="stage-panel-item" key={entry.key}>
                  <span className="stage-panel-rank">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="stage-panel-text">
                    <strong>{entry.pkg.title}</strong>
                    <span>
                      {cat.label} · {entry.pkg.estimatedMinutes} 分钟 · {entry.origin}
                    </span>
                  </span>
                  <span
                    className={"stage-panel-dot" + (seen[entry.key] ? " is-seen" : "")}
                    title={seen[entry.key] ? "已看" : "未看"}
                  />
                </div>
              );
            })}
            {feedItems.length === 0 && (
              <div className="stage-panel-empty">这个筛选下还没有卡片。</div>
            )}
          </div>
          <div className="stage-panel-foot">
            <span>
              第 {feedItems.length === 0 ? 0 : activeIndex + 1} / {feedItems.length} 张
            </span>
            <span>
              已看 {seenCount} · 收藏 {savedCount}
            </span>
          </div>
          <div className="stage-panel-foot stage-panel-foot-secondary">
            <span>用户卡 {localCards.length} 张</span>
            <span>全部看过可点随机重刷</span>
          </div>
        </div>
        <div className="stage-source-note">
          <IconShield size={16} />
          <p>
            SimTok 不托管、不上传、不审核用户卡。导入/制作/AI 卡都未审核，默认点击后才在
            sandbox iframe 运行；只运行你信任的卡片。
          </p>
        </div>
      </aside>
    </div>
  );
}
