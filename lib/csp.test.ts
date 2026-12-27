import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { STAGE_CSP, auditStageHtml, buildStageDocument } from "./csp";

const cardsDir = fileURLToPath(new URL("../public/cards", import.meta.url));

describe("stage CSP wrapper", () => {
  it("puts a strict CSP meta first in <head>", () => {
    const html = '<!doctype html><html><head><title>x</title></head><body>ok</body></html>';
    const wrapped = buildStageDocument(html);
    expect(wrapped).toContain('<meta http-equiv="Content-Security-Policy"');
    expect(wrapped.indexOf("Content-Security-Policy")).toBeLessThan(wrapped.indexOf("<title>"));
    expect(STAGE_CSP).toContain("default-src 'none'");
    expect(STAGE_CSP).toContain("script-src 'unsafe-inline'");
    expect(STAGE_CSP).toContain("connect-src 'none'");
    expect(STAGE_CSP).not.toContain("unsafe-eval");
    expect(STAGE_CSP).not.toContain("allow-same-origin");
  });

  it("builds a document when the source has no <head>", () => {
    const wrapped = buildStageDocument("<html><body><p>hi</p></body></html>");
    expect(wrapped).toContain("<head>");
    expect(wrapped).toContain("Content-Security-Policy");
  });

  it("reports external refs, network calls, storage and navigation attempts without executing", () => {
    const audit = auditStageHtml(`
      <script src="https://cdn.example/x.js"></script>
      <link href="https://fonts.example/f.css" rel="stylesheet">
      <script>
        fetch("https://example.com/a");
        localStorage.setItem("x", "1");
        window.open("https://example.com");
        location.href = "https://example.com";
      </script>
      <form></form>
    `);
    expect(audit.externalReferences.length).toBeGreaterThan(0);
    expect(audit.networkCalls).toContain("fetch()");
    expect(audit.storageAccess).toContain("localStorage");
    expect(audit.navigationAttempts).toContain("window.open()");
    expect(audit.warnings.length).toBeGreaterThan(0);
  });

  it("does not flag clean bundled stages", () => {
    const files = readdirSync(cardsDir).filter((file) => file.endsWith(".simtok.json"));
    for (const file of files) {
      const pkg = JSON.parse(readFileSync(join(cardsDir, file), "utf8")) as {
        stage: { html: string };
      };
      const audit = auditStageHtml(pkg.stage.html);
      expect(audit.warnings, file).toEqual([]);
    }
  });
});
