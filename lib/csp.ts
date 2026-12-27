/** Host-enforced CSP for every stage iframe. No network, eval, frames, forms or plugins. */
export const STAGE_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "media-src data: blob:",
  "font-src data:",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "navigate-to 'none'",
].join("; ");

/**
 * Wrap a self-contained stage document with the CSP meta tag as the first
 * element of <head>, so it applies before any card scripts run.
 */
export function buildStageDocument(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${STAGE_CSP}">`;
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (match) => `${match}${meta}`);
  }
  if (/<html\b[^>]*>/i.test(html)) {
    return html.replace(/<html\b[^>]*>/i, (match) => `${match}<head>${meta}</head>`);
  }
  return `<!doctype html><html><head>${meta}</head><body>${html}</body></html>`;
}

export interface StageAudit {
  externalReferences: string[];
  networkCalls: string[];
  storageAccess: string[];
  navigationAttempts: string[];
  warnings: string[];
}

/**
 * A best-effort, non-authoritative audit used only to show import/preview
 * warnings. The sandbox and CSP remain the actual security boundary.
 */
export function auditStageHtml(html: string): StageAudit {
  const externalReferences: string[] = [];
  const networkCalls: string[] = [];
  const storageAccess: string[] = [];
  const navigationAttempts: string[] = [];

  const addUnique = (list: string[], value: string) => {
    if (!list.includes(value)) list.push(value);
  };

  const refRegex = /(?:src|href|poster|action)\s*=\s*["']([^"']+)["']/gi;
  for (const match of html.matchAll(refRegex)) {
    const value = match[1].trim();
    if (/^(https?:)?\/\//i.test(value)) externalReferences.push(value);
  }
  if (/@import\b/i.test(html)) addUnique(externalReferences, "@import");
  if (/url\(\s*["']?https?:/i.test(html)) addUnique(externalReferences, "CSS url(http...)");
  if (/<link\b[^>]*href\s*=\s*["'](?:https?:)?\/\//i.test(html)) {
    addUnique(externalReferences, "external <link>");
  }

  const networkPatterns: Array<[RegExp, string]> = [
    [/\bfetch\s*\(/i, "fetch()"],
    [/\bXMLHttpRequest\b/i, "XMLHttpRequest"],
    [/\bWebSocket\b/i, "WebSocket"],
    [/\bEventSource\b/i, "EventSource"],
    [/\bsendBeacon\s*\(/i, "sendBeacon()"],
  ];
  for (const [pattern, label] of networkPatterns) {
    if (pattern.test(html)) addUnique(networkCalls, label);
  }

  const storagePatterns: Array<[RegExp, string]> = [
    [/\blocalStorage\b/i, "localStorage"],
    [/\bsessionStorage\b/i, "sessionStorage"],
    [/\bindexedDB\b/i, "indexedDB"],
    [/\bdocument\.cookie\b/i, "document.cookie"],
  ];
  for (const [pattern, label] of storagePatterns) {
    if (pattern.test(html)) addUnique(storageAccess, label);
  }

  const navigationPatterns: Array<[RegExp, string]> = [
    [/\bwindow\.open\s*\(/i, "window.open()"],
    [/\btop\.location\b/i, "top.location"],
    [/\bparent\.location\b/i, "parent.location"],
    [/\blocation\.(?:href\s*=|assign\s*\(|replace\s*\()/i, "location navigation"],
    [/<form\b/i, "<form>"],
    [/<iframe\b/i, "<iframe>"],
    [/download\s*=/i, "download attribute"],
  ];
  for (const [pattern, label] of navigationPatterns) {
    if (pattern.test(html)) addUnique(navigationAttempts, label);
  }

  const warnings: string[] = [];
  if (externalReferences.length > 0) {
    warnings.push(`检测到外部引用：${externalReferences.slice(0, 3).join(", ")}`);
  }
  if (networkCalls.length > 0) {
    warnings.push(`检测到网络调用：${networkCalls.join(", ")}（沙箱会阻止）`);
  }
  if (storageAccess.length > 0) {
    warnings.push(`检测到存储访问：${storageAccess.join(", ")}（沙箱会阻止）`);
  }
  if (navigationAttempts.length > 0) {
    warnings.push(`检测到跳转/表单/弹窗代码：${navigationAttempts.join(", ")}`);
  }

  return { externalReferences, networkCalls, storageAccess, navigationAttempts, warnings };
}
