# SimTok

[在线使用](https://actrox.github.io/SimTok/) · [下载 Android APK](https://github.com/actrox/SimTok/releases/latest) · [设计与开发说明](./SimTok-设计文档.md)

## 0.4.0 · TokAI

新增 GPT、DeepSeek、Kimi、小米 MiMo、Gemini 等预设，支持获取模型列表、手填模型、流式接收和切换地址时清空凭据。SimTok 旧版明文 Key 在加载时迁移为 Web Crypto 加密存储，当前 APK 同样使用 Web Crypto。

1. 在设置中选择供应商。小米按量付费和 Token Plan 使用不同地址及凭据。
2. 填写该服务的开发者 API Key，点击「获取模型列表」并选择可用文本模型。若服务未开放列表，请按控制台手填模型 ID。切换地址后需要重新填写 Key。
3. 可选「流式接收」，生成时显示已接收字符数。完整输出通过应用校验后再保存。服务不支持流式时请关闭。
4. 网页和 APK 均直接连接服务，依赖网络和服务端跨域许可。测试生成可能计费。

官方 GPT-5、GPT-6 和部分推理模型通过 Responses 接口调用，其他预设使用 Chat Completions 兼容接口。参考 [OpenAI](https://developers.openai.com/api/docs/models/gpt-6.1-terra)、[DeepSeek](https://api-docs.deepseek.com/)、[Kimi](https://platform.kimi.com/docs/get-api-key)、[MiMo](https://mimo.xiaomi.com/mimocode/models-provider)、[Gemini](https://ai.google.dev/gemini-api/docs/openai)。

## 功能及下载

新增 50 个精选实验，共 58 张。新实验包括概率统计 12 个、数学 13 个、物理 13 个、编程 12 个。可以拖动图上白点或播放曲线，改变第二个参数，先预测再看解释。精选实验由 AI 辅助编写，已做数值边界和交互检查，未经人工学科审核。

[下载 SimTok-0.4.0.apk](https://github.com/actrox/SimTok/releases/download/v0.4.0/SimTok-0.4.0.apk) · [历史版本](https://github.com/actrox/SimTok/releases)

本次 APK 使用上一版的原生容器、当前网页构建产物和原发布证书。安装前可在 Release 核对 SHA-256。仓库不包含签名材料。自行构建时可用环境变量 `TOK_SIGNING_PROPERTIES` 指向源码目录之外的签名配置，密钥库路径相对于配置文件。




一屏玩一个小实验：可交互、可玩、可导出导入的概念卡。  
**v0.4.0** · 纯静态 Web / PWA · 无账号 · 无服务器 · 可选 BYOK AI 生成

![SimTok 桌面端](shots/feature-home.png)

![SimTok 移动端](shots/feature-mobile.png)

![先猜一下](shots/feature-prediction.png)

![解释与来源](shots/feature-explanation.png)

![本地卡库](shots/feature-library.png)

SimTok 的基本单位是一张 **SimTok Card Package**：JSON 元数据 + 一个自包含 HTML 舞台。  
卡片可以像文件一样发给别人，也可以自己制作、改编，或让用户自己的 AI 起草。  
应用本身没有账号、没有上传、没有公共卡片库、没有推荐/审核后台；用户卡只存在本机。

> 产品与安全设计见 [SimTok 设计文档](./SimTok-设计文档.md)。本项目按该文档的 v0.2 实现。

---

## 功能

- **全屏卡片流**：一屏一张卡；只在安全区滑动翻页，沙箱舞台里的拖拽/点击不会抢翻页。
- **58 张内置卡**，原有 8 个实验包括
  - 贝叶斯诊断 · 蒙提霍尔 · 辛普森悖论 · 中心极限定理
  - 线性变换 · 排序算法 · 梯度下降 · 波的干涉
- **先猜、再玩、后解释**：预测题、Markdown 解释、takeaway、tryThis、来源。
- **卡片包**：.simtok.json 单文件；上限 1 MB，舞台 HTML 上限 512 KB。
- **导入/导出**：单文件导入（Zod 校验 + 大小限制 + 冲突处理）、下载或系统分享文件。
- **本地卡库**：全部/内置/我的/导入/AI；搜索、分类筛选、信任/撤销信任、隐藏、复制、编辑、删除。
- **手动制作**：元数据表单 + 自包含 HTML 文本框 + 基础模板 + 沙箱预览。
- **AI 生成（BYOK）**：用户自填 OpenAI-compatible base URL / model / key；浏览器直连；JSON mode 可选；生成后必须预览并确认才保存。
- **来源可信度**：内置卡、用户卡（未审核）、我的卡、AI 生成；导入卡不能靠 meta.reviewedBy 冒充已审核。
- **只运行信任的卡**：用户卡/AI 卡/导入卡首次不自动运行，需点击“运行此卡”；之后在卡库可撤销。
- **安全边界**：所有舞台都在 iframe sandbox="allow-scripts" + CSP 中运行；消息桥白名单；对读数/错误长度做限制；暂停/重置/停止；监控 iframe 自导航并停止。
- **本地优先**：卡片在 IndexedDB；已看/收藏/隐藏/预测选择/偏好用 localStorage；AI key 默认 sessionStorage，可选记住在本机。
- **PWA + Android**：离线壳缓存；Capacitor Android 工程；原生文件分享/系统返回。
- **无服务器**：没有 API 路由、数据库服务、账号、遥测；唯一网络能力是用户主动触发的 AI 请求。

---

## 内置卡

| 卡片 | 分类 | 你会做什么 | 带走什么 |
| --- | --- | --- | --- |
| 贝叶斯诊断 | 概率统计 | 拖患病率/灵敏度/假阳性，看 1000 人点阵与后验 | 阳性不等于患病 |
| 蒙提霍尔 | 概率统计 | 选门、坚持/换门；跑 10/100/1000 次 | 换门长期胜率 2/3 |
| 辛普森悖论 | 概率统计 | 拖两组重症比例，看组内与合并趋势 | 分组与合并可相反 |
| 中心极限定理 | 概率统计 | 选分布、调 n，连续抽 200 组 | 样本均值趋正态、变窄 |
| 线性变换 | 数学 | 拖 2×2 矩阵，看网格、单位正方形、行列式 | 行列式 = 有向面积缩放 |
| 排序算法 | 编程 | 选算法、步进/播放，看比较/交换 | 同样结果，代价不同 |
| 梯度下降 | 编程 | 拖学习率，看收敛/震荡/发散 | 学习率很关键 |
| 波的干涉 | 物理 | 拖频率/相位差/间距，看条纹 | 相位差决定加强或抵消 |

内置卡源码位于 scripts/cards/*.html，由 scripts/build-cards.mjs 打包为 public/cards/*.simtok.json。  
重新生成：

~~~bash
npm run cards:build
~~~

---

## 本地运行

需要 Node.js 24+。

~~~bash
npm install
npm run dev          # 本地开发
npm run typecheck
npm test             # Vitest 单元测试
npm run build        # 静态导出到 out/，并生成 out/sw.js
npm run preview      # python3 静态服务器，端口 4176
npm run test:e2e     # Playwright（默认 Firefox）
~~~

可选的生成脚本：

~~~bash
npm run cards:build       # 内置卡 -> public/cards
npm run fixtures:build    # 测试 fixture
npm run icons:build       # PWA 图标
npm run android:assets    # Android 图标与启动图
~~~

---

## 使用方式

### 刷卡片

- 顶部 tabs：全部 / 概率 / 数学 / 编程 / 物理。
- 顶部盾牌：只看内置卡（本机开关会记住）。
- 顶部交叉箭头：随机重刷当前筛选下的顺序。
- 顶部卡库：本机用户的“全部/内置/我的/导入/AI”、导入、新建、AI 生成。
- 顶部齿轮：AI 设置与责任边界。
- 底部“先猜一下 / 已猜再看”“看解释”“下一张”，以及收藏、更多操作。
- 舞台下方：暂停/继续、重置、停止（图标按钮，带 title 与 aria-label）。停止会卸载 iframe，并在舞台位置显示“舞台已停止”；重新点击运行即可。
- 键盘：↑/↓ 换一张；E 看解释；S 收藏；P 先猜一下；Esc 关闭 sheet。

打开“看解释”后才写入已看。未看优先、已看排后；为了不打扰阅读，打开解释时不会立刻重排当前 feed。  
全部看过后可点“随机重刷”重新排序。

### 预测与解释

- 预测题可选；选择会记录在本机，但不会写进导出文件。
- 解释 sheet 会显示你的答案、正确答案、headline、Markdown 正文、takeaway、tryThis 和来源。
- 来源 URL 只有 http/https 才渲染成链接；其他文本只显示为文本。

### 导入

1. 卡库 → 导入。
2. 选择 .simtok.json（≤ 1 MB）。
3. 应用做 JSON 解析、字段/大小/runtime 校验，并显示作者、许可、AI 标记、来源声明和安全提示。
4. 在沙箱里点击“运行预览”。
5. 预览发送 ready 后，点击“导入到本机”。
6. 卡片以“用户卡 · 未审核”、trusted=false 保存；点击运行后才记住信任。

冲突处理：

- 相同 id、相同内容：已存在相同卡片，可跳过或替换。
- 相同 id、不同内容：替换 / 另存为新卡（新 localId，保留 sourceId）/ 取消。
- 内置卡 id 不会被覆盖；导入内置卡副本按普通导入卡处理。

### 导出

- 卡片 ⋯ 菜单或卡库的“导出”。
- 生成 .simtok.json（单文件 CardPackage），可浏览器下载或系统分享。
- 导出文件只包含 CardPackage；不包含 key、已看、收藏、隐藏、预测选择、trusted、localId、origin。
- meta.exportable=false 时禁用导出。
- 应用不生成分享链接/二维码，不上传。

### 制作自己的卡

- 卡库 → 新建卡片。
- 填元数据、解释、作者/许可；粘贴完整自包含 HTML，或点“载入基础模板”。
- 点击“生成预览”，再在预览区点击“运行预览”。
- 预览回报 ready 后，“保存到卡库”才启用；保存为“我的卡”（created, trusted=false）。
- 已保存的“我的/AI”卡可编辑；编辑后重新预览，版本号递增。

基础模板展示了一个可拖动的正弦波控件，支持 ready / readout / seed / pause / reset 和键盘。

### AI 生成

这是可选功能，默认关闭，不配置 key 就不会发任何 AI 请求。

在设置里填写：

- Base URL（如 https://api.openai.com/v1 或本地 Ollama 的 http://localhost:11434/v1）
- 模型名
- API key（本地回环可留空；默认保存会话密文）
- 是否请求 JSON mode
- 是否“记住在本机”（写入加密后的密文）

“测试连接”会请求 GET /models。  
“生成卡片”会请求 POST /chat/completions 或 /responses，发送固定系统 prompt + 当前主题/分类/难度/补充说明；不发送卡库、已看记录或设备信息。

生成后：

- 模型输出必须是 JSON；应用解析、Zod 校验、填 app 字段；
- 结果进入沙箱预览，仍需用户点击“运行预览”；
- 预览 ready 后可“保存为我的卡”（origin=ai，trusted=false）；
- 可“微调元数据 / HTML”再手动预览、保存；
- 不自动重试；请求可取消；错误不包含 key；
- 失败、超时、CORS、401/403/404/429 都有可读提示。

AI 卡会强制标记 meta.ai.generated=true 并保留 provider/model；不会成为内置卡，也不会获得“已审核”徽章。

> 回环地址上的 Ollama 可不填 Key，需允许当前网页来源。

### 设置与隐私

- **本地卡片**：IndexedDB 数据库 simtok.cards。
- **轻状态**：localStorage（simtok:seen / saved / hidden / answers / only-builtin）。
- **AI 设置**：localStorage 的 simtok:ai-settings；不包含 key。
- **AI key** 使用会话密文，可选择记住。
- 卡片、已看、收藏、信任状态都不会上传；没有遥测。
- 删除卡片会清掉该卡的本地记录与已看/收藏/隐藏/预测选择/信任。

---

## 安全模型

所有卡片（包括内置卡）都通过 StageFrame 在 iframe 中运行：

~~~html
<iframe sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>
~~~

不添加 allow-same-origin / allow-forms / allow-popups / allow-top-navigation / allow-downloads / allow-modals。  
宿主在加载前把 CSP meta 放到 head 最前面：

~~~text
default-src 'none';
script-src 'unsafe-inline';
style-src 'unsafe-inline';
img-src data: blob:;
media-src data: blob:;
font-src data:;
connect-src 'none';
frame-src 'none';
object-src 'none';
base-uri 'none';
form-action 'none';
navigate-to 'none';
~~~

- 不使用 unsafe-eval。
- 卡片不能读写宿主 localStorage/IndexedDB/DOM；不能 fetch/XHR/WebSocket；不能弹窗、下载、提交表单或做顶层跳转。
- 卡片只通过 postMessage 发 ready/readout/error；宿主按白名单解析，最多 8 项读数，label ≤ 40 字符、value ≤ 80 字符，超限整条丢弃；错误文本截到 200 字符，只作为纯文本显示。
- 宿主验证 event.source 必须是当前 iframe；不受信来源/未知类型直接忽略。
- 用户卡第一次不自动运行；点击运行后 trusted=true，并持久化。卡库/菜单可撤销。
- 导入页与所有预览先点击才运行；预览不会写入 trusted。
- 如果 iframe 发生非预期的第二次文档加载（自身导航/重载），宿主立即停止它、卸载 iframe、显示“卡片试图离开当前页面”，并要求手动重载；不会自动循环重载。
- 舞台 HTML 审计（external src/href、fetch、localStorage、form、window.open 等）作为导入/预览提示，不作为唯一安全边界。

**残余风险**：CSP 和 sandbox 不能消除所有浏览器漏洞、CPU/电量耗尽、iframe 自身导航等在浏览器层面的限制。部分浏览器不支持 navigate-to；自导航请求可能在宿主感知前已经发起。请只运行你信任的卡片文件，并在需要时使用手动重载/删除。SIM 卡内容与 AI 输出未经项目方审核。

---

## 测试

- **Vitest 单元测试 53 个**：包校验、大小/评分限制、CSP 注入、HTML 审计、消息白名单、feed 排序/过滤、来源标签、导入导出、冲突判定、编辑器构建、AI JSON/请求/错误/取消/超时、IndexedDB 卡库。
- **Playwright E2E 9 个**（Firefox）：
  1. 内置卡流、分类 tabs、键盘、随机重刷、预测、解释、已看、收藏
  2. 卡库搜索、复制为我的卡、信任、隐藏、只看内置卡
  3. 导入、来源标签、沙箱门、导出下载、id 冲突另存、重复内容跳过
  4. 手动制作：模板、预览门、保存、运行
  5. AI：设置测试、BYOK、mock 生成、预览门、保存、key 不落 localStorage、导出不带 key
  6. 无 key 时禁用 AI
  7. 恶意 fixture：父页面存储、自身存储、popup、form、fetch 被阻止，无外网请求
  8. 自导航 fixture 被宿主检测并停止
  9. 移动视口：无横向溢出、舞台运行、翻页

~~~bash
npm run typecheck
npm test
npm run test:e2e
~~~

> E2E 默认使用 Firefox（容器内 Chromium headless 不稳定）；可用 SIMTOK_E2E_BROWSER=chromium 切换。测试需要 Node 24+ 与 Python 3 静态服务器。

---

## Android

- 安装包：[SimTok-0.4.0.apk](https://github.com/actrox/SimTok/releases/download/v0.4.0/SimTok-0.4.0.apk)
- 包名：com.simtok.app
- 版本：0.4.0（versionCode 4）
- 最低系统：Android 8.0（API 26）
- 权限：仅网络访问
- 竖屏；系统返回键关闭当前 sheet；文件分享走 Capacitor Filesystem + Share
- 签名：keystore 别名 simtok，RSA 2048，有效期 10000 天，APK Signature Scheme v2；证书 CN=SimTok
- SHA-256：b4f75546db5b2dc5c59dfd24de4ece863384c1e985d0fcdd78a454ee18fab3cc

重新构建：

~~~bash
npm run android:sync    # next build + npx cap sync android
npm run android:apk     # android:sync + scripts/build-android.mjs
~~~

或：

~~~bash
npm run build
npx cap sync android
node scripts/build-android.mjs
~~~

- Gradle Wrapper 使用 9.8.2；容器内已使用系统 Gradle 与 arm64 aapt2 路径（scripts/build-android.mjs 会自动检测）。
- 签名配置在 android/keystore.properties，密钥在 android/keystore/；两者在 .gitignore 中，请单独备份。丢失后无法覆盖安装更新。
- 公开仓库只保留 android/keystore.properties.example；请勿把真实 keystore 提交到公共仓库。

Android WebView 与浏览器行为基本一致；但 AI 请求仍受供应商 CORS 影响。文件导入使用系统文件选择器（Capacitor BridgeWebChromeClient 支持 onShowFileChooser）。导出通过 Filesystem 写入缓存，再打开系统分享。

---

## 部署网页版

~~~bash
npm run build
# 把 out/ 部署到 Cloudflare Pages / GitHub Pages / Netlify / 任意静态托管
~~~

GitHub Pages 子路径：

~~~bash
NEXT_PUBLIC_BASE_PATH=/simtok npm run build
~~~

out/ 包含 .nojekyll、manifest、图标、内置卡和 sw.js。应用无 API 路由、无环境变量密钥。  
静态资源（内置卡 manifest、卡片 JSON、PWA 文件）通过 assetPath 适配子路径。

---

## 项目结构

~~~text
app/                     Next.js 布局、样式、页面
components/
  SimTokApp.tsx          壳、tabs、feed、来源、sheet 状态
  CardShell.tsx          卡片元数据、舞台、读数、预测/解释入口
  StageFrame.tsx         iframe sandbox、CSP、信任门、消息桥、自导航监控
  FeedTabs.tsx           分类 tabs
  LibrarySheet.tsx       卡库：全部/内置/我的/导入/AI
  CreatorSheet.tsx       手动制作 + 基础模板 + 预览门
  AiGenerateSheet.tsx    BYOK 生成、预览、微调、保存
  ImportSheet.tsx        导入预览 + 冲突处理
  ExportSheet.tsx        导出/系统分享
  SettingsSheet.tsx      AI 设置、责任边界
  PredictionSheet.tsx    预测题
  ExplanationSheet.tsx   解释、来源、正确答案
  CardMenuSheet.tsx      卡片操作
  Sheet.tsx / Toast.tsx / ConfirmDialog.tsx / SafeMarkdown.tsx / icons.tsx
lib/
  types/card.ts          CardPackage / LocalCardRecord / 分类
  validateCard.ts        Zod 校验 + 大小限制
  csp.ts                 stage CSP 与 HTML 审计
  messages.ts            消息白名单
  storage.ts             Dexie / IndexedDB
  library.ts             provenance / 来源标签 / 合并
  feed.ts                本地随机、未看优先、过滤
  importExport.ts        导入导出、冲突、另存、哈希
  cardFiles.ts           下载/系统分享
  editor.ts              表单 -> CardPackage
  templates.ts           基础舞台 HTML
  aiPrompt.ts            AI system/user prompt
  aiClient.ts            OpenAI-compatible 客户端、JSON 解析、错误
  aiSettings.ts          provider 设置与 key 存储
public/cards/            58 张内置卡 + manifest
scripts/
  build-cards.mjs        内置卡打包
  build-sw.mjs           PWA service worker
  build-icons.mjs        PWA 图标
  build-android-assets.mjs
  build-android.mjs
  build-fixtures.mjs
tests/
  e2e/                   Playwright
  fixtures/              导入/AI/安全/自导航 fixture
  setup.ts
android/                 Capacitor Android 工程
~~~

---

## 已知限制

- **没有公共发现/账号/云同步/评论区/排行**：产品没有服务器，用户卡传播只能靠文件。
- 本地回环地址支持免 Key，远程服务请使用 HTTPS。
- **仅单文件导入/导出**：批量导出/导入（M1）未做。
- **没有公共卡片库/审核后台/举报机制**：用户卡由用户负责；上架前需评估 UGC/AI 合规要求。
- **iframe 自导航残余风险**：宿主能发现并停止第二次加载，但无法阻止浏览器在加载前已发起的外部导航请求；部分浏览器不支持 navigate-to。
- **CPU 耗尽**：没有强制 CPU 限额；离屏卸载、暂停、重置和停止可回收，但卡死的主线程只能靠宿主刷新/停止。
- **没有 Service Worker 的复杂离线策略**：仅缓存静态壳/内置卡；AI 需要网络。用户卡在 IndexedDB 中。
- **内置卡审核元数据为项目元数据**：正式发布前应完成真实学科审核并替换 reviewedBy/reviewedAt；内置卡也可导出后再导入成为未审核用户卡。
- **Android 真机覆盖**：容器内验证构建/签名/清单/网页自动化；仍需目标设备实测（Chrome/WebView、文件选择器、分享、安全区）。
- **未实现 iOS / AAB / 应用商店上架材料 / 崩溃统计 / 自动更新**。
- **名称查重**：SimTok 为暂定名，发布前需查重。

---

## 设计文档与许可

- [SimTok 设计文档](./SimTok-设计文档.md)
- 代码许可：MIT（见 LICENSE）
- 内置卡内容许可字段：CC BY 4.0（项目元数据）

SimTok 不上传、不托管、不推荐、不审核用户卡。用户对自己制作、导入和分享的卡片内容、版权、隐私和合规负责。  
AI 生成内容可能错误或低质；保存前请预览并自行核对。卡片不提供医疗、法律、投资等专业建议。
