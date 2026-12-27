"use client";

import { cardBadges, isExportable } from "@/lib/library";
import { categoryMeta, type CardEntry } from "@/lib/types/card";
import { Sheet } from "./Sheet";
import {
  IconAlert,
  IconCopy,
  IconDownload,
  IconEdit,
  IconEye,
  IconLock,
  IconShield,
  IconTrash,
  IconUpload,
} from "./icons";

export interface CardMenuSheetProps {
  entry: CardEntry;
  hidden: boolean;
  onExport: () => void;
  onSaveCopy: () => void;
  onEdit: () => void;
  onToggleTrust: () => void;
  onToggleHide: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function CardMenuSheet({
  entry,
  hidden,
  onExport,
  onSaveCopy,
  onEdit,
  onToggleTrust,
  onToggleHide,
  onDelete,
  onClose,
}: CardMenuSheetProps) {
  const { pkg } = entry;
  const cat = categoryMeta(pkg.category);
  const badges = cardBadges(entry);
  const exportable = isExportable(pkg);
  const local = entry.origin !== "builtin";
  const canEdit = entry.origin === "created" || entry.origin === "ai";
  const copyLabel =
    entry.origin === "builtin"
      ? "复制为我的卡"
      : entry.origin === "imported"
        ? "另存为我的卡"
        : "复制副本";

  return (
    <Sheet title="卡片操作" eyebrow="CARD MENU" onClose={onClose} testId="card-menu-sheet">
      <div className="card-menu">
        <div className="card-menu-head" style={{ borderColor: cat.accent + "33" }}>
          <span className="category-pill">
            <i style={{ background: cat.accent }} aria-hidden="true" />
            {cat.label}
          </span>
          <h3>{pkg.title}</h3>
          <div className="card-badges">
            {badges.map((badge) => (
              <span key={badge.kind + badge.text} className={"source-badge source-" + badge.kind}>
                {badge.text}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="menu-row"
          onClick={onExport}
          disabled={!exportable}
          data-testid="menu-export"
        >
          <IconDownload size={18} />
          <span>
            <strong>导出 .simtok.json</strong>
            <small>
              {exportable
                ? "只导出卡片包，不含 key、已看、收藏或信任状态。"
                : "这张卡设置 meta.exportable=false，不能导出。"}
            </small>
          </span>
        </button>

        <button type="button" className="menu-row" onClick={onSaveCopy} data-testid="menu-save-copy">
          <IconCopy size={18} />
          <span>
            <strong>{copyLabel}</strong>
            <small>生成本地副本；不修改原卡。许可与作者信息会保留。</small>
          </span>
        </button>

        {canEdit && (
          <button type="button" className="menu-row" onClick={onEdit} data-testid="menu-edit">
            <IconEdit size={18} />
            <span>
              <strong>编辑元数据与舞台</strong>
              <small>修改标题、解释、预测和 HTML；保存前需要重新预览。</small>
            </span>
          </button>
        )}

        {local && (
          <button
            type="button"
            className="menu-row"
            onClick={onToggleTrust}
            data-testid="menu-toggle-trust"
          >
            {entry.trusted ? <IconLock size={18} /> : <IconShield size={18} />}
            <span>
              <strong>{entry.trusted ? "撤销信任" : "信任此卡"}</strong>
              <small>
                {entry.trusted
                  ? "撤销后舞台会停止，并重新显示运行确认。"
                  : "信任后，这张卡的舞台会自动运行；可随时撤销。"}
              </small>
            </span>
          </button>
        )}

        {!local && (
          <button type="button" className="menu-row" onClick={onToggleHide} data-testid="menu-toggle-hide">
            {hidden ? <IconEye size={18} /> : <IconAlert size={18} />}
            <span>
              <strong>{hidden ? "取消隐藏" : "隐藏这张卡"}</strong>
              <small>只影响本机 feed；内置卡不会被删除，可到卡库恢复。</small>
            </span>
          </button>
        )}

        {local && (
          <button
            type="button"
            className="menu-row menu-row-danger"
            onClick={onDelete}
            data-testid="menu-delete"
          >
            <IconTrash size={18} />
            <span>
              <strong>从本机删除</strong>
              <small>删除本地卡片以及它的已看/收藏/信任记录；没有云端副本。</small>
            </span>
          </button>
        )}

        <p className="menu-responsibility">
          <IconUpload size={14} />
          SimTok 没有上传、公共卡片库或服务器分发。分享文件由你自己完成。
        </p>
      </div>
    </Sheet>
  );
}
