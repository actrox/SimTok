export const CARD_SOURCE = "simtok-card";
export const HOST_SOURCE = "simtok-host";
export const MAX_READOUT_ITEMS = 8;
export const MAX_READOUT_LABEL = 40;
export const MAX_READOUT_VALUE = 80;
export const MAX_ERROR_MESSAGE = 200;

export interface StageReadoutItem {
  label: string;
  value: string;
}

export type CardToHostMessage =
  | { source: typeof CARD_SOURCE; type: "ready" }
  | { source: typeof CARD_SOURCE; type: "readout"; items: StageReadoutItem[] }
  | { source: typeof CARD_SOURCE; type: "error"; message: string };

export type HostToCardMessage =
  | { source: typeof HOST_SOURCE; type: "seed"; seed: number }
  | { source: typeof HOST_SOURCE; type: "pause"; paused: boolean }
  | { source: typeof HOST_SOURCE; type: "reset" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Whitelist-parse a message from a stage. Returns null for anything malformed,
 * oversized or from an unknown source. Never returns HTML.
 */
export function parseCardMessage(data: unknown): CardToHostMessage | null {
  if (!isRecord(data) || data.source !== CARD_SOURCE) return null;
  const type = data.type;
  if (type === "ready") {
    return { source: CARD_SOURCE, type: "ready" };
  }
  if (type === "readout") {
    if (data.items === undefined) return { source: CARD_SOURCE, type: "readout", items: [] };
    if (!Array.isArray(data.items) || data.items.length > MAX_READOUT_ITEMS) return null;
    const items: StageReadoutItem[] = [];
    for (const raw of data.items) {
      if (!isRecord(raw)) return null;
      if (typeof raw.label !== "string" || typeof raw.value !== "string") return null;
      const label = raw.label.trim();
      const value = raw.value.trim();
      if (!label || !value) return null;
      if (label.length > MAX_READOUT_LABEL || value.length > MAX_READOUT_VALUE) return null;
      items.push({ label, value });
    }
    return { source: CARD_SOURCE, type: "readout", items };
  }
  if (type === "error") {
    if (typeof data.message !== "string") return null;
    const message = data.message.trim();
    if (!message) return null;
    return { source: CARD_SOURCE, type: "error", message: message.slice(0, MAX_ERROR_MESSAGE) };
  }
  return null;
}

export function isHostMessage(data: unknown): data is HostToCardMessage {
  if (!isRecord(data) || data.source !== HOST_SOURCE) return false;
  if (data.type === "seed") return typeof data.seed === "number" && Number.isFinite(data.seed);
  if (data.type === "pause") return typeof data.paused === "boolean";
  return data.type === "reset";
}

export function makeSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || 1;
}
