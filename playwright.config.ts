import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.SIMTOK_E2E_PORT || 4176);
const baseURL = `http://127.0.0.1:${PORT}`;
const useChromium = process.env.SIMTOK_E2E_BROWSER === "chromium";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    browserName: useChromium ? "chromium" : "firefox",
    launchOptions: useChromium
      ? {}
      : {
          firefoxUserPrefs: {
            "security.sandbox.content.level": 0,
            "gfx.webrender.software": true,
            "dom.ipc.processCount": 1,
          },
        },
    viewport: { width: 1440, height: 960 },
    locale: "zh-CN",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run build && python3 -m http.server ${PORT} --bind 127.0.0.1 --directory out`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
