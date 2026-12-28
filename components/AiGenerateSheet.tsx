"use client";

import {loopback} from "@/lib/tokai/client";
import {Progress} from "@/lib/tokai/ModelTools";
import { useEffect, useMemo, useRef, useState } from "react";
import { AiError, generateAiCard } from "@/lib/aiClient";
import type { AiSettings } from "@/lib/aiSettings";
import { newAiPackageId } from "@/lib/editor";
import { categoryMeta, SIM_CATEGORIES, type CardPackage, type SimCategory } from "@/lib/types/card";
import { Sheet } from "./Sheet";
import { StageFrame, type StageState } from "./StageFrame";
import {
  IconAlert,
  IconCheck,
  IconEdit,
  IconLock,
  IconSparkles,
  IconStop,
} from "./icons";

export interface AiGenerateSheetProps {
  settings: AiSettings;
  apiKey: string;
  onSaveCard: (pkg: CardPackage) => Promise<void>;
  onEditGenerated: (pkg: CardPackage) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

function providerLabel(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
}

function finalizeGenerated(
  pkg: CardPackage,
  settings: AiSettings,
): CardPackage {
  const now = Date.now();
  const { reviewedBy: _reviewedBy, reviewedAt: _reviewedAt, ...meta } = pkg.meta;
  return {
    ...pkg,
    id: newAiPackageId(),
    version: 1,
    meta: {
      ...meta,
      createdAt: now,
      updatedAt: now,
      exportable: true,
      ai: {
        generated: true,
        provider: providerLabel(settings.baseUrl),
        model: settings.model.trim(),
      },
    },
  };
}

export function AiGenerateSheet({
  settings,
  apiKey,
  onSaveCard,
  onEditGenerated,
  onOpenSettings,
  onClose,
}: AiGenerateSheetProps) {
  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState<SimCategory>("probability");
  const [difficulty, setDifficulty] = useState<"1" | "2" | "3">("2");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<CardPackage | null>(null);
  const [previewState, setPreviewState] = useState<StageState>("gate");
  const [previewNonce, setPreviewNonce] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const hasKey = loopback(settings.baseUrl) || apiKey.trim().length > 0;
  const previewReady = generated !== null && previewState === "ready";
  const cat = generated ? categoryMeta(generated.category) : null;

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const clearResult = () => {
    setGenerated(null);
    setPreviewState("gate");
    setError(null);
  };

  const handleGenerate = async () => {
    if (!hasKey || busy) return;
    if (!topic.trim()) {
      setError("先写一个想做成互动卡片的主题或想法。");
      return;
    }
    clearResult();
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const pkg = await generateAiCard({
        settings,
        apiKey,
        topic: topic.trim(),
        category,
        difficulty: Number(difficulty) as 1 | 2 | 3,
        notes: notes.trim() || undefined,
        signal: controller.signal,
      });
      const finalPkg = finalizeGenerated(pkg, settings);
      setGenerated(finalPkg);
      setPreviewNonce((value) => value + 1);
      setPreviewState("gate");
    } catch (caught) {
      if (caught instanceof AiError) setError(caught.message);
      else setError(caught instanceof Error ? caught.message : "生成失败。");
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleSave = async () => {
    if (!generated || !previewReady || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveCard(generated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存失败。");
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    abortRef.current?.abort();
    onClose();
  };

  const setParam = (action: () => void) => {
    action();
    clearResult();
  };

  return (
    <Sheet
      title="用 AI 生成卡片"
      eyebrow="BYOK · YOUR PROVIDER"
      onClose={handleClose}
      testId="ai-sheet"
      footer={
        <div className="sheet-actions">
          <button type="button" className="btn-secondary" onClick={handleClose} disabled={busy || saving}>
            关闭
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleSave()}
            disabled={!previewReady || busy || saving}
            title={previewReady ? "保存为 AI 生成的本地卡" : "先生成并运行预览"}
            data-testid="ai-save"
          >
            {saving ? "保存中…" : "保存为我的卡"}
          </button>
        </div>
      }
    >
      <div className="ai-body">
        {!hasKey && (
          <div className="ai-no-key" data-testid="ai-no-key">
            <IconLock size={18} />
            <div>
              <strong>还没有配置 API key</strong>
              <p>
                AI 生成默认关闭；不配置也不会发起任何 AI 请求。内置卡、导入和手动制作仍然可用。
              </p>
              <button
                type="button"
                className="btn-secondary btn-small"
                onClick={onOpenSettings}
                data-testid="ai-go-settings"
              >
                去设置配置
              </button>
            </div>
          </div>
        )}

        <p className="ai-cost-note">
          <IconAlert size={14} />
          将直接调用你设置的 provider，可能产生费用。只发送当前主题和补充说明，不发送卡库、
          已看记录或设备信息。
        </p>

        <label className="field">
          <span>一句话想法 / 主题</span>
          <textarea
            rows={3}
            value={topic}
            onChange={(event) => setParam(() => setTopic(event.target.value))}
            placeholder="例如：为什么样本均值会越来越像正态分布？"
            data-testid="ai-topic"
            disabled={busy}
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>分类</span>
            <select
              value={category}
              onChange={(event) => setParam(() => setCategory(event.target.value as SimCategory))}
              data-testid="ai-category"
              disabled={busy}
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
              value={difficulty}
              onChange={(event) =>
                setParam(() => setDifficulty(event.target.value as "1" | "2" | "3"))
              }
              data-testid="ai-difficulty"
              disabled={busy}
            >
              <option value="1">1 · 轻松</option>
              <option value="2">2 · 想一想</option>
              <option value="3">3 · 反直觉</option>
            </select>
          </label>
        </div>

        <label className="field">
          <span>补充材料（可选）</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(event) => setParam(() => setNotes(event.target.value))}
            placeholder="想强调的公式、限制条件或课堂场景"
            data-testid="ai-notes"
            disabled={busy}
          />
        </label>

        <div className="ai-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleGenerate()}
            disabled={!hasKey || busy}
            data-testid="ai-generate"
          >
            <IconSparkles size={15} />
            {busy ? "生成中…" : generated ? "重新生成" : "生成卡片"}
          </button>
          {busy && <Progress/>}
          {busy && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCancel}
              data-testid="ai-cancel"
            >
              <IconStop size={13} />
              取消
            </button>
          )}
          <span className="ai-model-note">
            {settings.model} · {providerLabel(settings.baseUrl)}
          </span>
        </div>

        {error && (
          <div className="form-error" role="alert" data-testid="ai-error">
            <IconAlert size={16} />
            <div>
              <strong>{error}</strong>
              <p>不会自动重试。可以修改主题后手动重试；如果错误与 key/CORS 有关，请到设置里检查。</p>
            </div>
          </div>
        )}

        {generated && cat && (
          <>
            <section
              className="ai-result"
              style={{ "--accent": cat.accent, "--accent-2": cat.accent2 } as React.CSSProperties}
              data-testid="ai-result"
            >
              <div className="ai-result-head">
                <span className="source-badge source-ai">AI 生成 · 未审核</span>
                <span className="ai-result-provider">
                  {generated.meta.ai?.provider} · {generated.meta.ai?.model}
                </span>
              </div>
              <h3>{generated.title}</h3>
              <p>{generated.subtitle}</p>
              <dl className="import-meta">
                <div>
                  <dt>分类</dt>
                  <dd>{cat.label}</dd>
                </div>
                <div>
                  <dt>版本</dt>
                  <dd>v{generated.version}</dd>
                </div>
                <div>
                  <dt>预测题</dt>
                  <dd>{generated.prediction ? "有" : "无"}</dd>
                </div>
                <div>
                  <dt>生成器</dt>
                  <dd>{generated.meta.ai?.model || "未注明模型"}</dd>
                </div>
              </dl>
            </section>

            <section className="ai-preview-section">
              <div className="import-preview-head">
                <h3>沙箱预览</h3>
                <span className="eyebrow">CLICK TO RUN</span>
              </div>
              <div className="import-preview-frame">
                <StageFrame
                  key={previewNonce}
                  pkg={generated}
                  mode="preview"
                  active
                  onStateChange={setPreviewState}
                  testId="ai-preview"
                />
              </div>
              <p className={"preview-status" + (previewReady ? " is-ready" : "")} data-testid="ai-preview-status">
                {previewReady ? (
                  <>
                    <IconCheck size={14} /> 预览已运行并回报 ready，可以保存。
                  </>
                ) : (
                  "点击预览区的“运行预览”；确认卡片可以运行并发出 ready 后再保存。"
                )}
              </p>
              <button
                type="button"
                className="btn-secondary btn-small"
                onClick={() => onEditGenerated(generated)}
                data-testid="ai-edit"
              >
                <IconEdit size={13} />
                微调元数据 / HTML
              </button>
            </section>
          </>
        )}
      </div>
    </Sheet>
  );
}
