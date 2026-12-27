export interface AiSettings {
  baseUrl: string;
  model: string;
  jsonMode: boolean;
  rememberKey: boolean;
}

export const AI_SETTINGS_KEY = "simtok:ai-settings";
export const AI_KEY_SESSION = "simtok:ai-key";
export const AI_KEY_LOCAL = "simtok:ai-key:remembered";

export const DEFAULT_AI_SETTINGS: AiSettings = {
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  jsonMode: true,
  rememberKey: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeAiSettings(value: unknown): AiSettings {
  const raw = isRecord(value) ? value : {};
  return {
    baseUrl:
      typeof raw.baseUrl === "string" && raw.baseUrl.trim()
        ? raw.baseUrl.trim()
        : DEFAULT_AI_SETTINGS.baseUrl,
    model:
      typeof raw.model === "string" && raw.model.trim()
        ? raw.model.trim()
        : DEFAULT_AI_SETTINGS.model,
    jsonMode: typeof raw.jsonMode === "boolean" ? raw.jsonMode : DEFAULT_AI_SETTINGS.jsonMode,
    rememberKey:
      typeof raw.rememberKey === "boolean" ? raw.rememberKey : DEFAULT_AI_SETTINGS.rememberKey,
  };
}

export function loadAiSettings(): AiSettings {
  if (typeof window === "undefined") return DEFAULT_AI_SETTINGS;
  try {
    const raw = window.localStorage.getItem(AI_SETTINGS_KEY);
    return raw ? normalizeAiSettings(JSON.parse(raw)) : DEFAULT_AI_SETTINGS;
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAiSettings(settings: AiSettings): AiSettings {
  const normalized = normalizeAiSettings(settings);
  try {
    window.localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(normalized));
  } catch {
    // Settings still apply in memory for this session.
  }
  return normalized;
}

/** Key lives in sessionStorage by default; only an explicit "remember" stores it locally. */
export function loadAiKey(settings: AiSettings): string {
  if (typeof window === "undefined") return "";
  try {
    const local = window.localStorage.getItem(AI_KEY_LOCAL);
    const session = window.sessionStorage.getItem(AI_KEY_SESSION);
    if (settings.rememberKey) return local || session || "";
    return session || "";
  } catch {
    return "";
  }
}

export function saveAiKey(settings: AiSettings, rawKey: string): void {
  if (typeof window === "undefined") return;
  const key = rawKey.trim();
  try {
    if (key) window.sessionStorage.setItem(AI_KEY_SESSION, key);
    else window.sessionStorage.removeItem(AI_KEY_SESSION);
    if (settings.rememberKey && key) window.localStorage.setItem(AI_KEY_LOCAL, key);
    else window.localStorage.removeItem(AI_KEY_LOCAL);
  } catch {
    // In-memory key in the caller still works for this page view.
  }
}

export function clearAiKey(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(AI_KEY_SESSION);
    window.localStorage.removeItem(AI_KEY_LOCAL);
  } catch {
    // ignore
  }
}
