"use client";

import { useMemo, useState } from "react";
import { cardBadges, isExportable } from "@/lib/library";
import {
  SIM_CATEGORIES,
  categoryMeta,
  type CardEntry,
  type Provenance,
  type SimCategory,
} from "@/lib/types/card";
import { Sheet } from "./Sheet";
import {
  IconCopy,
  IconDownload,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconSearch,
  IconShield,
  IconSparkles,
  IconStar,
  IconTrash,
  IconUpload,
} from "./icons";

type LibraryTab = "all" | Provenance;

const TABS: { id: LibraryTab; label: string; origin?: Provenance }[] = [
  { id: "all", label: "全部" },
  { id: "builtin", label: "内置", origin: "builtin" },
  { id: "created", label: "我的", origin: "created" },
  { id: "imported", label: "导入", origin: "imported" },
  { id: "ai", label: "AI", origin: "ai" },
];

export interface LibrarySheetProps {
  entries: CardEntry[];
  hidden: Record<string, boolean>;
  seen: Record<string, number>;
  saved: Record<string, number>;
  onClose: () => void;
  onImport: () => void;
  onCreate: () => void;
  onAiGenerate: () => void;
  onOpenCard: (entry: CardEntry) => void;
  onExport: (entry: CardEntry) => void;
  onSaveCopy: (entry: CardEntry) => void;
  onEdit: (entry: CardEntry) => void;
  onToggleTrust: (entry: CardEntry) => void;
  onToggleHide: (entry: CardEntry) => void;
  onDelete: (entry: CardEntry) => void;
}

export function LibrarySheet({
  entries,
  hidden,
  seen,
  saved,
  onClose,
  onImport,
  onCreate,
  onAiGenerate,
  onOpenCard,
  onExport,
  onSaveCopy,
  onEdit,
  onToggleTrust,
  onToggleHide,
  onDelete,
}: LibrarySheetProps) {
  const [tab, setTab] = useState<LibraryTab>("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SimCategory | "all">("all");

  const counts = useMemo(() => {
    const result: Record<LibraryTab, number> = {
      all: entries.length,
      builtin: 0,
      created: 0,
      imported: 0,
      ai: 0,
    };
    for (const entry of entries) result[entry.origin] += 1;
    return result;
  }, [entries]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const tabOrigin = TABS.find((item) => item.id === tab)?.origin;
    return entries.filter((entry) => {
      if (tabOrigin && entry.origin !== tabOrigin) return false;
      if (category !== "all" && entry.pkg.category !== category) return false;
      if (!needle) return true;
      return (
        entry.pkg.title.toLowerCase().includes(needle) ||
        entry.pkg.subtitle.toLowerCase().includes(needle) ||
        entry.pkg.tags.some((tag) => tag.toLowerCase().includes(needle))
      );
    });
  }, [entries, query, tab, category]);

  return (
    <Sheet title="卡库" eyebrow="YOUR LIBRARY" onClose={onClose} testId="library-sheet">
      <div className="library-toolbar">
        <button type="button" className="btn-primary library-create" onClick={onCreate} data-testid="library-create">
          <IconPlus size={15} />
          新建卡片
        </button>
        <button type="button" className="btn-secondary" onClick={onImport} data-testid="library-import">
          <IconUpload size={15} />
          导入
        </button>
        <button type="button" className="btn-secondary" onClick={onAiGenerate} data-testid="library-ai">
          <IconSparkles size={15} />
          AI 生成
        </button>
      </div>
      <p className="library-lead">
        这里没有公共目录、上传或推荐。内置卡随应用发布；我的/导入/AI 卡只保存在这台设备。
      </p>

      <div className="library-tabs" role="tablist" aria-label="卡库来源">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={"library-tab" + (tab === item.id ? " is-active" : "")}
            onClick={() => setTab(item.id)}
            data-testid={"library-tab-" + item.id}
          >
            {item.label}
            <span>{counts[item.id]}</span>
          </button>
        ))}
      </div>

      <div className="library-filters">
        <label className="library-search">
          <IconSearch size={15} />
          <span className="sr-only">搜索卡库</span>
          <input
            type="search"
            value={query}
            placeholder="搜索标题或标签"
            onChange={(event) => setQuery(event.target.value)}
            data-testid="library-search"
          />
        </label>
        <select
          className="library-category"
          value={category}
          aria-label="按分类筛选"
          onChange={(event) => setCategory(event.target.value as SimCategory | "all")}
          data-testid="library-category"
        >
          <option value="all">全部分类</option>
          {SIM_CATEGORIES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {visible.length === 0 ? (
        <div className="library-empty" data-testid="library-empty">
          <span className="library-empty-icon" aria-hidden="true">
            <IconSearch size={22} />
          </span>
          <strong>{query ? "没有匹配的卡片" : "这里还是空的"}</strong>
          <p>
            {query
              ? "换一个关键词，或者清除筛选。"
              : "导入一张 .simtok.json，或新建一张自己的卡。内置卡不占用你的本地卡库。"}
          </p>
          {!query && tab === "all" && (
            <button type="button" className="btn-secondary btn-small" onClick={onImport}>
              导入一张卡
            </button>
          )}
        </div>
      ) : (
        <div className="library-list">
          {visible.map((entry) => {
            const { pkg } = entry;
            const cat = categoryMeta(pkg.category);
            const hiddenCard = Boolean(hidden[entry.key]);
            const local = entry.origin !== "builtin";
            const canEdit = entry.origin === "created" || entry.origin === "ai";
            const copyLabel =
              entry.origin === "builtin"
                ? "复制为我的卡"
                : entry.origin === "imported"
                  ? "另存为我的卡"
                  : "复制副本";
            const isSeen = Boolean(seen[entry.key]);
            const isSaved = Boolean(saved[entry.key]);
            return (
              <article
                key={entry.key}
                className={"library-item" + (hiddenCard ? " is-hidden-card" : "")}
                data-testid="library-item"
                data-card-key={entry.key}
                data-origin={entry.origin}
              >
                <div className="library-item-head">
                  <span className="category-pill">
                    <i style={{ background: cat.accent }} aria-hidden="true" />
                    {cat.label}
                  </span>
                  <span className="library-item-version">v{pkg.version}</span>
                  {isSeen && (
                    <span className="library-state">
                      <IconEye size={12} /> 已看
                    </span>
                  )}
                  {isSaved && (
                    <span className="library-state library-state-star">
                      <IconStar size={12} filled /> 收藏
                    </span>
                  )}
                  {hiddenCard && (
                    <span className="library-state library-state-hidden">
                      <IconEyeOff size={12} /> 已隐藏
                    </span>
                  )}
                </div>
                <h3 className="library-item-title">{pkg.title}</h3>
                <p className="library-item-subtitle">{pkg.subtitle}</p>
                <div className="library-item-badges">
                  {cardBadges(entry).map((badge) => (
                    <span key={badge.kind + badge.text} className={"source-badge source-" + badge.kind}>
                      {badge.text}
                    </span>
                  ))}
                  <span className={"trust-pill" + (entry.trusted ? " is-trusted" : "")}>
                    {entry.trusted ? "已信任 · 自动运行" : "未信任 · 首次点击运行"}
                  </span>
                </div>
                <p className="library-item-note">
                  {pkg.estimatedMinutes} 分钟 · {pkg.tags.slice(0, 3).map((tag) => "#" + tag).join(" ")}
                </p>
                <div className="library-actions">
                  <button
                    type="button"
                    className="lib-action lib-action-primary"
                    onClick={() => onOpenCard(entry)}
                    disabled={hiddenCard}
                    title={hiddenCard ? "先取消隐藏，才能打开" : "在 feed 中打开"}
                    data-testid="library-action-open"
                  >
                    打开
                  </button>
                  <button
                    type="button"
                    className="lib-action"
                    onClick={() => onExport(entry)}
                    disabled={!isExportable(pkg)}
                    title={isExportable(pkg) ? "导出 .simtok.json" : "meta.exportable=false"}
                    data-testid="library-action-export"
                  >
                    <IconDownload size={13} /> 导出
                  </button>
                  <button
                    type="button"
                    className="lib-action"
                    onClick={() => onSaveCopy(entry)}
                    data-testid="library-action-copy"
                  >
                    <IconCopy size={13} /> {copyLabel}
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      className="lib-action"
                      onClick={() => onEdit(entry)}
                      data-testid="library-action-edit"
                    >
                      <IconEdit size={13} /> 编辑
                    </button>
                  )}
                  {local && (
                    <button
                      type="button"
                      className="lib-action"
                      onClick={() => onToggleTrust(entry)}
                      data-testid="library-action-trust"
                    >
                      <IconShield size={13} />
                      {entry.trusted ? "撤销信任" : "信任"}
                    </button>
                  )}
                  {!local && (
                    <button
                      type="button"
                      className="lib-action"
                      onClick={() => onToggleHide(entry)}
                      data-testid="library-action-hide"
                    >
                      {hiddenCard ? <IconEye size={13} /> : <IconEyeOff size={13} />}
                      {hiddenCard ? "取消隐藏" : "隐藏"}
                    </button>
                  )}
                  {local && (
                    <button
                      type="button"
                      className="lib-action lib-action-danger"
                      onClick={() => onDelete(entry)}
                      data-testid="library-action-delete"
                    >
                      <IconTrash size={13} /> 删除
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="library-recap">
        <IconShield size={14} />
        SimTok 不上传、不托管、不推荐用户卡。用户卡/AI 卡未经审核；只运行你信任的卡片。
      </p>
    </Sheet>
  );
}
