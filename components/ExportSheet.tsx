"use client";

import { useEffect, useMemo, useState } from "react";
import {
  canShareCardPackage,
  downloadCardPackage,
  shareCardPackage,
} from "@/lib/cardFiles";
import {
  exportFileName,
  prepareExport,
  serializeCardPackage,
} from "@/lib/importExport";
import { authorLine, cardBadges, cardProvenanceNote, isExportable, licenseLine } from "@/lib/library";
import type { CardEntry } from "@/lib/types/card";
import { CardValidationError } from "@/lib/validateCard";
import { Sheet } from "./Sheet";
import { IconAlert, IconCheck, IconDownload, IconShare } from "./icons";

export interface ExportSheetProps {
  entry: CardEntry;
  onClose: () => void;
}

export function ExportSheet({ entry, onClose }: ExportSheetProps) {
  const { pkg } = entry;
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const exportable = isExportable(pkg);

  useEffect(() => {
    setCanShare(canShareCardPackage());
  }, []);

  const exported = useMemo(() => {
    if (!exportable) return null;
    try {
      return prepareExport(pkg);
    } catch {
      return null;
    }
  }, [pkg, exportable]);

  const fileName = exported ? exportFileName(exported) : "—";
  const sizeKb = exported
    ? Math.round(new TextEncoder().encode(serializeCardPackage(exported)).length / 10.24) / 100
    : 0;
  const badges = cardBadges(entry);

  const handleDownload = async () => {
    setStatus(null);
    setBusy(true);
    try {
      const result = await downloadCardPackage(pkg);
      setStatus({
        kind: "ok",
        text:
          result === "cancelled"
            ? "已取消分享。"
            : result === "shared"
              ? "已打开系统分享面板。"
              : "已生成下载文件。请通过你自己的渠道发送。",
      });
    } catch (caught) {
      setStatus({
        kind: "error",
        text:
          caught instanceof CardValidationError
            ? caught.issues[0] ?? caught.message
            : caught instanceof Error
              ? caught.message
              : "导出失败。",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setStatus(null);
    setBusy(true);
    try {
      const result = await shareCardPackage(pkg);
      setStatus({
        kind: "ok",
        text: result === "cancelled" ? "已取消分享。" : "已打开系统分享面板。",
      });
    } catch (caught) {
      setStatus({
        kind: "error",
        text: caught instanceof Error ? caught.message : "分享失败。",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="导出卡片"
      eyebrow="PORTABLE CARD FILE"
      onClose={onClose}
      testId="export-sheet"
      footer={
        <div className="sheet-actions">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            关闭
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleDownload()}
            disabled={!exportable || busy}
            data-testid="export-download"
          >
            <IconDownload size={14} />
            {busy ? "处理中…" : "下载 .simtok.json"}
          </button>
        </div>
      }
    >
      <div className="export-body">
        <div className="export-file">
          <span className="export-file-icon" aria-hidden="true">
            <IconDownload size={22} />
          </span>
          <div>
            <strong>{fileName}</strong>
            <small>{exported ? `${sizeKb} KB · JSON · utf-8` : "不可导出"}</small>
          </div>
        </div>

        <div className="card-badges">
          {badges.map((badge) => (
            <span key={badge.kind + badge.text} className={"source-badge source-" + badge.kind}>
              {badge.text}
            </span>
          ))}
        </div>

        <h3>{pkg.title}</h3>
        <p className="export-author">
          {authorLine(pkg)} · {licenseLine(pkg)}
        </p>
        <p className="export-note">{cardProvenanceNote(entry)}</p>

        {!exportable && (
          <div className="form-error" role="alert">
            <IconAlert size={16} />
            <div>
              <strong>这张卡设置了 meta.exportable=false，不能导出。</strong>
              <p>许可可能不允许再分发；请尊重作者设置。</p>
            </div>
          </div>
        )}

        <div className="export-checklist">
          <h3>文件里有什么</h3>
          <ul>
            <li>
              <IconCheck size={14} /> 标题、分类、预测、解释、来源、作者、许可、stage.html
            </li>
            <li>
              <IconCheck size={14} /> 一个可独立运行的 .simtok.json 卡片包
            </li>
          </ul>
          <h3>文件里没有什么</h3>
          <ul>
            <li>
              <IconCheck size={14} /> AI key、API 设置
            </li>
            <li>
              <IconCheck size={14} /> 已看、收藏、隐藏、预测选择、trusted、本地 id
            </li>
          </ul>
        </div>

        <div className="export-actions-row">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => void handleShare()}
            disabled={!exportable || busy || !canShare}
            title={canShare ? "调用系统文件分享" : "此浏览器不支持文件分享，请下载"}
            data-testid="export-share"
          >
            <IconShare size={14} />
            系统分享文件
          </button>
        </div>

        <p className="export-responsibility">
          {canShare
            ? "分享由你主动触发；SimTok 不生成链接，也不上传文件。"
            : "当前环境不支持文件分享，请下载后通过微信/AirDrop/邮件/网盘自行发送。"}
        </p>

        {status && (
          <p className={"settings-status is-" + status.kind} role="status" data-testid="export-status">
            {status.kind === "ok" ? <IconCheck size={14} /> : <IconAlert size={14} />}
            {status.text}
          </p>
        )}

        <p className="export-responsibility">
          接收方导入后会成为“用户卡 · 未审核”，即使包里带着内置卡的审核信息，
          也不会自动获得“已审核”徽章或信任。
        </p>
      </div>
    </Sheet>
  );
}
