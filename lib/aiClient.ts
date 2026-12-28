import { requestAI, loopback } from "@/lib/tokai/client";
import { buildAiUserPrompt, AI_SYSTEM_PROMPT, type AiPromptInput } from "./aiPrompt";
import type { AiSettings } from "./aiSettings";
import type { CardPackage } from "./types/card";
import { validateCardPackage, CardValidationError } from "./validateCard";

export type AiErrorCode =
  | "config"
  | "http"
  | "network"
  | "timeout"
  | "cancelled"
  | "parse"
  | "invalid-card";

export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly status?: number;

  constructor(message: string, code: AiErrorCode, status?: number) {
    super(message);
    this.name = "AiError";
    this.code = code;
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) throw new AiError("请先填写 OpenAI-compatible base URL。", "config");
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new AiError("base URL 不是有效的 http(s) 地址。", "config");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new AiError("base URL 必须以 http:// 或 https:// 开头。", "config");
  }
  return trimmed;
}

export function chatCompletionsUrl(baseUrl: string): string {
  // Accept a base URL such as https://api.openai.com/v1 or a full endpoint.
  const base = normalizeBaseUrl(baseUrl);
  if (/\/chat\/completions$/i.test(base)) return base;
  return base + "/chat/completions";
}

export function modelsUrl(baseUrl: string): string {
  const base = normalizeBaseUrl(baseUrl);
  if (/\/chat\/completions$/i.test(base)) return base.replace(/\/chat\/completions$/i, "/models");
  if (/\/models$/i.test(base)) return base;
  return base + "/models";
}

function requireApiKey(apiKey: string): string {
  const key = apiKey.trim();
  if (!key) throw new AiError("还没有填写 API key。请到设置里配置。", "config");
  return key;
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  if (externalSignal?.aborted) throw new AiError("已取消请求。", "cancelled");
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onAbort, { once: true });
  try {
    return await requestAI(fetch,input, { ...init, signal: controller.signal });
  } catch {
    if (timedOut) throw new AiError("请求超时。模型或网络可能较慢，请稍后重试。", "timeout");
    if (externalSignal?.aborted) throw new AiError("已取消请求。", "cancelled");
    throw new AiError(
      "请求失败：可能是网络、CORS 或 base URL 不正确。浏览器直连需要供应商允许 CORS。",
      "network",
    );
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}

function httpError(status: number): AiError {
  if (status === 401 || status === 403) {
    return new AiError("API key 无效，或该接口拒绝访问（401/403）。", "http", status);
  }
  if (status === 404) {
    return new AiError("接口不存在（404）。请检查 base URL 与模型名。", "http", status);
  }
  if (status === 429) {
    return new AiError("请求过于频繁或额度不足（429）。", "http", status);
  }
  if (status >= 500) {
    return new AiError("供应商服务暂时不可用（" + status + "）。", "http", status);
  }
  return new AiError(
    "请求被拒绝（" + status + "）。请检查模型名、base URL 或 JSON mode 是否被支持。",
    "http",
    status,
  );
}

function textFromContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (isRecord(part) && typeof part.text === "string") return part.text;
        return "";
      })
      .join("");
  }
  return "";
}

function parseCompletionResponse(raw: unknown): string {
  if (!isRecord(raw)) throw new AiError("供应商返回了无法识别的响应。", "parse");
  const choices = raw.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new AiError("模型没有返回内容。", "parse");
  }
  const first = choices[0];
  if (!isRecord(first) || !isRecord(first.message)) {
    throw new AiError("模型响应缺少 message。", "parse");
  }
  const content = textFromContent(first.message.content);
  if (!content.trim()) throw new AiError("模型返回了空内容。", "parse");
  return content;
}

/** Find the first complete top-level JSON object, tolerant of fences and surrounding prose. */
export function extractJsonObject(text: string): unknown {
  const fence = String.fromCharCode(96).repeat(3);
  let source = text.trim();
  if (source.startsWith(fence)) {
    source = source.slice(fence.length);
    if (/^json/i.test(source)) source = source.slice(4);
    source = source.replace(/^\s+/, "");
  }
  const fenceEnd = source.lastIndexOf(fence);
  if (fenceEnd >= 0) source = source.slice(0, fenceEnd);
  const start = source.indexOf("{");
  if (start < 0) throw new AiError("模型没有返回 JSON 对象。", "parse");
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < source.length; i += 1) {
    const char = source[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        const json = source.slice(start, i + 1);
        try {
          return JSON.parse(json);
        } catch {
          throw new AiError("模型返回的 JSON 无法解析。", "parse");
        }
      }
    }
  }
  throw new AiError("模型返回的 JSON 不完整。", "parse");
}

export function parseGeneratedCard(content: string): CardPackage {
  const raw = extractJsonObject(content);
  if (isRecord(raw) && typeof raw.error === "string") {
    throw new AiError("模型无法生成这张卡：" + raw.error.slice(0, 200), "parse");
  }
  if (isRecord(raw)) {
    // The app owns these bookkeeping fields; core content is still validated.
    const meta = isRecord(raw.meta) ? raw.meta : {};
    raw.meta = {
      ...meta,
      createdAt: typeof meta.createdAt === "number" ? meta.createdAt : Date.now(),
      ai: { ...(isRecord(meta.ai) ? meta.ai : {}), generated: true },
    };
    if (raw.tags === undefined) raw.tags = [];
    if (raw.version === undefined) raw.version = 1;
    if (raw.schema === undefined) raw.schema = "simtok.card";
    if (raw.schemaVersion === undefined) raw.schemaVersion = 1;
    if (isRecord(raw.explanation) && raw.explanation.sources === undefined) {
      raw.explanation.sources = [];
    }
  }
  try {
    return validateCardPackage(raw);
  } catch (caught) {
    if (caught instanceof CardValidationError) {
      throw new AiError(
        "模型返回的卡片未通过校验：" + caught.issues.slice(0, 3).join("；"),
        "invalid-card",
      );
    }
    throw new AiError("模型返回的卡片未通过校验。", "invalid-card");
  }
}

export interface AiGenerateParams extends AiPromptInput {
  settings: AiSettings;
  apiKey: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function generateAiCard(params: AiGenerateParams): Promise<CardPackage> {
  const key = loopback(params.settings.baseUrl) ? params.apiKey.trim() : requireApiKey(params.apiKey);
  const endpoint = chatCompletionsUrl(params.settings.baseUrl);
  if (!params.settings.model.trim()) throw new AiError("请先填写模型名。", "config");
  const body: Record<string, unknown> = {
    model: params.settings.model.trim(),
    messages: [
      { role: "system", content: AI_SYSTEM_PROMPT },
      { role: "user", content: buildAiUserPrompt(params) },
    ],
    temperature: 0.45,
    max_tokens: 12000,
  };
  if (params.settings.jsonMode) body.response_format = { type: "json_object" };

  const response = await fetchWithTimeout(
    endpoint,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify(body),
    },
    params.timeoutMs ?? 90_000,
    params.signal,
  );
  if (!response.ok) throw httpError(response.status);
  let raw: unknown;
  try {
    raw = await response.json();
  } catch {
    throw new AiError("供应商返回的不是合法 JSON（可能 base URL 指向了网页）。", "parse");
  }
  const content = parseCompletionResponse(raw);
  return parseGeneratedCard(content);
}

export async function testAiConnection(
  settings: AiSettings,
  apiKey: string,
  signal?: AbortSignal,
): Promise<void> {
  const key = loopback(settings.baseUrl) ? apiKey.trim() : requireApiKey(apiKey);
  const endpoint = modelsUrl(settings.baseUrl);
  const response = await fetchWithTimeout(
    endpoint,
    {
      method: "GET",
      headers: { Authorization: "Bearer " + key },
    },
    20_000,
    signal,
  );
  if (!response.ok) throw httpError(response.status);
}
