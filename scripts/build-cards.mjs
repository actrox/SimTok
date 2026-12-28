// Build bundled SimTok Card Packages from the audited stage HTML files.
// Run with: npm run cards:build
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cardsDir = join(root, "scripts", "cards");
const outDir = join(root, "public", "cards");
const CREATED_AT = Date.UTC(2026, 11, 25, 0, 0, 0);
const REVIEWED_AT = "2026-12-25";

import { labs } from "./labs.mjs";
const cards = [
  {
    id: "simtok.bayes",
    file: "bayes.html",
    title: "阳性，就一定是患病吗？",
    subtitle: "调一调基础率、灵敏度和假阳性，看看检测结果到底意味着什么",
    category: "probability",
    tags: ["bayes", "base-rate", "conditional-probability"],
    difficulty: 2,
    estimatedMinutes: 2,
    prompt: "拖动患病率、灵敏度和假阳性，看看阳性者真正患病的比例",
    prediction: {
      question: "患病率 1%、灵敏度 90%、假阳性 5% 时，阳性者真正患病的比例最接近？",
      options: ["90%", "50%", "15%", "2%"],
      answerIndex: 2,
    },
    explanation: {
      headline: "检测再准，也要先看基础率。",
      body: "把 1000 个人想成 1000 个点。患病率 1% 时，真正患病的人只有约 10 个；但健康人里也有 5% 会假阳性，约 50 个。\n\n于是阳性者里，真阳性可能少于假阳性。灵敏度 P(阳性 | 患病) 决定真病人里检出多少；假阳性率 P(阳性 | 健康) 决定健康人里误报多少。\n\n后验 P(患病 | 阳性) = 基础率 × 灵敏度 ÷ (基础率 × 灵敏度 + (1 − 基础率) × 假阳性率)。基础率越低，假阳性越容易“淹没”真阳性。",
      takeaway: "P(患病 | 阳性) 不等于灵敏度；它是基础率、灵敏度和假阳性的共同结果。",
      tryThis: "把患病率调到 10%，再观察后验概率如何变化。",
      sources: [
        { title: "贝叶斯定理与条件概率（本科概率统计教材）" },
        { title: "SimTok 内置卡：1000 人点阵可视化" },
      ],
    },
  },
  {
    id: "simtok.monty-hall",
    file: "monty.html",
    title: "换门，还是坚持？",
    subtitle: "选一扇门、跑一百次，看看换门为什么赢面更大",
    category: "probability",
    tags: ["monty-hall", "probability", "intuition"],
    difficulty: 1,
    estimatedMinutes: 2,
    prompt: "先选一扇门，再决定坚持或换门；用批量模拟验证胜率",
    prediction: {
      question: "主持人总是打开一扇羊门后，换门策略的长期胜率最接近？",
      options: ["1/3", "1/2", "2/3", "1"],
      answerIndex: 2,
    },
    explanation: {
      headline: "换门赢的是“你第一次没选中”的概率。",
      body: "第一次选中车的概率是 1/3，没选中的概率是 2/3。主持人知道车在哪，他打开一扇羊门并不会重新分配你最初的选择，只是把“另两扇门”的信息集中到剩下那扇门上。\n\n所以坚持赢 1/3，换门赢 2/3。单次仍然可能输；批量模拟是在看长期频率。\n\n规则很重要：主持人必须总是打开羊门，而且不能打开你选的门。如果主持人有时随意开门，结论会改变。",
      takeaway: "换门不是玄学：它把首次没选中的 2/3 概率变成了你的胜率。",
      tryThis: "把批量策略切到“坚持”，跑 1000 次，再和“换门”比较。",
      sources: [
        { title: "蒙提霍尔问题（概率论入门教材）" },
        { title: "SimTok 内置卡：主持人与换门模拟" },
      ],
    },
  },
  {
    id: "simtok.simpson",
    file: "simpson.html",
    title: "每组都更好，合并却输了",
    subtitle: "拖动两组重症比例，看权重如何逆转合并趋势",
    category: "probability",
    tags: ["simpson-paradox", "aggregation", "statistics"],
    difficulty: 2,
    estimatedMinutes: 2,
    prompt: "拖动 A / B 的重症占比，观察组内成功率与合并成功率",
    prediction: {
      question: "A 在轻症和重症的成功率都高于 B；合并后 A 一定也更高吗？",
      options: ["一定", "不一定", "只有样本大时"],
      answerIndex: 1,
    },
    explanation: {
      headline: "分组结果和合并结果，可以指向相反方向。",
      body: "A 在轻症 90%、重症 60%，B 是 80% 和 40%——组内 A 都更好。但如果 A 的病人更多是重症，而重症本来就难治，A 的合并成功率会被拉低。\n\n合并成功率 =（轻症人数 × 轻症成功率 + 重症人数 × 重症成功率）÷ 总人数。不同组在两层中的权重不同，合并时就可能产生辛普森悖论。\n\n这不是数学诡计：任何时候把不同群体合并，都要检查权重是否可比。",
      takeaway: "比较分组结果时，先问“两组的病例构成一样吗？”",
      tryThis: "把 A 的重症占比调到 25%、B 调到 75%，看谁合并后更高。",
      sources: [
        { title: "辛普森悖论（统计学教材）" },
        { title: "SimTok 内置卡：两层权重与合并" },
      ],
    },
  },
  {
    id: "simtok.clt",
    file: "clt.html",
    title: "为什么均值越来越像钟形？",
    subtitle: "换分布、调 n、反复抽样，看样本均值的分布",
    category: "probability",
    tags: ["central-limit-theorem", "sampling", "distribution"],
    difficulty: 2,
    estimatedMinutes: 3,
    prompt: "选一个原始分布，调整每组 n，连续抽 200 组",
    prediction: {
      question: "其他条件不变，n 增大时，样本均值的分布会怎样？",
      options: ["越来越宽", "越来越窄，接近正态", "完全不变", "变成均匀分布"],
      answerIndex: 1,
    },
    explanation: {
      headline: "样本均值的分布会向正态集中，n 越大越窄。",
      body: "中心极限定理说的是“样本均值”的分布，而不是原始数据的分布。只要样本独立同分布、方差有限，n 增大时，均值分布会趋近正态，标准差约 σ/√n。\n\n点“再抽 200 组”会累积样本均值：柱状图是抽样结果，曲线是按原分布均值和方差画的理论正态近似。n=1 时它还不适用——那只是原始数据。\n\n原始分布越偏（如指数分布），需要更大的 n 才能看到漂亮的钟形。",
      takeaway: "均值更稳定：它的波动按 σ/√n 缩小，形状趋近正态。",
      tryThis: "先选指数分布、n=1 抽 200 组；再把 n 调到 30，清空重抽。",
      sources: [
        { title: "中心极限定理（概率论教材）" },
        { title: "SimTok 内置卡：直方图与理论正态曲线" },
      ],
    },
  },
  {
    id: "simtok.linear-transform",
    file: "linear.html",
    title: "矩阵把网格拉成了什么？",
    subtitle: "拖动 2×2 矩阵的四个数，看单位正方形和行列式",
    category: "math",
    tags: ["linear-algebra", "matrix", "determinant"],
    difficulty: 2,
    estimatedMinutes: 2,
    prompt: "拖动 a、b、c、d，观察单位正方形面积和网格形状",
    prediction: {
      question: "当行列式为 0 时，单位正方形的面积缩放是多少？",
      options: ["1", "0", "取决于矩阵", "无限大"],
      answerIndex: 1,
    },
    explanation: {
      headline: "行列式的绝对值，就是面积缩放倍数。",
      body: "2×2 矩阵把平面上的每个点 (x,y) 送到 (ax+by, cx+dy)。原来的单位正方形被送到一个平行四边形，行列式 ad−bc 的绝对值就是它的面积。\n\n行列式为 0 时，平面被压到一条线或一个点上，面积变成 0，矩阵不可逆。行列式为负时，方向会被翻转。\n\n列向量 (a,c) 和 (b,d) 是变换后的两个基向量；它们围成的平行四边形就是单位正方形的新样子。",
      takeaway: "det = 有向面积缩放；|det| = 面积，符号 = 是否翻转。",
      tryThis: "把矩阵设成剪切 [[1,1],[0,1]]，观察面积为什么不变。",
      sources: [
        { title: "线性代数：矩阵、行列式与线性变换" },
        { title: "SimTok 内置卡：网格与单位正方形" },
      ],
    },
  },
  {
    id: "simtok.sort",
    file: "sort.html",
    title: "同样排好序，代价为什么不同？",
    subtitle: "选算法、步进或播放，数一数比较和交换",
    category: "cs",
    tags: ["sorting", "algorithms", "complexity"],
    difficulty: 2,
    estimatedMinutes: 2,
    prompt: "选一个排序算法，步进或播放，观察比较/交换次数",
    prediction: {
      question: "平均情况下，下面哪种排序通常需要更多比较？",
      options: ["快速排序", "冒泡排序", "插入排序（已基本有序）", "归并排序"],
      answerIndex: 1,
    },
    explanation: {
      headline: "结果相同，过程和代价可以差很多。",
      body: "冒泡、插入、选择、快速排序都能把同一组数排好序，但它们做事的顺序不同。柱子的高亮表示当前比较或交换的位置；计数会随步骤增加。\n\n冒泡排序通过相邻交换把大数“冒”到右边，比较次数约为 n²/2。插入排序在数据接近有序时很快；选择排序比较次数固定但交换少；快速排序通常更快，但最坏仍可能退化。\n\n这里的小 n 只是为了看清每一步，不代表真实数据规模下的常数因子。",
      takeaway: "算法复杂度不是“能不能排好”，而是代价随 n 怎么增长。",
      tryThis: "保持数组不变，对比冒泡和选择的比较/交换次数。",
      sources: [
        { title: "算法导论：排序算法与复杂度" },
        { title: "SimTok 内置卡：排序步进可视化" },
      ],
    },
  },
  {
    id: "simtok.gradient",
    file: "gradient.html",
    title: "学习率，走得太快会怎样？",
    subtitle: "拖动学习率，看梯度下降收敛、震荡还是发散",
    category: "cs",
    tags: ["gradient-descent", "optimization", "learning-rate"],
    difficulty: 2,
    estimatedMinutes: 2,
    prompt: "拖动学习率 α，观察 f(x)=x²/2 上的下降轨迹",
    prediction: {
      question: "在 f(x)=x²/2 上，学习率 α 太大时，梯度下降通常会？",
      options: ["更快收敛", "震荡或发散", "停在原地", "变成牛顿法"],
      answerIndex: 1,
    },
    explanation: {
      headline: "学习率决定每一步的步长；太大就会越过谷底。",
      body: "对 f(x)=x²/2，梯度是 x，更新规则是 x←x−αx=(1−α)x。α<2 时最终收敛；α>2 时绝对值每一步都变大，最终发散；α=2 时在 ±x₀ 之间来回跳。\n\nα 接近 2 时会出现明显震荡；α 在 0 到 1 之间时单调收敛，但 α 太小会慢。这里没有噪声，也没有动量，看到的是最纯粹的“步长效应”。\n\n真实训练还会受局部极小、随机梯度、动量、自适应优化器影响，但学习率仍然是最关键的超参数之一。",
      takeaway: "没有万能的 α：太小走不快，太大会震荡甚至发散。",
      tryThis: "把 α 从 0.2 拉到 1.9，再拉到 2.2，比较三种状态。",
      sources: [
        { title: "凸优化与梯度下降（机器学习教材）" },
        { title: "SimTok 内置卡：一维二次函数的步长效应" },
      ],
    },
  },
  {
    id: "simtok.wave",
    file: "wave.html",
    title: "两列波相遇，哪里亮在哪里暗？",
    subtitle: "拖动频率、相位差和间距，看干涉条纹怎么移动",
    category: "physics",
    tags: ["interference", "waves", "physics"],
    difficulty: 2,
    estimatedMinutes: 2,
    prompt: "拖动频率、相位差和间距，观察干涉图样和中央明暗",
    prediction: {
      question: "两个同频波源在中央点的相位差为 π 时，中央会怎样？",
      options: ["加强", "相消", "频率翻倍", "没有变化"],
      answerIndex: 1,
    },
    explanation: {
      headline: "同相叠加会加强，反相叠加会抵消。",
      body: "两列同频率的波在空间某点相遇时，合成强度取决于它们的相位差。相位差接近 2π 的整数倍时加强，接近 π 的奇数倍时抵消。\n\n两个点波源到某点的路程差不同，所以不同位置的相位差不同，形成亮/暗相间的干涉条纹。频率变高（波长变短）时条纹更密；波源间距变大时条纹也会变化；整体相位差改变会让明暗位置平移。\n\n这是稳态的强度图样，不是把两列波简单“加起来取平均”。",
      takeaway: "相位差决定加强或抵消；路程差把相位差变成空间条纹。",
      tryThis: "把相位差从 0 拖到 π，观察中央从亮到暗。",
      sources: [
        { title: "波的干涉（普通物理教材）" },
        { title: "SimTok 内置卡：双点源强度图样" },
      ],
    },
  },
];

mkdirSync(outDir, { recursive: true });

const manifest = { schema: "simtok.manifest", version: 1, cards: [] };
const summary = [];
cards.push(...labs);
for (const card of cards) {
  const html = card.html ?? readFileSync(join(cardsDir, card.file), "utf8");
  if (!html.includes("simtok-card") || !html.includes("ready")) {
    throw new Error(card.file + " does not look like a SimTok stage (missing ready/readout bridge).");
  }
  if (Buffer.byteLength(html, "utf8") > 512 * 1024) {
    throw new Error(card.file + " exceeds the 512 KB stage limit.");
  }
  const pkg = {
    schema: "simtok.card",
    schemaVersion: 1,
    id: card.id,
    version: 1,
    title: card.title,
    subtitle: card.subtitle,
    category: card.category,
    tags: card.tags,
    difficulty: card.difficulty,
    estimatedMinutes: card.estimatedMinutes,
    prompt: card.prompt,
    prediction: card.prediction,
    explanation: card.explanation,
    stage: { runtime: "html-v1", html },
    meta: card.html ? {
      author: { name: "SimTok 精选实验" }, ai: { generated: true },
      createdAt: Date.UTC(2026, 11, 27), exportable: true,
    } : {
      author: { name: "SimTok 内置卡组" },
      license: "CC BY 4.0",
      ai: { generated: false },
      reviewedBy: "SimTok 内容组",
      reviewedAt: REVIEWED_AT,
      createdAt: CREATED_AT,
      exportable: true,
    },
  };
  const filename = card.id.replace(/^simtok\./, "") + ".simtok.json";
  const json = JSON.stringify(pkg, null, 2) + "\n";
  if (Buffer.byteLength(json, "utf8") > 1024 * 1024) {
    throw new Error(filename + " exceeds the 1 MB package limit.");
  }
  writeFileSync(join(outDir, filename), json);
  manifest.cards.push(filename);
  summary.push(`${filename} · ${Math.round(Buffer.byteLength(json, "utf8") / 102.4) / 10} KB`);
}

writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("Built " + cards.length + " builtin SimTok cards:");
console.log(summary.join("\n"));
