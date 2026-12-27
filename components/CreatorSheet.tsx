"use client";

import { useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  buildEditorPackage,
  emptyEditorForm,
  formFromPackage,
  newAiPackageId,
  newMinePackageId,
  type EditorForm,
} from "@/lib/editor";
import { getLocalCard, putLocalCard } from "@/lib/storage";
import { BASIC_STAGE_TEMPLATE } from "@/lib/templates";
import { CardValidationError } from "@/lib/validateCard";
import {
  SIM_CATEGORIES,
  type CardPackage,
  type LocalCardRecord,
  type SimCategory,
} from "@/lib/types/card";
import { Sheet } from "./Sheet";
import { StageFrame, type StageState } from "./StageFrame";
import { IconAlert, IconCheck, IconSparkles } from "./icons";

export interface CreatorSheetProps {
  initialPkg?: CardPackage | null;
  existingLocalId?: string;
  saveOrigin: "created" | "ai";
  adaptedFrom?: string;
  defaultCategory?: SimCategory;
  onSaved: (localId: string, origin: "created" | "ai") => void;
  onClose: () => void;
}

function previewOptions(raw: string): string[] {
  return raw
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function CreatorSheet({
  initialPkg,
  existingLocalId,
  saveOrigin,
  adaptedFrom,
  defaultCategory,
  onSaved,
  onClose,
}: CreatorSheetProps) {
  const [form, setForm] = useState<EditorForm>(() =>
    initialPkg ? formFromPackage(initialPkg) : emptyEditorForm(defaultCategory),
  );
  const [previewPkg, setPreviewPkg] = useState<CardPackage | null>(null);
  const [previewState, setPreviewState] = useState<StageState>("gate");
  const [previewNonce, setPreviewNonce] = useState(0);
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const idRef = useRef(
    initialPkg?.id ??
      (saveOrigin === "ai" ? newAiPackageId() : newMinePackageId()),
  );
  const createdAtRef = useRef(initialPkg?.meta.createdAt ?? Date.now());
  const versionRef = useRef(
    existingLocalId && initialPkg ? initialPkg.version + 1 : initialPkg?.version ?? 1,
  );

  const previewReady = previewPkg !== null && previewState === "ready";
  const options = useMemo(() => previewOptions(form.predictionOptions), [form.predictionOptions]);

  const patch = (next: Partial<EditorForm>) => {
    setForm((current) => ({ ...current, ...next }));
    setPreviewPkg(null);
    setPreviewState("gate");
    setIssues([]);
    setSaveError(null);
  };

  const handlePreview = (event?: FormEvent) => {
    event?.preventDefault();
    setSaveError(null);
    setIssues([]);
    try {
      const pkg = buildEditorPackage(form, {
        id: idRef.current,
        version: versionRef.current,
        createdAt: createdAtRef.current,
        updatedAt: Date.now(),
        origin: saveOrigin,
        metaBase: initialPkg?.meta,
      });
      setPreviewPkg(pkg);
      setPreviewNonce((value) => value + 1);
      setPreviewState("gate");
    } catch (caught) {
      if (caught instanceof CardValidationError) {
        setPreviewPkg(null);
        setIssues(
          caught.issues.length > 0 ? caught.issues : [caught.message],
        );
      } else {
        setPreviewPkg(null);
        setIssues([caught instanceof Error ? caught.message : "表单校验失败。"]);
      }
    }
  };

  const handleSave = async () => {
    if (!previewPkg || !previewReady) return;
    setBusy(true);
    setSaveError(null);
    try {
      let record: LocalCardRecord;
      if (existingLocalId) {
        const existing = await getLocalCard(existingLocalId);
        if (!existing) throw new Error("找不到要编辑的本地卡片；它可能已被删除。");
        record = {
          ...existing,
          packageId: previewPkg.id,
          pkg: previewPkg,
          origin: saveOrigin,
          adaptedFrom: existing.adaptedFrom ?? adaptedFrom,
          updatedAt: Date.now(),
        };
      } else {
        const now = Date.now();
        record = {
          localId: cryptoRandomId(),
          packageId: previewPkg.id,
          pkg: previewPkg,
          origin: saveOrigin,
          trusted: false,
          adaptedFrom,
          importedAt: now,
          updatedAt: now,
        };
      }
      await putLocalCard(record);
      onSaved(record.localId, saveOrigin);
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "保存失败。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={initialPkg ? "编辑卡片" : "新建卡片"}
      eyebrow={saveOrigin === "ai" ? "AI DRAFT · REVIEW" : "CREATE"}
      onClose={onClose}
      testId="creator-sheet"
      footer={
        <div className="sheet-actions">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleSave()}
            disabled={!previewReady || busy}
            title={previewReady ? "保存到本机卡库" : "先在下面运行预览"}
            data-testid="creator-save"
          >
            {busy ? "保存中…" : initialPkg ? "保存修改" : "保存到卡库"}
          </button>
        </div>
      }
    >
      <form className="editor-form" onSubmit={handlePreview}>
        {(issues.length > 0 || saveError) && (
          <div className="form-error" role="alert" data-testid="creator-error">
            <IconAlert size={16} />
            <div>
              <strong>{saveError ?? "还不能预览，请检查这些字段："}</strong>
              {issues.length > 0 && (
                <ul>
                  {issues.slice(0, 8).map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <section className="editor-section">
          <h3>基本信息</h3>
          <label className="field">
            <span>标题</span>
            <input
              value={form.title}
              onChange={(event) => patch({ title: event.target.value })}
              placeholder="例如：阳性，就一定是患病吗？"
              data-testid="creator-title"
            />
          </label>
          <label className="field">
            <span>副标题</span>
            <input
              value={form.subtitle}
              onChange={(event) => patch({ subtitle: event.target.value })}
              placeholder="一句话说明这张卡能玩什么"
              data-testid="creator-subtitle"
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span>分类</span>
              <select
                value={form.category}
                onChange={(event) => patch({ category: event.target.value as SimCategory })}
                data-testid="creator-category"
              >
                {SIM_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>难度</span>
              <select
                value={form.difficulty}
                onChange={(event) =>
                  patch({ difficulty: event.target.value as EditorForm["difficulty"] })
                }
                data-testid="creator-difficulty"
              >
                <option value="1">1 · 轻松</option>
                <option value="2">2 · 想一想</option>
                <option value="3">3 · 反直觉</option>
              </select>
            </label>
            <label className="field">
              <span>预计分钟</span>
              <select
                value={form.estimatedMinutes}
                onChange={(event) =>
                  patch({ estimatedMinutes: event.target.value as EditorForm["estimatedMinutes"] })
                }
                data-testid="creator-minutes"
              >
                <option value="1">1 分钟</option>
                <option value="2">2 分钟</option>
                <option value="3">3 分钟</option>
              </select>
            </label>
          </div>
          <label className="field">
            <span>标签（逗号分隔）</span>
            <input
              value={form.tags}
              onChange={(event) => patch({ tags: event.target.value })}
              placeholder="bayes, base-rate"
              data-testid="creator-tags"
            />
          </label>
          <label className="field">
            <span>一句话问题（可选）</span>
            <input
              value={form.prompt}
              onChange={(event) => patch({ prompt: event.target.value })}
              placeholder="拖动基础率，看看后验概率"
              data-testid="creator-prompt"
            />
          </label>
        </section>

        <section className="editor-section">
          <div className="editor-section-head">
            <h3>预测题（可选）</h3>
            <label className="inline-toggle">
              <input
                type="checkbox"
                checked={form.hasPrediction}
                onChange={(event) => patch({ hasPrediction: event.target.checked })}
                data-testid="creator-has-prediction"
              />
              包含预测题
            </label>
          </div>
          {form.hasPrediction && (
            <>
              <label className="field">
                <span>问题</span>
                <input
                  value={form.predictionQuestion}
                  onChange={(event) => patch({ predictionQuestion: event.target.value })}
                  data-testid="creator-prediction-question"
                />
              </label>
              <label className="field">
                <span>选项（每行一个，2–4 个）</span>
                <textarea
                  rows={3}
                  value={form.predictionOptions}
                  onChange={(event) => patch({ predictionOptions: event.target.value })}
                  data-testid="creator-prediction-options"
                />
              </label>
              <label className="field">
                <span>正确答案</span>
                <select
                  value={form.predictionAnswer}
                  onChange={(event) => patch({ predictionAnswer: event.target.value })}
                  data-testid="creator-prediction-answer"
                >
                  {(options.length > 0 ? options : ["请先填写选项"]).map((option, index) => (
                    <option key={option + index} value={String(index)}>
                      {String.fromCharCode(65 + index)} · {option}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </section>

        <section className="editor-section">
          <h3>解释</h3>
          <label className="field">
            <span>一句话 aha（headline）</span>
            <input
              value={form.headline}
              onChange={(event) => patch({ headline: event.target.value })}
              data-testid="creator-headline"
            />
          </label>
          <label className="field">
            <span>正文（Markdown，2–4 段）</span>
            <textarea
              rows={6}
              value={form.body}
              onChange={(event) => patch({ body: event.target.value })}
              data-testid="creator-body"
            />
          </label>
          <label className="field">
            <span>takeaway（一句带走）</span>
            <input
              value={form.takeaway}
              onChange={(event) => patch({ takeaway: event.target.value })}
              data-testid="creator-takeaway"
            />
          </label>
          <label className="field">
            <span>tryThis（可选：再试一下）</span>
            <input
              value={form.tryThis}
              onChange={(event) => patch({ tryThis: event.target.value })}
              data-testid="creator-try"
            />
          </label>
          <label className="field">
            <span>来源（每行一个；可写“标题 | https://…”）</span>
            <textarea
              rows={3}
              value={form.sources}
              onChange={(event) => patch({ sources: event.target.value })}
              data-testid="creator-sources"
            />
          </label>
        </section>

        <section className="editor-section">
          <h3>作者与许可</h3>
          <div className="field-row">
            <label className="field">
              <span>作者名（可选）</span>
              <input
                value={form.authorName}
                onChange={(event) => patch({ authorName: event.target.value })}
                data-testid="creator-author-name"
              />
            </label>
            <label className="field">
              <span>联系方式（可选）</span>
              <input
                value={form.authorContact}
                onChange={(event) => patch({ authorContact: event.target.value })}
                data-testid="creator-author-contact"
              />
            </label>
          </div>
          <label className="field">
            <span>许可（可选）</span>
            <input
              value={form.license}
              onChange={(event) => patch({ license: event.target.value })}
              placeholder="例如 CC BY 4.0 / 保留所有权利"
              data-testid="creator-license"
            />
          </label>
          <p className="field-note">
            作者与许可是你自己填写的声明，不是应用审核。默认不表示“可自由传播”；
            导出前请确认你有权分享卡片内容。
          </p>
        </section>

        <section className="editor-section">
          <div className="editor-section-head">
            <h3>舞台 HTML</h3>
            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={() => patch({ html: BASIC_STAGE_TEMPLATE })}
              data-testid="creator-template"
            >
              <IconSparkles size={13} />
              载入基础模板
            </button>
          </div>
          <label className="field">
            <span>完整、自包含的 HTML 文档（≤ 512 KB）</span>
            <textarea
              className="code-area"
              rows={12}
              spellCheck={false}
              value={form.html}
              onChange={(event) => patch({ html: event.target.value })}
              placeholder="粘贴一个自包含 HTML 文档，或点“载入基础模板”。"
              data-testid="creator-html"
            />
          </label>
          <p className="field-note">
            卡片在 sandbox iframe + CSP 中运行；不能联网、读父页面或自动弹窗。
            读数请用 parent.postMessage({"{source: 'simtok-card', type: 'readout'}"}, "*")；
            可选支持 seed/pause/reset。
          </p>
        </section>

        <section className="editor-section editor-preview-section">
          <div className="editor-section-head">
            <h3>预览</h3>
            <button type="submit" className="btn-secondary btn-small" data-testid="creator-preview-button">
              生成预览
            </button>
          </div>
          {issues.length > 0 && (
            <p className="field-note">先修正上面的问题，再生成预览。</p>
          )}
          {previewPkg ? (
            <>
              <div className="creator-preview-frame">
                <StageFrame
                  key={previewNonce}
                  pkg={previewPkg}
                  mode="preview"
                  active
                  onStateChange={setPreviewState}
                  testId="creator-preview"
                />
              </div>
              <p className={"preview-status" + (previewReady ? " is-ready" : "")} data-testid="creator-preview-status">
                {previewReady ? (
                  <>
                    <IconCheck size={14} /> 预览已运行并回报 ready，可以保存。
                  </>
                ) : (
                  "点击预览区的“运行预览”，确认卡片可以运行并发出 ready。"
                )}
              </p>
            </>
          ) : (
            <p className="field-note">填写表单后点“生成预览”，再在沙箱里点击运行。</p>
          )}
        </section>
      </form>
    </Sheet>
  );
}

function cryptoRandomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}
