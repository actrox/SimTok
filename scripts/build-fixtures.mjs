import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "tests", "fixtures");
const source = JSON.parse(readFileSync(join(root, "public", "cards", "bayes.simtok.json"), "utf8"));
const securityHtml = readFileSync(join(root, "scripts", "fixtures", "security.html"), "utf8");
const navigateHtml = readFileSync(join(root, "scripts", "fixtures", "navigate.html"), "utf8");
mkdirSync(outDir, { recursive: true });
function write(name, pkg) {
  writeFileSync(join(outDir, name), JSON.stringify(pkg, null, 2) + "\n");
  console.log("wrote tests/fixtures/" + name);
}
function userCard(pkg, patch) {
  return { ...pkg, ...patch, meta: { ...pkg.meta, ...(patch.meta || {}) } };
}
const imported = userCard(source, {
  id: "fixture.import-bayes",
  title: "导入测试卡：基础率",
  subtitle: "测试导入、预览和未审核来源标签",
  version: 1,
  meta: {
    author: { name: "测试作者" },
    license: "CC BY 4.0",
    ai: { generated: false },
    reviewedBy: "自封审核人",
    reviewedAt: "2026-12-25",
    createdAt: 1767225600000,
    exportable: true,
  },
});
write("import-card.simtok.json", imported);
write(
  "import-card-v2.simtok.json",
  userCard(imported, {
    title: "导入测试卡：第二版",
    subtitle: "同一 id，不同内容，用来测试冲突处理",
    version: 2,
    meta: { reviewedBy: "另一位审核人", updatedAt: 1767225600000 },
  }),
);
const aiSim = userCard(imported, {
  id: "ai-generated",
  title: "AI 测试卡：基础率",
  subtitle: "来自模拟的 OpenAI-compatible 响应",
  version: 1,
  meta: {
    author: { name: "AI" },
    license: "CC BY 4.0",
    ai: { generated: true },
    reviewedBy: "模拟审核人",
    reviewedAt: "2026-12-25",
    createdAt: 1767225600000,
    exportable: true,
  },
});
write("ai-card.json", aiSim);
write(
  "security-card.simtok.json",
  userCard(imported, {
    id: "fixture.security",
    title: "安全边界测试卡",
    subtitle: "应该被沙箱阻止的存储、弹窗、表单与 fetch",
    version: 1,
    stage: { runtime: "html-v1", html: securityHtml },
    meta: { author: { name: "SimTok 测试" }, license: "MIT", ai: { generated: false } },
  }),
);
write(
  "navigate-card.simtok.json",
  userCard(imported, {
    id: "fixture.navigate",
    title: "自导航测试卡",
    subtitle: "加载后尝试离开 iframe，验证宿主检测",
    version: 1,
    stage: { runtime: "html-v1", html: navigateHtml },
    meta: { author: { name: "SimTok 测试" }, license: "MIT", ai: { generated: false } },
  }),
);
