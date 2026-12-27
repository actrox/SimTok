import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AiError,
  chatCompletionsUrl,
  extractJsonObject,
  generateAiCard,
  modelsUrl,
  normalizeBaseUrl,
  parseGeneratedCard,
  testAiConnection,
} from "./aiClient";
import type { AiSettings } from "./aiSettings";
import type { CardPackage } from "./types/card";

const aiCard = JSON.parse(
  readFileSync(fileURLToPath(new URL("../tests/fixtures/ai-card.json", import.meta.url)), "utf8"),
) as CardPackage;

const settings: AiSettings = {
  baseUrl: "https://mock.simtok.test/v1",
  model: "mock-model",
  jsonMode: true,
  rememberKey: false,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mockFetchJson(body: unknown, status = 200) {
  const mock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
}

function chatBody(pkg: CardPackage) {
  return { choices: [{ message: { content: JSON.stringify(pkg) } }] };
}

describe("AI URL + JSON helpers", () => {
  it("normalises base URLs and builds endpoints", () => {
    expect(normalizeBaseUrl(" https://api.example.com/v1/ ")).toBe("https://api.example.com/v1");
    expect(chatCompletionsUrl("https://api.example.com/v1")).toBe(
      "https://api.example.com/v1/chat/completions",
    );
    expect(chatCompletionsUrl("https://api.example.com/v1/chat/completions")).toBe(
      "https://api.example.com/v1/chat/completions",
    );
    expect(modelsUrl("https://api.example.com/v1")).toBe("https://api.example.com/v1/models");
    expect(modelsUrl("https://api.example.com/v1/chat/completions")).toBe(
      "https://api.example.com/v1/models",
    );
    expect(() => normalizeBaseUrl("not a url")).toThrow(AiError);
    expect(() => normalizeBaseUrl("file:///tmp/x")).toThrow(AiError);
  });

  it("extracts the first complete JSON object from fences and prose", () => {
    expect(extractJsonObject('\`\`\`json\n{"a":1,"s":"}{"}\n\`\`\`')).toEqual({
      a: 1,
      s: "}{",
    });
    expect(extractJsonObject('prefix {"x":{"y":2}} suffix')).toEqual({ x: { y: 2 } });
    expect(() => extractJsonObject("no object")).toThrow(AiError);
    expect(() => extractJsonObject('{"broken":')).toThrow(AiError);
  });

  it("validates generated packages and fills app-owned metadata", () => {
    const raw = { ...structuredClone(aiCard) } as Partial<CardPackage>;
    const meta = { ...aiCard.meta } as Record<string, unknown>;
    delete meta.createdAt;
    delete meta.ai;
    raw.meta = meta as unknown as CardPackage["meta"];
    raw.id = "ai-generated";
    const parsed = parseGeneratedCard(JSON.stringify(raw));
    expect(parsed.meta.createdAt).toBeGreaterThan(0);
    expect(parsed.meta.ai?.generated).toBe(true);
    expect(parsed.title).toBe(aiCard.title);
  });

  it("rejects invalid AI packages and model-declared impossible cards", () => {
    expect(() => parseGeneratedCard('{"error":"not suitable"}')).toThrow(/无法生成/);
    const broken = structuredClone(aiCard) as unknown as Record<string, unknown>;
    broken.title = "";
    expect(() => parseGeneratedCard(JSON.stringify(broken))).toThrow(/校验/);
  });
});

describe("generateAiCard", () => {
  it("sends the prompt and key to the configured endpoint and returns a card", async () => {
    const mock = mockFetchJson(chatBody(aiCard));
    const pkg = await generateAiCard({
      settings,
      apiKey: "sk-secret",
      topic: "样本均值",
      category: "probability",
      difficulty: 2,
    });
    expect(pkg.id).toBe(aiCard.id);
    expect(mock).toHaveBeenCalledTimes(1);
    const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://mock.simtok.test/v1/chat/completions");
    expect(url).not.toContain("sk-secret");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer sk-secret");
    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: { role: string; content: string }[];
      response_format?: { type: string };
    };
    expect(body.model).toBe("mock-model");
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].content).toContain("只输出一个 JSON 对象");
    expect(body.messages[1].content).toContain("主题：样本均值");
    expect(body.response_format).toEqual({ type: "json_object" });
  });

  it("omits JSON mode when it is disabled", async () => {
    const mock = mockFetchJson(chatBody(aiCard));
    await generateAiCard({
      settings: { ...settings, jsonMode: false },
      apiKey: "sk-secret",
      topic: "x",
      category: "math",
      difficulty: 1,
    });
    const [, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.response_format).toBeUndefined();
  });

  it("returns readable errors without leaking the key", async () => {
    mockFetchJson({ error: { message: "bad key sk-secret" } }, 401);
    let message = "";
    try {
      await generateAiCard({
        settings,
        apiKey: "sk-secret",
        topic: "x",
        category: "math",
        difficulty: 1,
      });
    } catch (caught) {
      message = caught instanceof Error ? caught.message : "";
    }
    expect(message).toContain("API key");
    expect(message).not.toContain("sk-secret");
  });

  it("supports cancellation and times out without hiding the reason", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      generateAiCard({
        settings,
        apiKey: "sk-secret",
        topic: "x",
        category: "math",
        difficulty: 1,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ code: "cancelled" });

    vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })));
    await expect(
      generateAiCard({
        settings,
        apiKey: "sk-secret",
        topic: "x",
        category: "math",
        difficulty: 1,
        timeoutMs: 20,
      }),
    ).rejects.toMatchObject({ code: "timeout" });
  });

  it("tests the connection with GET /models", async () => {
    const mock = mockFetchJson({ data: [] });
    await testAiConnection(settings, "sk-secret");
    const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://mock.simtok.test/v1/models");
    expect(init.method).toBe("GET");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer sk-secret");
  });
});
