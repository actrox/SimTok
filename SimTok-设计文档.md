# SimTok 设计文档

> 版本：v0.2（用户卡片 / AI 生成版）  
> 日期：2026-12-25  
> 暂定名：**SimTok**（发布前查重，可改）  
> 一句话：一屏玩一个“小实验”，刷完一个直觉就走；卡片可以像文件一样导出、导入、自己做、让 AI 做。  
> 形态：纯静态 Web / PWA；无账号、无自建服务器；可选 AI（用户自带 key 直连模型）。  
> 参考：本工作区 GitTok 的壳（暗色舞台、手机壳、顶部 tabs、全屏卡片流、底部 sheets）；只借交互与视觉结构，不接 GitHub 业务。  
> 定位：**给好奇的人玩的概念卡**，不是考试辅导；不提供医疗、法律、投资等专业建议。  
>
> **v0.2 变更**：  
> 1. 卡片统一为可携带的 **SimTok Card Package**（元数据 + 自包含 HTML 模拟）。  
> 2. 支持导出 / 导入、用户自制卡片、用户之间通过文件自行传播。  
> 3. 用户卡运行在 **sandbox iframe** 中；不提供上传、公共卡片库、索引、推荐、审核或服务器分发。  
> 4. 新增 **AI 生成卡片**（BYOK、可选、直接调用用户配置的 OpenAI-compatible 接口）；不增加自建服务器。  
>
> **关键取舍**：为了让 AI 能自由生成任意交互、用户能真正“做自己的卡”，v0.2 的卡片是自包含 HTML/JS，需要运行用户代码。安全依赖 sandbox + CSP + 尽量禁网络 + 导入确认；这不能消除所有风险（包括 CPU 耗尽与 iframe 自导航）。若你不接受运行用户代码，可以退回到“固定安全引擎”的卡片格式，但 AI 生成和自定义能力会受限（见 §1.6）。

## 0. 一页结论

| 项目 | 决定 |
| --- | --- |
| 产品 | GitTok 式全屏卡片流：一屏一个可交互小实验；每张 1–3 分钟 |
| 卡片 | **SimTok Card Package**：JSON 元数据 + 自包含 HTML/JS 舞台；所有卡都能导出/导入 |
| 卡片来源 | 内置卡（随包、已审核）、本地自制卡、导入卡、AI 生成卡；用来源标签区分，不伪造“官方” |
| 传播方式 | **只做文件导出/导入**；用户之间自己用微信/AirDrop/网盘传；App 不提供上传、公共卡片库、索引、推荐、审核、托管 |
| AI | 可选，BYOK：用户在设置里填 OpenAI-compatible base URL / model / key，浏览器直连；AI 生成元数据 + 舞台 HTML；预览确认后保存；用户承担费用 |
| 安全 | iframe `sandbox` + CSP；尽量禁资源/网络、禁同源、禁顶层跳转/表单弹窗；只通过 `postMessage` 回传读数；导入卡默认点击后才运行；CPU/自导航等残余风险见 §6.3 |
| 本地数据 | 本地卡在 IndexedDB（Dexie）；已看/收藏/设置用 localStorage；**导出文件不包含 key、已看、收藏、trusted** |
| 技术 | Next.js 16 静态导出 + React 19 + TypeScript + iframe runtime；可选 PWA / Capacitor |
| 无服务器 | 没有 API 路由、数据库服务器、账号、遥测；唯一网络能力是用户主动打开的 AI 请求；不承载用户卡片的分发 |
| 成本 | 无后端、无内容分发、无素材版权；AI 由用户自付；主要成本是制作/审核内置卡与实现 runtime 的时间 |
| MVP | 卡片包格式 + 沙箱 runtime + 导入/导出 + 本地卡库 + 自制/粘贴 HTML + AI 生成 + feed；至少 2 张内置卡（目标 8 张） |
| 责任边界 | App 不发布/不托管/不推荐用户卡；用户对自己制作、导入、分享的卡片内容与许可负责；内置卡由项目方审核 |

## 1. 产品定位

### 1.1 目标用户

- 对数学、物理、编程、统计有好奇心的人；
- 想在碎片时间看/玩一个“30 秒能懂的交互解释”的学生和成年人；
- 想做自己的课堂演示、学习卡、科普卡的人；
- 愿意用 AI 生成卡片、或从朋友那里导入卡片的用户。

**不优先面向：**

- 必须按考试大纲提分、需要题库/排名/证书的应试用户；
- 需要云同步、班级管理、教师后台的机构用户；
- 期望“上传卡片到公共社区”的用户——本产品没有服务器；但用户可以自己导出文件传给朋友。

### 1.2 卡片就是文件

SimTok 的基本单位是一张 **可携带卡片**：

- 一张卡 = 一个 JSON 文件（`.simtok.json`）；
- JSON 里有标题、分类、说明、预测题、来源，以及一个自包含的 HTML 舞台；
- 这个文件可以直接发给别人，对方导入后即可玩；
- 不需要账号、不需要联网、不需要把卡片上传到任何服务器；
- 用户也可以用自己的卡替换/扩展 feed；内置卡是随 App 发布的“官方带审核”卡片。

**这不等于“公共平台”。** App 不提供在线卡片目录、上传、审核、推荐、热度、评论或分享链接；传播只发生在用户自己的文件传输渠道。

### 1.3 与 GitTok 的关系

**相同：**

- Next.js 静态导出，`out/` 部署到 GitHub Pages / Cloudflare Pages；
- 桌面端 `stage` + 中间 `phone-shell` + 两侧信息栏；
- 顶部 `feed-tabs` 切换分类、`feed-scroll` 全屏上下滑；
- 底部 `sheet` 做解释/卡库/设置；
- 暗色背景 + 珊瑚/琥珀点缀；本地状态、无登录、无服务器。

**不同：**

| GitTok | SimTok |
| --- | --- |
| 推荐/日榜/周榜/月榜/新榜 | 全部/概率统计/数学/编程/物理 |
| GitHub 项目卡 | 自包含模拟卡，直接玩 |
| GitHub Search / Star / Fork / 评论 / 翻译 | 全部没有；不请求 GitHub 或任何内容 API |
| 无限榜单 | 内容来自内置卡 + 本地卡；刷完可重刷 |
| 数据来自 GitHub | 卡片是本地文件/IndexedDB；AI 是可选外部请求 |
| Token / Keystore | 不需要 Token；AI key 由用户本地保存 |

### 1.4 设计原则

1. **先动手，后解释**：每张卡先给一个可玩/可拖的舞台，再给解释。
2. **一张卡只讲一件事**：一个概念、一个反直觉点、一个“aha”。
3. **卡片是用户自己的文件**：能导出、能导入、能修改、能传给别人。
4. **可把 AI 当作者**：AI 可以起草卡片；用户预览、确认、负责；标签透明。
5. **无服务器、无分发**：没有账号、没有公共卡片平台；App 不托管用户卡。
6. **安全边界清晰**：用户卡在沙箱里运行；不信任 HTML 不自动运行；导入前确认。
7. **碎片时间**：1–3 分钟能完成；不需要先选课、登录或读长文。
8. **不制造焦虑**：不做排行榜、积分、抽奖、连续签到压力。

### 1.5 非目标（MVP 不做）

- 不做公共卡片社区、上传、云同步、账号、评论、排行榜；
- 不做内容审核团队/审核后台；内置卡由项目方审核，用户卡不由项目方发布；
- 不做官方卡片的在线商店或付费课程；
- 不做视频/直播/长文；
- 不做 3D 引擎、物理引擎；用户可用 Canvas/SVG/WebGL，但内置卡 MVP 以 2D 为主；
- 不做多用户协作编辑；
- 不做“云端 AI 生成卡片”——AI 只由用户浏览器直连其选择的供应商；
- 不做 AI 自动发布/自动分享。

### 1.6 关键取舍：HTML 用户卡

**为什么选择 HTML：**

- AI 生成一个自包含交互页面，比让它生成特定 React 组件/DSL 更自由；
- 用户可以制作任意自己想要的交互（排序、波、概率、图形、甚至小游戏）；
- 导出的卡片文件可以直接发给别人；不需要构建步骤；不需要服务器；
- 无需维护一个有限的引擎/DSL，不会限制 AI 的创意。

**代价与边界：**

- 卡片 HTML 是用户代码；需要 iframe sandbox + CSP，且仍不能保证阻止所有浏览器漏洞；
- 可能卡死/耗电；需要“运行/停止/重载”控制与导入警告；
- 用户卡可能误导、侵权或包含不当内容；App 不做中央审核/托管；
- 官方卡（随包）需要审核；用户卡/AI 卡必须明确标为未审核；
- 如果这些风险不可接受，可考虑“固定安全引擎 + JSON 参数”的只读卡片模式，但 AI 生成和用户自由度会明显下降。

> v0.2 按当前需求选择 HTML 卡片，**但把安全控制写成硬要求，而不是可选项**。

## 2. SimTok Card Package

### 2.1 文件格式

- 扩展名：`.simtok.json`（内容为 JSON）；
- 一个文件一张卡；不需要 ZIP、不需要外部资产文件；
- `stage.html` 必须自包含（CSS/JS/图片 data URI 都内联）；
- 大小上限：单个 package ≤ 1 MB；`stage.html` ≤ 512 KB（可调配置）；
- 字符集 UTF-8；内容为中文/英文均可；`lang` 可选。

```ts
export type SimCategory = "probability" | "math" | "physics" | "cs";

export interface SimPrediction {
  question: string;
  options: string[];        // 2–4 个
  answerIndex: number;
}

export interface SimSource {
  title: string;
  url?: string;
}

export interface SimExplanation {
  headline: string;         // 一句话 aha
  body: string;             // Markdown，2–4 段，sanitize 后展示
  takeaway: string;         // 一句带走
  tryThis?: string;
  sources: SimSource[];
}

export interface CardMeta {
  author?: { name?: string; contact?: string };
  license?: string;         // 例如 "CC BY 4.0"、"保留所有权利"
  ai?: { generated: boolean; provider?: string; model?: string };
  reviewedBy?: string;      // 仅内置卡可信；导入卡不因此获得“已审核”标签
  reviewedAt?: string;
  createdAt: number;
  updatedAt?: number;
  exportable?: boolean;     // 默认 true；设为 false 时 UI 隐藏导出
}

export interface CardPackage {
  schema: "simtok.card";
  schemaVersion: 1;
  id: string;               // 包的 id；本地入库时可因冲突另存
  version: number;
  title: string;
  subtitle: string;
  category: SimCategory;
  tags: string[];
  difficulty: 1 | 2 | 3;
  estimatedMinutes: 1 | 2 | 3;
  prompt?: string;
  prediction?: SimPrediction;
  explanation: SimExplanation;
  stage: {
    runtime: "html-v1";
    html: string;           // 完整、自包含的 HTML 文档
  };
  meta: CardMeta;
}
```

- `stage.runtime` 版本化；App 只运行自己支持的 runtime。
- `id` 是包的身份；本地入库时还要有本地 id，用于 ID 冲突和来源区分（见 §4）。
- `meta.license` 与 `meta.author` 由作者填写；**默认不是“可自由传播”**，用户自行确认权利。
- `reviewedBy` 只对随包内置卡有信誉意义；导入卡即使带这个字段，也不应显示“已审核”徽章（见 §6）。
- `exportable: false` 用于许可不允许导出的内置卡；用户自建/AI 卡默认 true。
- 不包含：AI key、已看/收藏、trusted、设备信息、用户 id。

### 2.2 舞台（stage.html）契约

`stage.html` 是一个完整的 HTML 文档，但只能做“实验的中间区域”：

- **必须**自包含：无外部网络资源、无 CDN、无远程字体/图片/脚本；
- **可以**使用 Canvas、SVG、WebGL、Web Audio、CSS 动画、内联 JS；
- **不能**依赖宿主 DOM/CSS；不能假设自己在某个固定尺寸；布局自适应 iframe；
- **不能**访问父页面存储/窗口属性；不能跳转顶层页面；不能弹窗/表单/下载；
- **不能**依赖网络（宿主 CSP 会尽量阻止资源与 `fetch`/XHR；但 iframe 自身导航等残余风险不能完全靠 CSP 消除，见 §6.3；卡片不要依赖网络）；
- 如果需要随机，使用宿主提供的 `seed`（或自己从 seed 派生），不要依赖当前时间；
- 需要暴露“读数”时，用 `postMessage`（见 §6.2）；
- 需要响应重置/暂停时，可监听宿主消息；不实现也可以（宿主可重载 iframe 重置）；
- 需要可访问：控件可用键盘；标签清晰；不只靠颜色表达；有文本读数/描述。

**舞台消息协议（建议 v1）**

```ts
// 卡片 → 宿主
type CardToHost =
  | { source: "simtok-card"; type: "ready" }
  | { source: "simtok-card"; type: "readout"; items: { label: string; value: string }[] }
  | { source: "simtok-card"; type: "error"; message: string };

// 宿主 → 卡片
type HostToCard =
  | { source: "simtok-host"; type: "seed"; seed: number }
  | { source: "simtok-host"; type: "pause"; paused: boolean }
  | { source: "simtok-host"; type: "reset" };
```

- 卡片与宿主都用 `postMessage("*")`；`sandbox` 内是 opaque origin，不能用具体 origin。
- 宿主对 `readout` 做严格校验：最多 8 项；label/value 都是短字符串；不渲染为 HTML。
- 宿主忽略未知消息、未知来源字段和格式错误的消息。
- 卡片发 `ready` 后，宿主下发 `seed`；卡片用 seed 初始化随机状态。
- 暂停/重置是“尽力而为”；宿主可以重载 iframe 做强制重置；内置卡必须支持。
- 不要把宿主 `postMessage` 当成安全输入；宿主只使用白名单事件。

### 2.3 来源与可信度

每张卡在本地有一个 **provenance**，不由包内字段决定：

| 来源 | 含义 | 标签 | 自动运行？ |
| --- | --- | --- | --- |
| `builtin` | 随 App 打包、项目方审核 | 内置卡 | 是 |
| `imported` | 用户导入的文件 | 用户卡 · 未审核 | 否（点击后运行） |
| `created` | 用户手动创建/编辑 | 我的卡 | 否（点击后运行） |
| `ai` | 用户用 AI 生成 | AI 生成 · 未审核 | 否（点击后运行） |

- 导入的卡即使 `meta.reviewedBy` 写了谁，也只显示“用户卡 · 未审核”；不能让作者自封“官方”。
- 内置卡可以导出；导出后再导入到另一台设备，就成为 `imported`，不保留“内置”信任。
- 用户编辑自己的/AI 卡后，标签仍为“我的/AI 生成”；可修改 `meta.ai.generated` 吗？UI 可允许，但默认保留；最终由用户负责。
- 用户可把导入卡“另存为我的卡”再编辑；另存后 origin 变为 `created`，但保留原 `author/license`（如存在）并显示“改编自…”。
- 删除本地卡：只删除本地记录和 seen/saved；不影响任何服务器（没有服务器）。

### 2.4 内置卡的内容标准

内置卡（随包）必须：

1. 一个概念、一个可操作变量、一个可观察结果；
2. 有准确来源与模型假设；
3. 经过学科审核（数学/物理/CS/统计背景的人）；
4. 有预测题（可选）、解释、takeaway、tryThis；
5. 移动端可玩；键盘可操作；有文本读数；
6. 不依赖外部网络/素材；
7. 有 `reviewedBy/reviewedAt`；版本化；
8. 不夸大、不伪造数据、不制造焦虑。

用户卡/AI 卡不强制满足（也无法强制）；但 App 可提供“卡片制作检查清单”，让用户自查。

## 3. 核心体验

### 3.1 外壳与布局

沿用 GitTok 的 `stage`：

- 桌面：左侧品牌/说明；中间手机壳；右侧“已看/我的卡/AI”状态；移动端全屏；
- 顶部：SimTok + 卡库/设置；分类 tabs：全部/概率统计/数学/编程/物理；
- 卡片流：一屏一卡、全屏、上下滑（只在安全区，见 §3.5）；
- 解释/预测/卡库/设置都用底部 sheet；
- 顶栏徽标 `LOCAL` / `NO SERVER`；不显示 GitHub；
- 视觉沿用 GitTok 暗色舞台 + 手机壳 + 珊瑚/琥珀点缀；分类色：概率琥珀、数学青、编程绿、物理紫；
- 画布/iframe 区域使用暗色底、网格、亮线；读数为等宽字体；不加外部字体。

### 3.2 一张卡的结构

```text
┌────────────────────────────────────┐
│ [分类]  标题                 1 分钟   │
│ 副标题 / 一句话问题                  │
│  来源标签：内置 / 我的 / 导入 / AI     │
│                                    │
│        沙箱 iframe 舞台              │
│      （Canvas/SVG/WebGL 等）         │
│                                    │
│ 读数：后验 15%  |  重置  暂停/继续     │
│                                    │
│ [先猜一下] [看解释] [下一张]  ★  ⋯    │
└────────────────────────────────────┘
```

- 来源标签是 App 根据本地 provenance 显示，不依赖包内文本。
- 用户卡未 trusted 时，舞台位置显示“用户卡，点击运行”；点击后写入 trusted 并加载 iframe。
- `⋯` 菜单：导出/另存为我的卡/删除/编辑（按来源可用）。
- 底部“看解释”打开 sheet；`下一张` 始终存在。
- 如果解释中包含来源 URL，只显示为文本/链接；不自动加载页面。

### 3.3 预测与解释

- 预测可选；有预测题的卡显示“先猜一下”；点开后选择。
- 解释 sheet 显示：用户答案对错、headline、body、takeaway、tryThis、sources；卡片来源与 AI/用户标签也显示。
- 用户卡的解释文本即使不准确，App 不审核；App 只做 Markdown sanitize。
- 标记 seen：打开“看解释”后写入 `seen`；不改变 FSRS（本产品没有 FSRS）。
- 收藏：星标，本地记录；不参与算法。
- 不显示“正确率排行榜”。

### 3.4 卡片来源与“官方”标签

- 内置卡：随包、审核、可信；可直接运行。
- 用户卡：导入/自制/AI；未审核；默认点击运行；可编辑/导出/删除。
- 不得在 UI 上把导入卡显示成“官方”；不得根据包内 `meta.reviewedBy` 自动打“已审核”。
- 如果用户把内置卡导出再导入，会成为导入卡；这是有意设计。
- 用户卡若来源为 AI，显示“AI 生成 · 未审核”；即使 AI 卡来自内置卡改编。

### 3.5 翻页 vs 交互（沿用 v0.1）

iframe 内的 Canvas/SVG 自己接收触摸/鼠标；整屏翻页不能抢：

- 顶部安全区/底部安全区可上下滑翻页；
- 中间 iframe 区域只操作卡片，不翻页；
- 始终有“下一张”按钮；
- 桌面 `↑/↓` 翻页；stage 内滚轮不翻页；
- 翻页容器 `scroll-snap`；iframe 内 `touch-action` 由卡片管理；
- 预测/解释 sheet 打开时暂停/遮住翻页；关闭恢复；
- 用户卡首次运行需要点击，不会因为“自动运行”导致误触；
- 翻页时销毁/暂停离屏 iframe，节省资源。

### 3.6 卡片流、已看、收藏

- 流的内容 = 内置卡 + 用户本地卡（我的/导入/AI）；不包含“别人的在线卡片”。
- 不提供公共推荐/热门/最新；分类 + 本地随机 + 已看优先。
- `seen` / `saved` / `hidden` 存 localStorage（按卡片本地 id/包 id）；不存服务器。
- 全部看过后可“随机重刷”；不强制循环。
- feed 的“官方/用户”来源标签始终可见；可加“只看内置卡”开关，方便安全使用。
- 用户卡未 trusted 时，在 feed 中显示“点击运行”，不自动加载 HTML。

### 3.7 卡库与卡库操作

**卡库 sheet**

- 子 tab：全部 / 内置 / 我的 / 导入 / AI；
- 搜索标题/标签；分类筛选；
- 每项显示来源标签、标题、分类、版本、已看/收藏、trusted 状态；
- 操作：
  - 内置卡：打开 / 导出（若 exportable）/ 复制为我的卡；
  - 我的/AI 卡：打开 / 编辑 / 导出 / 另存为 / 删除；
  - 导入卡：打开 / 导出 / 另存为我的卡 / 删除 / 信任或撤销信任；
  - 所有卡：复制文件（若支持）或下载；没有“发布/上传/分享到社区”。
- 不显示 AI key、不显示其他用户信息。

### 3.8 制作自己的卡片

入口：卡库 → “新建卡片” / “用 AI 生成”。

**手动模式**

- 表单：标题、副标题、分类、标签、难度、预计分钟、问题、预测、解释、来源、作者、许可；
- 舞台：粘贴自包含 HTML；可提供“基础模板”按钮（空白 Canvas + 读数桥接）；
- 预览：在沙箱 iframe 中运行；必须由用户点击“运行预览”；
- 保存：写入本地卡（origin `created`，trusted 默认 false）；可导出；
- 高级模式：直接编辑 JSON（可选；MVP 可只提供 HTML 文本框）；
- 不要求用户会 React；但需要能写/粘贴 HTML；AI 是给不想写代码的人用的。

**AI 生成模式**

- 表单：一句话想法/主题；分类/难度；可选补充材料；可让 AI 生成标题、预测、解释、舞台；
- 调用用户配置的模型；预览生成的元数据与舞台（点击运行预览）；
- 用户可以“重新生成”“修改元数据”“保存为我的卡”；保存后 origin `ai`；
- 生成的内容不自动成为内置卡，不自动分享；
- 详见 §5。

**导入别人的卡片**

- 文件选择 → 校验 → 展示信息 → 点击运行预览 → 信任/保存；
- 见 §4。

### 3.9 空状态与结束状态

- 初次打开：显示内置卡；不弹全屏教程；提示“中间可以玩，顶部/底部上滑换一张”。
- 没有用户卡时：卡库提供“导入/新建/AI 生成”。
- 没有内置卡（开发模式）：显示“还没有内置卡”；不显示假内容。
- 分类为空：引导看全部或导入。
- 全部看过：显示本地全部已看；可“随机重刷”/“只看内置卡”。
- 用户卡未信任：显示“点击运行用户卡”；拒绝/撤销后不再自动运行。
- 卡片 HTML 出错：显示“卡片无响应/出错”，可重载、删除、标记；不影响 App 壳。

## 4. 导出、导入与传播

### 4.1 导出

- 入口：卡片 `⋯` 菜单 / 卡库操作 / 制作完成页。
- 文件：`.simtok.json`；内容为 `CardPackage`。
- 不包含：`seen/saved/trusted/origin`、AI key、设备信息、AI prompt（默认不存/不导出）。
- 若 `meta.exportable === false`：隐藏导出；用户卡默认 true。
- 导出内置卡：保留 `meta.reviewedBy/license`，但接收方导入后仍是“导入卡·未审核”。
- 导出用户卡：保留 `meta.ai`/作者/许可；用户可以自行修改元数据；`origin` 不导出。
- 导出后通过浏览器下载或 `navigator.share({ files })` 分享文件；App 不上传。
- 不做“生成分享链接”或“二维码”；用户通过自己的渠道传文件。
- 可选（M1）：批量导出“我的卡片”为一个 JSON 数组/文件包；MVP 只单卡。

### 4.2 导入

- 入口：卡库 → “导入卡片”；支持单文件；可选多文件（M1）。
- 步骤：
  1. 读取 JSON；限制大小（≤ 1 MB）。
  2. Zod 校验 schema/schemaVersion/字段；校验 `stage.runtime` 支持；限制 `stage.html` 大小。
  3. 校验文本长度、来源、预测答案、解释结构；检查 HTML 基本安全（见 §6）。
  4. 展示卡片信息（标题、作者、许可、AI 标志、来源声明）。
  5. 用户点击“运行预览”（sandbox）；未点击不运行。
  6. 用户确认导入；保存到本地；origin `imported`、trusted `false`。
  7. 提示“导入卡未审核；只运行你信任的卡片”。
- `id` 冲突：
  - 内容哈希相同 → 提示“已存在”，跳过或替换；
  - 内容不同 → 询问“替换 / 另存为新卡 / 取消”；另存时生成新的本地 id，保留 `sourceId`；
  - 内置卡 id 不覆盖；导入内置卡副本按普通导入卡处理。
- 不自动运行、不自动加入内置、不自动分享；除非用户之后手动点击“信任/运行”。
- 导入失败：说明哪个字段/哪一步错；不破坏已有卡；不部分写入（单文件事务）。

### 4.3 用户之间的传播

- App **不负责**用户卡的传播：没有上传、公共目录、推荐、检索、审核、分发服务器；
- 传播方式：用户自己导出文件，通过微信/AirDrop/邮件/网盘等发给另一个人，对方导入；
- 传播范围、内容、许可、隐私由用户自行负责；
- App 不追踪“谁分享给了谁”；
- 内置卡由 App 随包发布；它们与用户卡分开；用户卡不代表项目方观点；
- 如果某张用户卡造成问题，用户可本地删除；没有云端撤回；
- 建议在 UI 的导入/导出/制作页明确显示以上责任边界。

### 4.4 内置卡导出

- 内置卡也是 `CardPackage`；可导出（除非许可禁止）；便于用户离线携带/分享；
- 接收方导入后为未审核的导入卡；不能自动获得“内置”信任；
- 内置卡的许可与来源随包保留；用户传播时需遵守许可。

## 5. AI 生成卡片

### 5.1 原则

- **可选**：默认关闭；不配置就不发任何 AI 请求；
- **BYOK**：用户填 base URL、model、API key；浏览器直连供应商；不经过我们的服务器；
- **用户付费用**：费用由用户与供应商结算；
- **不自动**：不自动生成、不自动发布、不自动分享；
- **输出不可信**：AI 生成的 HTML/说明必须预览；保存后标“AI 生成”；
- **不替代审核**：内置卡仍由项目方审核，AI 卡不是内置卡；
- **最小数据**：只发送用户当前的提示词/主题，不发送整个卡库、已看记录或设备信息；
- **无 key 也能用**：不用 AI 也能导入/制作/玩内置卡。

### 5.2 设置与安全

- 设置项：`baseUrl`、`model`、`apiKey`、是否 JSON mode、测试连接、清除 key；
- 默认只存 `sessionStorage`；用户主动勾选“记住在本机”才存 `localStorage`；
- key 不写入 IndexedDB、不写入导出文件、不写入本地卡片包；
- 错误消息不包含 key；不记录请求正文；
- 浏览器直连必须供应商支持 CORS 与 `Authorization`；不支持时给出可操作提示；支持本地 Ollama（需配置 `OLLAMA_ORIGINS`）；
- 超时 60–120s；支持取消（AbortController）；
- 模型/供应商由用户选择；项目方不承担费用、不提供 key；
- 如果用户想完全离线：不要启用 AI，用本地导入/手动制作；
- 提示：AI 生成的代码可能在 iframe 中卡死或耗电；请先预览，只信任你认识的来源。

### 5.3 生成流程

1. 用户点“用 AI 生成”；
2. 填写主题/想法、分类、难度、可选参考资料；可显示“将调用你的 provider，可能产生费用”；
3. App 构造 prompt（§5.4），直接 fetch；
4. 解析 JSON（去围栏、取对象、JSON.parse）；Zod 校验；
5. 若失败：显示错误摘要，允许“重试”或“修改提示”；
6. 若成功：展示卡片信息 + “运行预览”（sandbox iframe）；
7. 用户可“重新生成 / 修改元数据 / 保存为我的卡”；高级模式可编辑 `stage.html` 文本后再预览/保存（默认不展示代码编辑器）；
8. 保存：`origin: "ai"`, `trusted: false`；`meta.ai = { generated: true, provider, model }`；`createdAt` 由 App 覆盖；
9. 卡片进入本地卡库/feed；可导出、分享文件；
10. 不自动加入内置，不自动上传。

### 5.4 Prompt 契约

发给模型的 system/user prompt 至少要包含：

- 输出一个 JSON 对象，字段符合 `CardPackage`；不要 Markdown 围栏/解释；
- 一个概念、1–3 个主控件、1–3 分钟；
- 标题/副标题/预测（可选）/解释/来源；
- `stage.html` 是完整自包含 HTML；inline CSS/JS；无外部 URL/字体/图片/脚本；无网络请求；
- 禁止跳转顶层、弹窗、表单提交、下载、`window.open`；
- 不使用 `localStorage`/父页面数据；只通过 `postMessage` 发送 `ready/readout/error`；读数最多 8 项；
- 使用 `requestAnimationFrame`，不要 `while(true)`/忙等；避免超大循环/粒子；响应尺寸变化；
- 控件可键盘操作；标签清晰；不只靠颜色；支持 `prefers-reduced-motion`；
- 不使用真实患者/个人数据；不抄袭受版权保护的图片/文本；不生成医疗/法律/投资等个体化建议；
- 如果无法可靠生成，返回错误/简单版本，不要编造；
- 语言：默认中文（可指定英文）；单位/坐标轴标注；模型假设说明；
- 5–8 个不重复、合理的 AI 生成思路可在用户提示中给示例（不需要每张都写满）。

> 具体 prompt 模板见附录 C。模型可能不遵守，因此 App 必须做 schema 校验 + 沙箱预览 + 用户确认。

### 5.5 校验与预览

- JSON/Schema 校验（Zod）；
- `stage.html` 长度 ≤ 512 KB；包 ≤ 1 MB；
- `meta.ai.generated` 强制为 true（除非用户手动另存为我的卡并编辑）；
- 运行预览始终在沙箱; 不直接把 AI HTML 写入主 DOM；
- 解释 body 用 Markdown sanitize；
- 如果生成的 HTML 含外部地址/网络 API，CSP 会尽量阻止；UI 可提示“检测到外部引用，建议重试”；iframe 自导航等残余风险需宿主监控，见 §6.3；
- 重试：用户手动触发；不自动无限重试；
- 预览卡死：提供“停止/重载”；若主线程被卡，刷新页面；记录风险。

### 5.6 限制与责任

- AI 生成内容可能错误/低质/重复；不提供任何准确性保证；
- 用户必须预览；保存不代表项目方认可；
- 生成的卡片标签“AI 生成·未审核”；用户可在导出/分享前自查；
- AI 服务条款由用户与其供应商约定；生成代码/文本的许可归属由用户确认；
- 不将 AI 生成内容冒充内置卡；不自动发布；
- AI 不用于“用户卡审核”。

## 6. 安全、沙箱与信任

### 6.1 运行环境

所有卡片（包括内置）都在 `<iframe>` 中运行：

```html
<iframe
  sandbox="allow-scripts"
  referrerpolicy="no-referrer"
  loading="lazy"
  title="SimTok 卡片"
/>
```

- **不添加** `allow-same-origin`、`allow-forms`、`allow-popups`、`allow-top-navigation`、`allow-downloads`、`allow-modals`；
- 只允许脚本（交互所需）；不授予剪贴板、摄像头、麦克风、地理位置等权限；
- 宿主通过 `srcdoc`/受控文档加载 HTML；在加载前注入 CSP & runtime 约束；
- iframe 使用独立唯一的 opaque origin；不能读写宿主 localStorage/IndexedDB/JS 对象。

**CSP（宿主注入/包装）**

```text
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
```

- `default-src 'none'` 阻止大部分外部资源与网络；
- `script-src 'unsafe-inline'` 允许自包含内联脚本；**不包含** `'unsafe-eval'`（避免 eval/new Function）；
- 不允许外部字体/图片/字体网络；
- 可额外添加 `navigate-to 'none'`（浏览器支持有限）；不能只依赖它，宿主仍需监控 iframe 的非预期导航；
- 需要图片时用 data URI（注意大小限制）；
- CSP 与 sandbox 双保险；外链/网络请求应被阻止。

### 6.2 消息桥

- 卡片发消息用 `{ source: "simtok-card", type: "readout", ... }`；宿主发 `{ source: "simtok-host", ... }`；
- 宿主只接受白名单 event，严格校验类型/长度；不把消息内容当 HTML；
- 卡片不能通过消息读取宿主数据；宿主不向卡片发送身份/密钥/卡库；
- 读数 `items` ≤ 8，label/value 字符串长度受限；超限丢弃；
- 卡片发来的错误消息只显示为短文本；
- `postMessage` 的 `targetOrigin` 用 `"*"`（opaque origin），宿主验证消息内容即可；不依赖 origin 识别。

### 6.3 导入卡/AI 卡的风险

- 恶意卡片可以显示误导内容、伪造“官方”外观、消耗 CPU/电量；
- 用户卡可以在 iframe 内要求输入，但无法联网发走；仍不建议输入密码/隐私；
- iframe 沙箱/ CSP 不能保证阻止浏览器 0-day、所有资源耗尽、或 iframe 自身导航（例如 `location.href` 加载远程页面）；沙箱禁止顶层跳转，但自身切换仍可能发生；
- 因此：
  - 用户卡默认不自动运行，先点击；
  - 导入页必须展示“未审核”；
  - App 不提供公共目录/推荐，减少恶意卡传播面；
  - 用户只运行自己信任的文件；
  - 提供“停止/重载/删除”与“只看内置卡”开关；
  - 内置卡经过审核；用户卡责任归用户。

### 6.4 不负责传播 / 责任边界

- 项目方不托管、不上传、不索引、不推荐、不审核用户卡片；
- 项目方不控制用户通过外部渠道的传播；
- 用户对自己制作者/导入者/分享者的卡片内容、版权、隐私、合规负责；
- 内置卡由项目方负责内容审核；用户卡不代表项目方；
- 导入/导出/生成页面显示以上声明；
- 面向应用商店/特定地区发布时，用户生成内容可能触发额外合规要求；**上线前请进行法律/平台政策评估**；
- AI 生成内容按需标注；用户应遵守供应商条款与当地 AI 内容标识要求。

### 6.5 隐私

- 无账号、无遥测、无分析 SDK；
- 卡片、已看、收藏都在本地；
- 导出文件包含卡片 HTML 与作者/许可信息；可能包含用户个人信息（如果用户自己写了）；用户自行检查；
- AI 请求只发送用户当前提示/主题；若用户粘贴了敏感资料，会发往其选择的供应商；需警告；
- 不自动读取其他文件；导入只读用户选择的文件；
- 不记录按键、不采集设备信息。

## 7. 技术架构

### 7.1 技术选型

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 框架 | Next.js 16，`output: "export"` | 与 GitTok 一致；无 API 路由 |
| UI | React 19 + TypeScript | 外壳、卡库、sheet、feed |
| 卡片运行 | `<iframe sandbox="allow-scripts">` | 卡片自包含 HTML；宿主只做 shell/桥 |
| 卡片存储 | IndexedDB（Dexie） | 用户卡/导入卡/AI 卡；内置卡来自静态包 |
| 轻状态 | localStorage | seen/saved/settings；AI key 默认 session |
| 校验 | Zod | 卡片包/预测/导入 |
| 导出 | Blob + download / Web Share API | 单卡 `.simtok.json`；无服务器 |
| AI | fetch 直连 OpenAI-compatible | 可选；BYOK；无服务器 |
| PWA | 可选 service worker | 缓存 shell/内置卡；用户卡在 IndexedDB |
| Android | 可选 Capacitor | 静态页面；导入/导出/分享原生适配 |
| 测试 | Vitest + Playwright | 包/沙箱/导入导出/AI mock |

建议依赖：

```bash
# 核心
npm i next react react-dom dexie zod
# 可选：图标/样式自建，不引入大型 UI 库
# 测试
npm i -D typescript vitest @playwright/test
```

> 卡片舞台不再编译为 React 组件；app 只负责元数据、iframe、桥和卡库。这样可以导出/导入任意用户/AI 卡，无需构建。

### 7.2 目录结构（建议）

```text
simtok/
  app/
    layout.tsx
    page.tsx
    globals.css
  components/
    SimTokApp.tsx          # shell、tabs、feed、sheet 状态
    CardShell.tsx          # 元数据、预测、解释、来源
    StageFrame.tsx         # iframe sandbox / 加载 / 错误 / 停止
    StageBridge.ts         # postMessage 白名单
    LibrarySheet.tsx       # 全部/内置/我的/导入/AI
    CreatorSheet.tsx       # 手动制作 + 粘贴 HTML
    AiGenerateSheet.tsx    # 主题/生成/预览/保存
    ImportSheet.tsx        # 导入预览/信任
    ExportSheet.tsx        # 导出/分享文件
    SettingsSheet.tsx
    FeedTabs.tsx
    icons.tsx
  lib/
    types/card.ts
    validateCard.ts        # Zod + 限制
    csp.ts                 # 生成 stage CSP
    storage.ts             # Dexie/本地状态
    library.ts             # 内置 + 本地合并、provenance
    importExport.ts
    aiClient.ts
    aiPrompt.ts
    feed.ts
    seen.ts
  public/
    cards/
      manifest.json        # 内置卡列表
      *.simtok.json        # 内置卡
  tests/
  next.config.ts
```

### 7.3 本地数据

```ts
export interface LocalCardRecord {
  localId: string;          // 本地 uuid；用于 seen/saved/冲突
  packageId: string;        // CardPackage.id
  pkg: CardPackage;
  origin: "imported" | "created" | "ai";
  trusted: boolean;         // 用户卡首次运行前 false
  sourceName?: string;      // 导入文件名
  importedAt: number;
  updatedAt: number;
}
```

- Dexie 数据库 `simtok`：`cards`（LocalCardRecord）等；按 `origin`、`updatedAt` 索引。
- 内置卡不写入用户表：从 `public/cards/manifest.json` 加载；带 `origin: "builtin"`，`trusted: true`。
- `seen/saved/hidden` 用 localStorage 或 IndexedDB 小表；按卡片 key（`builtin:<id>`/`local:<localId>`）区分。
- AI key 不在 Dexie：`sessionStorage` 默认，可选 localStorage；不进入导出/卡包。
- 设置（provider baseUrl/model 等）本地保存；key 单独；清除 key 不影响卡片。
- 删除卡：删除 LocalCardRecord + seen/saved；内置卡不可删（可隐藏）。
- 本地卡更新：另存/编辑生成新记录或更新；保留 own identity；内置卡复制为我的卡时生成新 localId。

### 7.4 卡片加载与运行

- 内置卡：启动时读 manifest；按需取包；加载卡元数据；iframe 仅当前/相邻。
- 用户卡：按需从 IndexedDB 读包；**trusted=false 时不创建 iframe，只显示运行按钮**。
- 运行：
  1. 生成 CSP 包裹的 HTML（注入 meta/bridge；不改变卡片逻辑）；
  2. 创建 iframe（sandbox 等属性）；
  3. load 后发送 seed；监听 readout/ready/error；
  4. 卡片视口变化由 iframe 自己处理；宿主用 ResizeObserver 调整容器；
  5. 离屏/翻页/页面隐藏：暂停动画（发送 pause）并可卸载 iframe；回来重建（保持 seed？重置策略见下）；
  6. 重置：重建 iframe（保证初始状态）+ 发 seed；暂停/继续可选。
- 卡片读数的显示：宿主在 iframe 下方/底部显示 readout；无语义 HTML 注入；纯文本。
- 禁用/忽略卡片发来的未知消息；不显示任意 HTML 错误信息。
- 如果卡片 3 秒内未发送 ready，显示“加载较慢/可能出错”但可继续；用户可停止/重载。
- 监听 iframe 的 `load` 事件：首次加载后若发生非预期 `load`（可能是卡片自行导航），宿主移除并重载该 iframe，并提示“卡片试图离开”；这只是补强，不是安全边界。
- 内置卡必须支持 `ready/readout`、seed、暂停/重置；用户卡可选（宿主仍能重载）。

### 7.5 Feed 与来源

- `library.ts` 合并内置卡与本地卡；每项带 provenance。
- 分类 tabs：全部/概率统计/数学/编程/物理；“只看内置卡”开关；卡库可筛选来源。
- 排序：未看优先 + 本地随机 + 已看排后；不联网、不个性化推荐。
- Feed 不展示“别人上传的卡”；只展示本机内置/本地卡。
- 用户卡未 trusted 时显示运行遮罩；点击后 trusted 持久化。
- 选中导入卡/官方卡可能 ID 相同；用 `builtin:<id>` / `local:<localId>` 作为 seen/saved key。
- `share` 只触发文件下载/系统分享，不生成服务器链接。

### 7.6 AI 客户端

- OpenAI-compatible `POST {baseUrl}/chat/completions`；请求体包含 model/messages/temperature/max_tokens/response_format（可选）；
- JSON 解析：去围栏/取第一个对象；Zod 校验；
- 浏览器直连需要供应商允许 CORS；支持本地 Ollama（需 `OLLAMA_ORIGINS`）；
- 超时 60–120s；Abort；401/429/余额/CORS/超时错误可读；
- key 默认 sessionStorage；记住在本机可选；不写 DB/导出/日志；
- 生成后**不自动运行**，先给用户预览（运行预览按钮）；沙箱；
- 不自动重试；用户可重试/改 prompt；
- 只发送当前生成 prompt，不发送卡库/已看/设备信息；
- 用户卡 `meta.ai.generated = true`，origin `ai`；
- 用户不能把 AI 生成内容当成内置卡；内置卡审核单独管理。

### 7.7 导出/导入实现

- 导出：`JSON.stringify(pkg)` → Blob → download；或 Web Share API 分享文件；无服务器；
- 导入：`FileReader`/`file.text()` → JSON.parse → Zod → 预览 → IndexedDB 事务写入；
- 校验包大小、HTML 大小、必需字段、runtime 版本、预测答案索引、步骤/来源长度；
- 计算内容哈希（如 SHA-256）用于查重/冲突提示；不要只依赖 id；
- 冲突策略：替换/另存（新 localId）由用户选择；
- 导入失败不写入；
- 导出不带本地状态；不导出 AI key；
- `meta.exportable=false` 时禁用导出；
- 批量导出/导入（M1）可另做。

### 7.8 性能与资源

- 每张卡一个 iframe；当前/相邻最多 1–2 个；离屏卸载；
- 内置卡 HTML 可以按需加载；用户卡按需读 IndexedDB；
- iframe 内容背景透明/深色，尺寸随容器；无外部资源；
- 在 iframe 内避免持续高负载：粒子/物理循环有上限；卡片应使用 `requestAnimationFrame`；
- 宿主监听 `visibilitychange` 暂停；页面隐藏时释放；
- 卡片“停止/重载”可回收卡死 iframe（如果主线程仍响应）；
- 大 HTML（接近 512 KB）加载可能慢；显示加载态；限制数量；
- 不预加载全部卡；不把所有 iframe 挂载；避免 100 张卡同屏。

### 7.9 可达性

- 外壳：键盘可选卡、打开解释、收藏；焦点管理；sheet 可 Esc 关闭；
- 卡片：内置卡必须支持键盘、文本读数、减少动效；用户卡无法强制，但 UI 标明“未审核”；
- 解释/来源文本可读屏；AI/用户标签可读屏；
- 不只用颜色区分来源/分类；
- 触摸目标 ≥ 44px；
- 提供“只看内置卡”模式，给需要更可控内容的用户；
- 用户卡 iframe 可能无 a11y；导入警告中说明。

### 7.10 部署与离线

- `next.config.ts`：`output: "export"`、`trailingSlash`、`basePath`、`images.unoptimized`；
- 静态部署 GitHub Pages / Cloudflare Pages；无 API 路由；无环境变量中的 key；
- 可选 PWA：缓存 shell/内置卡；用户卡在 IndexedDB；离线可玩本地卡；
- AI 需要网络；离线时生成按钮禁用/隐藏；
- Android（可选）：Capacitor；文件导入/导出、系统分享；不使用 token 插件；
- 不接任何第三方 CDN/字体/统计。

### 7.11 GitTok 复用

- 复用 `app/globals.css` 的 stage/phone/tabs/feed/sheets；移除 GitHub 样式；
- 复用 `GitTokApp.tsx` 的 stage/tab/sheet 状态管理；
- `useStoredState` 可用于 seen/saved/settings（GitTok 已有一个实现）；
- `next.config.ts`、CI 脚本、部署方式复用；
- 不复用 GitHub client/readme/translate/comments/secure-token；不复用 RepoCard/LoginSheet 业务；
- `icons.tsx` 可复用，新增卡片/导入/导出/AI/运行等图标。

## 8. 无服务器与成本

**成立的部分：**

- 无自建服务器；无 API 路由；无数据库服务器；无账号；
- 卡片只在本地；传播靠用户文件；
- 无公共卡片库、无上传、无推荐、无审核后台；
- 无遥测；无用户数据采集；
- 内置卡是静态文件；用户卡/AI 卡不经过项目方服务器；
- AI 为可选 BYOK，项目方不承担 token 费；不启用 AI 时零网络。

**限制/代价：**

- 没有公共发现、跨设备同步、好友列表、评论、热度、审核、举报入口；
- 没有云端备份；用户卡要自己导出/保存文件；
- 用户卡/用户间传播的责任由用户承担；
- 无服务器意味着不能“一键分享链接”；只能发文件；
- 无 analytics，无法知道卡片打开率/留存；只能靠访谈；
- 无集中内容更新；内置卡更新需发版/静态资源更新；
- AI 功能仍会联网到用户选择的供应商；与“完全离线”冲突，默认关闭；
- iframe 沙箱不能保证完全安全；需要用户谨慎导入/运行；
- 应用商店/法律对 UGC 的要求可能要求额外审核/举报机制；上线前要评估（可能需要在未来引入最小后端或审核机制）；
- AI 内容标识/版权/许可需要用户与供应商/作者自行处理。

**成本：**

- 静态托管 0 元；无数据库、无对象存储、无 CDN 费用（内置卡很小）；
- 无内容分发带宽成本（用户自己传文件）；
- AI 费用：用户自付；
- 主要成本：开发时间 + 内置卡制作/审核；
- 不需要视频/图片/音频素材采购。

## 9. 非功能需求

- **移动优先**：100dvh、safe-area、触控 ≥ 44px；iframe 不溢出；预测/解释 sheet 不遮挡关键交互。
- **性能**：首屏只加载当前卡；最多 1–2 个 iframe；离屏卸载；暂停；内置包懒加载；卡片 HTML ≤ 512KB。
- **可达性**：外壳键盘可操作；内置卡可键盘；文本读数；不只看颜色；减少动效；导入卡标明未审核、a11y 不保证。
- **隐私**：无账号/遥测；本地存储；AI 仅用户触发；key 不落盘默认；不读取其他文件。
- **安全**：iframe sandbox/CSP；尽量禁网络/资源；不授予同源、顶层跳转、表单/弹窗；监控并重载异常导航；消息白名单；导入确认；用户信任。
- **离线**：内置卡+已导入卡可离线；AI 不可用；无网络也可导入本地文件。
- **可维护性**：schema/runtime 版本化；包 validation；内置卡审核记录；迁移策略。
- **健壮性**：损坏包/iframe 错误/卡死不影响壳；导入事务；不部分成功；可重载/删除。
- **可扩展**：runtime v2 可增加桥/能力；新包格式版本；不破坏旧卡（或明确不兼容提示）。

## 10. 开发计划与验收

### 10.1 阶段（1 人 + AI 辅助粗估）

| 阶段 | 内容 | 估时 |
| --- | --- | --- |
| P0 | 包 schema/校验；CSP + iframe 沙箱；内置卡加载；feed shell；2 张内置卡 | 2–3 天 |
| P1 | 导入/导出；本地卡库；来源标签；trust 流程；手动创建（元数据 + HTML/模板）；预览 | 2–4 天 |
| P2 | AI 设置/BYOK；AI 生成；解析/校验/预览/标签；错误处理与测试 | 2–4 天 |
| P3 | 其余内置卡（目标 8）；PWA；性能/可达性；部署 | 2–4 天 |

> 内置卡的数学/物理/CS 内容审核与制作另计。MVP 可以先用 2 张内置卡 + 用户卡/AI 卡跑通；内容随后补到 8 张。

### 10.2 MVP 完成定义

- 能加载/播放内置卡；
- 能导入一张 `.simtok.json`，预览、信任、加入本地库；
- 能把自己/AI 的卡导出为 `.simtok.json`；对方导入后可玩；
- 能手动创建一张卡（元数据 + 粘贴 HTML 或使用模板），能预览/保存/导出；
- 能配置 AI provider，生成一张卡并保存（无 key 时禁用）；
- 所有用户卡/AI 卡都在 sandbox iframe 中运行；未信任卡不自动运行；
- 不提供任何上传/公共分享/服务器；
- 无网络时（AI 关闭）仍可玩内置/本地卡；
- 来源标签明确；导出导入不带 key；
- 安全/导入/责任声明显示。

### 10.3 验收清单

- [ ] 卡片包 JSON 校验通过/失败有明确提示；`stage.runtime` 版本检查。
- [ ] 导入预览、确认、加入本地库；导入卡默认未信任；点击运行后生效。
- [ ] 导出的文件不含 key、seen/saved/trusted；再导入可玩。
- [ ] 用户卡在 iframe 中无法访问父页面/存储；`fetch`/XHR/外部资源被阻止；无顶层跳转/弹窗/表单；异常自导航可被宿主发现并重载。
- [ ] 卡片 `postMessage` 读数被白名单校验；恶意/超长消息被拒绝。
- [ ] 内置卡标记正确；导入卡不能冒充内置卡；`reviewedBy` 不产生“已审核”徽章。
- [ ] 手动创建卡：元数据表单 + HTML/模板；预览；保存；导出。
- [ ] AI 设置、生成、错误、取消、预览、保存、AI 标签；无 key 时禁用。
- [ ] 卡片流/分类/已看/收藏/隐藏；卸载离屏 iframe；不卡顿。
- [ ] 内置卡至少 2 张（目标 8）；来源/许可/审核正确。
- [ ] 无公共目录/上传/API；除用户主动 AI 请求外不主动发起网络；卡片网络/自导航按 §6 限制。
- [ ] 移动端/键盘/减少动效/读屏基础检查。
- [ ] 安全测试（恶意卡片 fixture）与 E2E 通过。
- [ ] 静态构建可部署到 GitHub Pages 子路径 / Cloudflare Pages。

## 11. 测试计划

### 11.1 单元测试（Vitest）

- 包校验：必填字段、大小、schemaVersion、runtime、预测索引、来源长度、AI 标签；
- HTML/CSP：CSP 生成；拒绝不合规的包；`stage.html` 大小；外部引用检测/提示；
- 库：内置 + 本地合并、provenance、ID 冲突、内容哈希、删除、trusted；
- 导出/导入：序列化不包含 key/本地状态；round-trip；损坏文件；schema 不支持；
- AI：mock 响应解析；Zod 校验；失败/重试/取消；key 不出现在导出/日志；
- feed：分类/已看/随机/隐藏；
- 如果实现引擎/模板，模型测试；用户 HTML 的测试只能靠预览/沙箱。

### 11.2 E2E（Playwright）

- 首屏内置卡；运行；读数；解释；下一张；分类；卡库。
- 导入 fixture：预览 → 确认 → 本地卡出现 → 点击运行 → 交互；来源标签正确。
- 导出：下载文件；文件内容不含 key/seen；重新导入可玩。
- 手动创建：填表/粘贴 HTML → 预览 → 保存 → 导出。
- AI mock：配置 provider；生成；预览；保存；AI 标签；无 key 时禁用；错误展示。
- 卡片切换：离屏 iframe 卸载；安全区滑页；舞台内拖动不翻页。
- 恶意 fixture：尝试 fetch/parent localStorage/window.open，确认被阻止（无请求/无访问）。
- 移动视口；键盘；减少动效；断网（AI 关闭）可玩；无外部请求断言。

### 11.3 安全与内容

- 沙箱 fixture：网络请求、父页面访问、顶层跳转、iframe 自导航、弹窗、表单、下载、eval、Storage 访问；
- 消息：超长读数、错误类型、未知 source、HTML 注入；
- 导入：畸形 JSON、超大 HTML、静默失败、id 冲突、重复 id；
- 内容：内置卡来源/审核；AI 卡/AI 标签；用户卡不冒充官方；
- 手工：5 个用户测试“能用自己的话解释吗”；
- 性能/电量：iframe 数量、离屏暂停、粒子上限；
- 可达性：内置卡键盘/读屏/减少动效；用户卡提示未审核；
- 无服务器：没有上传/公共列表/AI key 外泄。

## 12. 风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 用户卡是任意 HTML | XSS/数据泄露/弹窗/跳转 | iframe `sandbox` 无 same-origin、无表单/弹窗/顶层导航；CSP 尽量禁资源/网络；监控 iframe 自导航；导入确认；只渲染读数字符串；残余风险告知 |
| 用户卡卡死/耗电 | 页面无响应 | 运行/停止/重载；离屏卸载；限制大小；提示不要运行不可信卡；失败时刷新 |
| 用户卡/AI 卡内容不可靠 | 学错/被误导 | 来源标签“未审核”；AI 标签；用户预览/自查；内置卡审核；不把用户卡当官方 |
| 用户卡不能中央审核 | 违规内容传播 | App 不托管/不索引/不推荐；传播由用户文件；用户负责；上线前做平台/法律评估；可加举报/黑名单但需服务器，暂不做 |
| 项目方“不负责传播”与平台义务 | 应用商店合规 | 明确产品边界；导入/导出为本地工具；如需上架，提前做 UGC 政策评估；可能未来加最小审核/举报 |
| AI 生成不准确/不安全 | 卡片错误/恶意 HTML | 输出 Zod 校验；预览；沙箱；AI 标签；用户重试/删除；不自动运行 |
| AI Provider CORS/费用/key | 功能不可用/费用 | BYOK；明确费用提示；支持 Ollama；错误提示；不默认启用；key 不导出 |
| 无服务器无公共发现 | 分发/增长受限 | 接受；用户自传播；内置卡作为起点；不承诺社区 |
| 无 analytics | 无法量化留存 | 用户访谈；本地 seen（不上传）；不要伪造数据 |
| 包格式升级 | 旧卡不兼容 | schemaVersion/runtime 版本；兼容或明确提示；迁移工具 |
| iframe 性能 | 低端机卡顿 | 只保留当前/相邻 1–2 个；懒加载；离屏卸载；限制资源 |
| 用户卡版权/隐私 | 侵权/泄露 | 用户责任；导入/导出提示；不托管；AI 不自动抄内容；可加版权字段 |
| 名称/上架重名 | 发布 | 暂定名；查重 |

## 13. 待确认

1. 你真的接受“用户卡 = 自包含 HTML，在 sandbox iframe 里运行”吗？这是 AI 自由生成/用户自制的前提；若不接受，需要退回固定安全引擎（能力受限）。
2. 内置卡是否允许导出？默认允许（`exportable` 可关）；你希望官方卡可被用户导出传播吗？
3. 用户卡/AI 卡是否首次必须点击“运行/信任”？建议必须；是否允许用户全局关闭这个门槛？
4. AI 供应商优先哪家/哪些？是否支持本地 Ollama？key 默认 session 还是记住在本机？
5. 手动制作需要到什么程度：元数据 + 粘贴 HTML 就够，还是需要所见即所得/代码编辑器？
6. 卡片包是单 JSON（当前设计）还是 ZIP（为将来多文件/大资源留空间）？
7. 内置卡数量：先 2 张跑通再补到 8 张，还是一次做 8 张？
8. 是否需要“批量导出/导入我的卡”？
9. 是否需要“只看内置卡”作为一个明显模式？
10. 应用商店/地区合规：UGC + AI 生成 + 用户分享，是否已有法务评估？可能需要内容举报/年龄限制等机制。
11. 名字 SimTok 是否定？上线前查重。
12. 是否需要 Android/Capacitor（文件分享/导入导出）；还是先 Web PWA？

## 附录 A：Card Package 示例

```json
{
  "schema": "simtok.card",
  "schemaVersion": 1,
  "id": "simtok.bayes",
  "version": 1,
  "title": "阳性，就一定是患病吗？",
  "subtitle": "调一调基础率，看看检测结果到底意味着什么",
  "category": "probability",
  "tags": ["bayes", "base-rate"],
  "difficulty": 2,
  "estimatedMinutes": 2,
  "prompt": "拖动基础率/灵敏度/假阳性，看看后验概率",
  "prediction": {
    "question": "患病率 1%、灵敏度 90%、假阳性 5% 时，阳性者真正患病的比例最接近？",
    "options": ["90%", "50%", "15%", "2%"],
    "answerIndex": 2
  },
  "explanation": {
    "headline": "检测再准，也要先看基础率。",
    "body": "把 1000 个人想成 1000 个点：真实患病的人少，健康人里也会有假阳性。\n\n灵敏度决定真病人里检出多少，假阳性率决定健康人里误报多少。",
    "takeaway": "P(患病 | 阳性) 不等于灵敏度；它是基础率、灵敏度和假阳性的共同结果。",
    "tryThis": "把基础率调到 10%，再观察后验概率如何变化。",
    "sources": [{ "title": "贝叶斯定理与条件概率（教材条目）" }]
  },
  "stage": {
    "runtime": "html-v1",
    "html": "<!doctype html><html><head><meta charset=\"utf-8\"><style>html,body{margin:0;height:100%;background:#05060a;color:#f6f7fb;font-family:system-ui}</style></head><body><canvas id=\"c\" style=\"width:100%;height:100%\"></canvas><script>/* 自包含模拟 + readout（略） */</script></body></html>"
  },
  "meta": {
    "author": { "name": "SimTok" },
    "license": "CC BY 4.0",
    "ai": { "generated": false },
    "reviewedBy": "待填写",
    "reviewedAt": "待填写",
    "createdAt": 0,
    "exportable": true
  }
}
```

> 示例中的 `stage.html` 是占位；实际必须是可运行的自包含页面。正式内置卡需要来源、审核、测试。

## 附录 B：Stage HTML 最小模板与消息桥

```html
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body { margin: 0; height: 100%; background: #05060a; color: #f6f7fb; }
    body { font-family: system-ui, sans-serif; overflow: hidden; }
    canvas { display: block; width: 100%; height: 100%; }
    .bar { position: fixed; left: 16px; right: 16px; bottom: 16px; display: flex; gap: 12px; }
  </style>
</head>
<body>
  <canvas id="stage"></canvas>
  <label class="bar">
    <span>参数</span>
    <input id="n" type="range" min="0" max="1" step="0.01" value="0.5" />
  </label>
  <script>
    const post = (type, payload = {}) =>
      parent.postMessage({ source: "simtok-card", type, ...payload }, "*");

    let seed = 1;
    const canvas = document.getElementById("stage");
    const ctx = canvas.getContext("2d");
    let paused = false;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }

    function draw() {
      // 在这里绘制模拟；根据控件和 seed 画
      // 关键数字同时 postMessage(readout)
      // post("readout", { items: [{ label: "读数", value: "0.5" }] });
    }

    document.getElementById("n").addEventListener("input", draw);

    window.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || data.source !== "simtok-host") return;
      if (data.type === "seed") { seed = Number(data.seed) || 1; draw(); }
      if (data.type === "pause") paused = data.paused; if (!paused) draw();
      if (data.type === "reset") { /* 重置状态 */ draw(); }
    });

    window.addEventListener("resize", resize);
    resize();
    post("ready");
  </script>
</body>
</html>
```

> 宿主还会注入 CSP，并在 iframe 上设置 `sandbox="allow-scripts"`；卡片不要依赖外部资源。

## 附录 C：AI 生成 Prompt（草案）

**System**

```text
你是 SimTok 的卡片作者。根据用户主题，生成一张 1–3 分钟可玩的中文概念卡。
只输出一个 JSON 对象，不要 Markdown 围栏，不要解释。结构：
{
  "schema": "simtok.card",
  "schemaVersion": 1,
  "id": "ai-generated",
  "version": 1,
  "title": "...",
  "subtitle": "...",
  "category": "probability|math|physics|cs",
  "tags": ["..."],
  "difficulty": 1|2|3,
  "estimatedMinutes": 1|2|3,
  "prompt": "...",
  "prediction": {"question":"...","options":["..."],"answerIndex":0},
  "explanation": {"headline":"...","body":"...","takeaway":"...","tryThis":"...","sources":[{"title":"..."}]},
  "stage": {"runtime":"html-v1","html":"<!doctype html>..."},
  "meta": {"author":{"name":"AI"},"license":"...","ai":{"generated":true}}
}

硬性要求：
1. 一张卡只讲一个概念；有 1–3 个可操作控件；用户能改变变量并看到结果。
2. stage.html 必须是完整、自包含的 HTML 文档：CSS/JS 内联，不引用任何外部 URL、字体、图片、脚本；不请求网络。
3. stage.html 不使用 fetch/XHR/WebSocket、window.open、top navigation、form 提交、下载、localStorage；不访问父页面 DOM。
4. 数值读数用 parent.postMessage({source:"simtok-card",type:"readout",items:[{label,value}]}, "*") 回报；最多 8 项。
5. 需要随机时从宿主 seed 派生；不使用 Math.random/Date 作为唯一随机源；提供重置。
6. 控件可用键盘操作；有文本读数；不只靠颜色；支持 prefers-reduced-motion。
7. 不要用 while(true)/忙等/超大粒子；动画用 requestAnimationFrame；离开页面时停止。
8. 不生成医疗、法律、投资等个体化建议；不抄受版权保护的材料；不生成真实患者/个人信息。
9. 解释中的结论必须与模拟一致；不要夸大；来源可以写“教材/课程/待填写”。
10. 如果主题不适合做成可互动卡，返回 {"error":"..."}，不要硬凑。
```

**User**

```text
主题：{userTopic}
分类：{category}
难度：{difficulty}
补充：{notes?}
```

> 模型输出后，App 必须做 schema/大小/安全校验，并在沙箱 preview；不能直接信任 AI 代码。

## 附录 D：导入/导出流程

```text
导出：
卡片 ⋯ → 导出 .simtok.json
  → 取 CardPackage（不含 seen/saved/trusted/key）
  → JSON.stringify
  → Blob 下载 / navigator.share({files})
  → 用户自行发送

导入：
选择 .simtok.json
  → 大小限制
  → JSON.parse → Zod → stage.runtime 检查 → 长度限制
  → 显示标题/作者/许可/AI 标签/审核声明
  → 运行预览（sandbox iframe，用户点击）
  → 确认导入
  → 计算内容哈希，处理 id 冲突
  → 写入 IndexedDB（origin=imported, trusted=false）
  → 显示“用户卡·未审核”
  → 用户在 feed/卡库点击运行后才 trusted=true
```

## 附录 E：GitTok 复用对照表

| GitTok 资产 | SimTok 用法 |
| --- | --- |
| `app/globals.css` 的 `--bg/--ink/--coral/--amber`、`.stage`、`.phone-shell`、`.app-topbar`、`.feed-tabs`、`.feed-area`、`.feed-scroll`、`.sheet` | 复用视觉/布局；新增 iframe 舞台、分类色、来源标签 |
| `components/GitTokApp.tsx` | 参考 stage/tab/sheet 状态；数据源改为内置+本地卡库 |
| `components/LibrarySheet.tsx` | 改造成卡库（内置/我的/导入/AI） |
| `components/LoginSheet.tsx` | 改成设置/关于；无登录 |
| `lib/useStoredState.ts` | 复用于 seen/saved/settings |
| `lib/backup.ts` | 不需要；SimTok 用卡片包导出/导入 |
| `next.config.ts` | 静态导出、basePath、trailingSlash、images.unoptimized |
| `.github/workflows/ci.yml` | 复用 CI 结构（typecheck/test/build/E2E） |
| `lib/github-client.ts`、`readme.ts`、`translate.ts`、`comments.ts`、`secure-token.ts` | **不用于 SimTok** |
| `components/RepoCard.tsx`、`CommentSheet.tsx`、`SearchSheet.tsx` | **不用于 SimTok** |

## 附录 F：内置卡候选（8 张）

| # | 卡片 | 分类 | 用户会做什么 | takeaway |
| --- | --- | --- | --- | --- |
| 1 | 贝叶斯诊断 | 概率统计 | 拖基础率/灵敏度/假阳性；看 1000 点阵与后验 | 阳性不等于患病 |
| 2 | 蒙提霍尔 | 概率统计 | 选门/换门；跑 10/100/1000 次 | 换门胜率 2/3 |
| 3 | 辛普森悖论 | 概率统计 | 拖组样本量；看组内/合并趋势反向 | 分组与合并可相反 |
| 4 | 中心极限定理 | 概率统计 | 选分布/n；抽多次看样本均值分布 | 样本均值趋正态 |
| 5 | 线性变换 | 数学 | 拖 2×2 矩阵；看网格、行列式 | 行列式=面积缩放 |
| 6 | 排序算法 | 编程 | 选算法；步进/播放；看比较/交换 | 同样结果，代价不同 |
| 7 | 梯度下降 | 编程 | 拖学习率；看收敛/震荡/发散 | 学习率很关键 |
| 8 | 波的干涉 | 物理 | 拖频率/相位/间距；看条纹 | 同相增强、反相抵消 |

> 内置卡同样是 CardPackage；实现后可以导出。用户/AI 卡可以无限扩展，不需要等待内置卡更新。
