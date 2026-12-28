"use client";

import { presets } from "@/lib/tokai/client";
import { ModelTools } from "@/lib/tokai/ModelTools";
import { useRef, useState } from "react";
import { testAiConnection } from "@/lib/aiClient";
import type { AiSettings } from "@/lib/aiSettings";
import { Sheet } from "./Sheet";
import {
  IconAlert,
  IconCheck,
  IconInfo,
  IconLock,
  IconShield,
  IconSparkles,
  IconTrash,
} from "./icons";

export interface SettingsSheetProps {
  aiSettings: AiSettings;
  apiKey: string;
  onSave: (settings: AiSettings, apiKey: string) => void;
  onClearKey: () => void;
  onClose: () => void;
}

export function SettingsSheet({
  aiSettings,
  apiKey,
  onSave,
  onClearKey,
  onClose,
}: SettingsSheetProps) {
  const [baseUrl, setBaseUrl] = useState(aiSettings.baseUrl);
  const [model, setModel] = useState(aiSettings.model);
  const [key, setKey] = useState(apiKey);
  const [jsonMode, setJsonMode] = useState(aiSettings.jsonMode);
  const [rememberKey, setRememberKey] = useState(aiSettings.rememberKey);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const testAbortRef = useRef<AbortController | null>(null);

  const draft: AiSettings = { baseUrl, model, jsonMode, rememberKey };

  const handleTest = async () => {
    setStatus(null);
    setTesting(true);
    const controller = new AbortController();
    testAbortRef.current = controller;
    try {
      await testAiConnection(draft, key, controller.signal);
      setStatus({ kind: "ok", text: "模型列表接口可达。请保存设置，实际生成仍取决于模型权限。" });
    } catch (caught) {
      setStatus({
        kind: "error",
        text: caught instanceof Error ? caught.message : "连接失败。",
      });
    } finally {
      setTesting(false);
      testAbortRef.current = null;
    }
  };

  const handleClear = () => {
    setKey("");
    onClearKey();
    setStatus({ kind: "info", text: "已清除本机保存的 API key。" });
  };

  const handleSave = () => {
    onSave(draft, key);
  };

  return (
    <Sheet
      title="设置"
      eyebrow="LOCAL + BYOK"
      onClose={onClose}
      testId="settings-sheet"
      footer={
        <div className="sheet-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={handleSave}
            data-testid="settings-save"
          >
            保存设置
          </button>
        </div>
      }
    >
      <div className="settings-body">
        <section className="settings-section">
          <div className="settings-section-head">
            <IconSparkles size={18} />
            <div>
              <h3>AI 生成卡片</h3>
              <p>可选、BYOK。浏览器直连你填写的 OpenAI-compatible 接口；不经过 SimTok 服务器。</p>
            </div>
          </div>

          <label className="field"><span>供应商预设</span>
            <select aria-label="供应商预设" value={presets.find(p=>p.baseUrl===baseUrl)?.id ?? ""}
              onChange={e=>{
                const p=presets.find(item=>item.id===e.target.value);
                if(!p)return;
                if(p.baseUrl!==baseUrl)setKey("");
                setStatus(null); setBaseUrl(p.baseUrl); setModel(p.model);
              }}>
              <option value="" disabled>自定义地址</option>
              {presets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Base URL</span>
            <input
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={baseUrl}
              onChange={(event) => {setKey("");setStatus(null);setBaseUrl(event.target.value)}}
              placeholder="https://api.openai.com/v1"
              data-testid="ai-base-url"
            />
            <small>例如 https://api.openai.com/v1，或本地 Ollama 的 http://localhost:11434/v1。</small>
          </label>

          <label className="field">
            <span>模型名</span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="gpt-4o-mini"
              data-testid="ai-model"
            />
          </label>

          <label className="field">
            <span>API key</span>
            <div className="key-field">
              <IconLock size={14} />
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={key}
                onChange={(event) => setKey(event.target.value)}
                placeholder="只保存在此浏览器"
                data-testid="ai-key"
              />
            </div>
            <small>
              默认仅保存会话密文，勾选记住后在设备上加密保存。
              key 不会进入卡片包、IndexedDB 或导出文件，也不会出现在错误消息中。
            </small>
          </label>

          <ModelTools key={baseUrl} base={baseUrl} token={key} choose={setModel}/>
          <label className="check-row">
            <input
              type="checkbox"
              checked={jsonMode}
              onChange={(event) => setJsonMode(event.target.checked)}
              data-testid="ai-json-mode"
            />
            <span>
              <strong>请求 JSON mode</strong>
              <small>让接口以 JSON object 形式回复。供应商不支持时可关闭。</small>
            </span>
          </label>

          <label className="check-row">
            <input
              type="checkbox"
              checked={rememberKey}
              onChange={(event) => setRememberKey(event.target.checked)}
              data-testid="ai-remember-key"
            />
            <span>
              <strong>记住在本机</strong>
              <small>使用 Web Crypto 加密。公共设备上不要勾选。</small>
            </span>
          </label>

          <div className="settings-inline-actions">
            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={() => void handleTest()}
              disabled={testing}
              data-testid="ai-test"
            >
              {testing ? "连接中…" : "测试连接"}
            </button>
            <button
              type="button"
              className="btn-text btn-small"
              onClick={handleClear}
              data-testid="ai-clear-key"
            >
              <IconTrash size={13} /> 清除 key
            </button>
          </div>

          {status && (
            <p className={"settings-status is-" + status.kind} role="status" data-testid="ai-test-status">
              {status.kind === "ok" ? <IconCheck size={14} /> : <IconAlert size={14} />}
              {status.text}
            </p>
          )}

          <p className="settings-note">
            <IconInfo size={14} />
            不配置 key 也能玩内置卡、导入/制作卡片。AI 生成可能产生费用，由你与供应商结算。
            测试连接请求 GET /models；生成使用 Chat Completions 或 Responses。
          </p>
        </section>

        <section className="settings-section">
          <h3>责任边界</h3>
          <p className="settings-body-copy">
            SimTok 不提供账号、遥测、上传、公共卡片库、推荐或服务器分发。用户导入、制作、AI
            生成和分享的卡片由用户自己负责；精选实验未经人工学科审核。导入/制作/AI 卡默认未审核，
            不会自动运行。内置卡的导出副本在别人设备上会变成未审核的导入卡。
          </p>
          <ul className="settings-list">
            <li>
              <IconShield size={14} /> 所有卡片都在 sandbox iframe + CSP 中运行。
            </li>
            <li>
              <IconShield size={14} /> 沙箱/ CSP 不能消除 CPU 耗尽、iframe 自导航等残余风险。
            </li>
            <li>
              <IconShield size={14} /> 应用不审核用户卡内容；请只运行你信任的文件。
            </li>
          </ul>
        </section>

        <section className="settings-section settings-about">
          <span className="eyebrow">ABOUT</span>
          <p>SimTok 0.4 · 纯静态 Web / PWA · 无服务器</p>
          <p>没有官方在线卡片目录；传播只通过你自己导出的 .simtok.json 文件。</p>
        </section>
      </div>
    </Sheet>
  );
}
