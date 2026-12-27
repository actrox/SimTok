"use client";

import { useMemo, useRef, useState } from "react";
import { auditStageHtml } from "@/lib/csp";
import {
  classifyImport,
  createLocalRecord,
  describeImport,
  parseCardPackageJson,
  replaceLocalRecord,
} from "@/lib/importExport";
import { putLocalCard, findLocalByPackageId } from "@/lib/storage";
import type { CardPackage, LocalCardRecord } from "@/lib/types/card";
import { CardValidationError } from "@/lib/validateCard";
import { Sheet } from "./Sheet";
import { StageFrame, type StageState } from "./StageFrame";
import { IconAlert, IconCheck, IconFile, IconLock, IconUpload } from "./icons";

export interface ImportSheetProps {
  onImported: (result: { localId: string; replaced: boolean; origin: "imported" }) => void;
  onClose: () => void;
}

type ConflictDialog =
  | { kind: "same-content"; existing: LocalCardRecord }
  | { kind: "conflict"; existing: LocalCardRecord };

export function ImportSheet({ onImported, onClose }: ImportSheetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pkg, setPkg] = useState<CardPackage | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<{ message: string; issues: string[] } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<StageState>("gate");
  const [previewNonce, setPreviewNonce] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<ConflictDialog | null>(null);

  const info = useMemo(() => (pkg ? describeImport(pkg, fileName) : null), [pkg, fileName]);
  const audit = useMemo(() => (pkg ? auditStageHtml(pkg.stage.html) : null), [pkg]);
  const previewReady = pkg !== null && previewState === "ready";

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSaveError(null);
    setDialog(null);
    setPkg(null);
    setFileName(file.name);
    setPreviewState("gate");
    try {
      if (file.size > 1024 * 1024) {
        throw new CardValidationError("文件超过 1 MB 的卡片包上限。");
      }
      const text = await file.text();
      const parsed = parseCardPackageJson(text);
      setPkg(parsed);
      setPreviewNonce((value) => value + 1);
    } catch (caught) {
      if (caught instanceof CardValidationError) {
        setError({ message: caught.message, issues: caught.issues.slice(0, 8) });
      } else {
        setError({
          message: caught instanceof Error ? caught.message : "读取文件失败。",
          issues: [],
        });
      }
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const performSave = async (
    mode: "add" | "replace" | "save-new",
    existing?: LocalCardRecord,
  ) => {
    if (!pkg) return;
    setBusy(true);
    setSaveError(null);
    try {
      let record: LocalCardRecord;
      let replaced = false;
      if (mode === "replace" && existing) {
        record = replaceLocalRecord(existing, pkg, fileName);
        replaced = true;
      } else if (mode === "save-new" && existing) {
        record = createLocalRecord(pkg, "imported", {
          sourceName: fileName,
          sourceId: existing.localId,
        });
      } else {
        record = createLocalRecord(pkg, "imported", { sourceName: fileName });
      }
      await putLocalCard(record);
      setDialog(null);
      onImported({ localId: record.localId, replaced, origin: "imported" });
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "写入本地卡库失败。");
    } finally {
      setBusy(false);
    }
  };

  const handleImportClick = async () => {
    if (!pkg || !previewReady || busy) return;
    setSaveError(null);
    try {
      const candidates = await findLocalByPackageId(pkg.id);
      const classification = await classifyImport(pkg, candidates);
      if (classification.kind === "new") {
        await performSave("add");
        return;
      }
      if (classification.kind === "same-content") {
        setDialog({ kind: "same-content", existing: classification.existing });
        return;
      }
      setDialog({ kind: "conflict", existing: classification.existing });
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "检查卡片冲突失败。");
    }
  };

  const chooseSaveNew = async () => {
    if (!dialog) return;
    await performSave("save-new", dialog.existing);
  };

  const chooseReplace = async () => {
    if (!dialog) return;
    await performSave("replace", dialog.existing);
  };

  return (
    <>
      <Sheet
      title="导入卡片"
      eyebrow="IMPORT .SIMTOK.JSON"
      onClose={onClose}
      testId="import-sheet"
      footer={
        <div className="sheet-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            {pkg ? "换一个文件" : "选择文件"}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleImportClick()}
            disabled={!previewReady || busy}
            title={previewReady ? "写入本地卡库" : "先选择文件并运行预览"}
            data-testid="import-save"
          >
            {busy ? "导入中…" : "导入到本机"}
          </button>
        </div>
      }
    >
      <div className="import-body">
        <input
          ref={inputRef}
          type="file"
          accept=".json,.simtok.json,application/json"
          hidden
          onChange={(event) => void handleFile(event.target.files?.[0])}
          data-testid="import-file-input"
        />

        <button
          type="button"
          className="import-drop"
          onClick={() => inputRef.current?.click()}
          data-testid="import-pick"
        >
          <span className="import-drop-icon" aria-hidden="true">
            <IconUpload size={22} />
          </span>
          <span>
            <strong>{fileName || "选择一张 .simtok.json 卡片"}</strong>
            <small>单文件，≤ 1 MB。读取只发生在你的浏览器里。</small>
          </span>
        </button>

        <p className="import-warning">
          <IconAlert size={14} />
          导入卡默认未审核、未信任，不会自动运行。只运行你认识或信任的来源；应用不托管、
          不审核、也不为你分发卡片。
        </p>

        {error && (
          <div className="form-error" role="alert" data-testid="import-error">
            <IconAlert size={16} />
            <div>
              <strong>{error.message}</strong>
              {error.issues.length > 0 && (
                <ul>
                  {error.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
        {saveError && (
          <div className="form-error" role="alert">
            <IconAlert size={16} />
            <div>
              <strong>{saveError}</strong>
            </div>
          </div>
        )}

        {pkg && info && (
          <>
            <section className="import-info" data-testid="import-info">
              <div className="import-info-head">
                <span className="eyebrow">PREVIEW</span>
                <span className="import-size">{info.sizeKb} KB</span>
              </div>
              <h3>{pkg.title}</h3>
              <p>{pkg.subtitle}</p>
              <dl className="import-meta">
                <div>
                  <dt>作者</dt>
                  <dd>{info.author}</dd>
                </div>
                <div>
                  <dt>许可</dt>
                  <dd>{info.license}</dd>
                </div>
                <div>
                  <dt>AI</dt>
                  <dd>{info.aiGenerated ? `AI 生成${info.aiProvider ? " · " + info.aiProvider : ""}` : "未标记为 AI"}</dd>
                </div>
                <div>
                  <dt>来源</dt>
                  <dd>用户卡 · 未审核</dd>
                </div>
              </dl>
              {pkg.prediction && (
                <div className="import-prediction">
                  <span className="eyebrow">PREDICTION</span>
                  <p>{pkg.prediction.question}</p>
                </div>
              )}
              <p className="import-note">{info.note}</p>
              {info.aiGenerated && (
                <p className="import-note">
                  这张卡标有 AI 生成内容；即使元数据写了审核人，导入后也不会获得“已审核”徽章。
                </p>
              )}
              {audit && audit.warnings.length > 0 && (
                <div className="import-audit" data-testid="import-audit">
                  <strong>安全提示</strong>
                  <ul>
                    {audit.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                  <small>沙箱 + CSP 会尝试阻止这些行为，但不能消除所有残余风险。</small>
                </div>
              )}
            </section>

            <section className="import-preview-section">
              <div className="import-preview-head">
                <h3>沙箱预览</h3>
                <span className="eyebrow">CLICK TO RUN</span>
              </div>
              <div className="import-preview-frame">
                <StageFrame
                  key={previewNonce}
                  pkg={pkg}
                  mode="preview"
                  active
                  onStateChange={setPreviewState}
                  testId="import-preview"
                />
              </div>
              <p className={"preview-status" + (previewReady ? " is-ready" : "")} data-testid="import-preview-status">
                {previewReady ? (
                  <>
                    <IconCheck size={14} /> 预览已运行并回报 ready。确认后可以导入。
                  </>
                ) : (
                  "点击预览区的“运行预览”；确认卡片可以运行并发出 ready 后再导入。"
                )}
              </p>
            </section>
          </>
        )}

        {!pkg && !error && (
          <div className="import-empty-hint">
            <IconFile size={16} />
            <p>选择文件后会显示标题、作者、许可、AI 标记、内容哈希冲突与沙箱预览。</p>
          </div>
        )}

        <p className="import-responsibility">
          <IconLock size={14} />
          导入不会上传任何内容。文件只留在本机；已导入的卡片可以随时删除。
        </p>
      </div>

      </Sheet>

      {dialog && (
        <div className="confirm-backdrop">
          <div className="confirm-card" role="alertdialog" aria-modal="true" data-testid="import-conflict-dialog">
            <h2>
              {dialog.kind === "same-content" ? "已存在相同卡片" : "已存在不同内容"}
            </h2>
            <div className="confirm-message">
              <p>
                本地卡库中已经有一张 id 相同的卡片：
                <b>{dialog.existing.pkg.title}</b>
              </p>
              {dialog.kind === "same-content" ? (
                <p>内容哈希一致。可以跳过，或用这次导入重新写入（仍为未信任）。</p>
              ) : (
                <p>
                  内容不一致。可以替换原有的本地卡，或另存为新卡（保留新本地 id，
                  不会覆盖原来的卡）。
                </p>
              )}
            </div>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setDialog(null)}
                disabled={busy}
                data-testid="import-conflict-cancel"
              >
                {dialog.kind === "same-content" ? "跳过" : "取消"}
              </button>
              {dialog.kind === "conflict" && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void chooseSaveNew()}
                  disabled={busy}
                  data-testid="import-conflict-save-new"
                >
                  另存为新卡
                </button>
              )}
              <button
                type="button"
                className="btn-primary"
                onClick={() => void chooseReplace()}
                disabled={busy}
                data-testid="import-conflict-replace"
              >
                {busy ? "处理中…" : "替换"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
