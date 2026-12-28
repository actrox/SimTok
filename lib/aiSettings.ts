export interface AiSettings {
  baseUrl: string;
  model: string;
  jsonMode: boolean;
  rememberKey: boolean;
}

export const AI_SETTINGS_KEY = "simtok:ai-settings";


export const DEFAULT_AI_SETTINGS: AiSettings = {
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-6.1-terra",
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

export {clearSecureApiKey as clearAiKey} from "./api-key-store";
import {bindKey,readBoundKey} from "./tokai/binding";
import {loadApiKeySecure,persistApiKey} from "./api-key-store";
export async function loadAiKey(settings: AiSettings) {
  const raw=await loadApiKeySecure(settings.rememberKey);
  const key=readBoundKey(settings.baseUrl,raw);
  if(key && key===raw) await saveAiKey(settings,key);
  return key;
}
export function saveAiKey(settings: AiSettings, key: string) {return persistApiKey(bindKey(settings.baseUrl,key.trim()),settings.rememberKey);}
