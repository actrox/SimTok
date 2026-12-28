import { z } from "zod";
import type { CardPackage, SimCategory } from "./types/card";

export const CARD_LIMITS = {
  packageBytes: 1024 * 1024,
  stageBytes: 512 * 1024,
  title: 120,
  subtitle: 300,
  id: 120,
  tag: 32,
  tags: 8,
  prompt: 1200,
  predictionQuestion: 400,
  predictionOption: 200,
  headline: 300,
  body: 12000,
  takeaway: 600,
  tryThis: 600,
  sourceTitle: 200,
  sourceUrl: 500,
  authorName: 100,
  authorContact: 200,
  license: 200,
  review: 160,
} as const;

const trimText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional();

const sourceSchema = z.object({
  title: trimText(CARD_LIMITS.sourceTitle),
  url: optionalText(CARD_LIMITS.sourceUrl),
});

const predictionSchema = z.object({
  question: trimText(CARD_LIMITS.predictionQuestion),
  options: z.array(trimText(CARD_LIMITS.predictionOption)).min(2).max(4),
  answerIndex: z.number().int().min(0).max(3),
});

const explanationSchema = z.object({
  headline: trimText(CARD_LIMITS.headline),
  body: trimText(CARD_LIMITS.body),
  takeaway: trimText(CARD_LIMITS.takeaway),
  tryThis: optionalText(CARD_LIMITS.tryThis),
  sources: z.array(sourceSchema).max(8).default([]),
});

const metaSchema = z.object({
  author: z
    .object({
      name: optionalText(CARD_LIMITS.authorName),
      contact: optionalText(CARD_LIMITS.authorContact),
    })
    .optional(),
  license: optionalText(CARD_LIMITS.license),
  ai: z
    .object({
      generated: z.boolean(),
      provider: optionalText(CARD_LIMITS.authorName),
      model: optionalText(CARD_LIMITS.authorContact),
    })
    .optional(),
  reviewedBy: optionalText(CARD_LIMITS.review),
  reviewedAt: optionalText(CARD_LIMITS.review),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative().optional(),
  exportable: z.boolean().optional(),
});

export const cardPackageSchema = z.object({
  schema: z.literal("simtok.card"),
  schemaVersion: z.literal(1),
  id: trimText(CARD_LIMITS.id),
  version: z.number().int().min(1).max(1_000_000),
  title: trimText(CARD_LIMITS.title),
  subtitle: trimText(CARD_LIMITS.subtitle),
  category: z.enum(["probability", "math", "cs", "physics"]),
  tags: z.array(trimText(CARD_LIMITS.tag)).max(CARD_LIMITS.tags).default([]),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  estimatedMinutes: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  prompt: optionalText(CARD_LIMITS.prompt),
  prediction: predictionSchema.optional(),
  explanation: explanationSchema,
  stage: z.object({
    runtime: z.literal("html-v1"),
    html: z.string().min(1),
  }),
  meta: metaSchema,
});

export class CardValidationError extends Error {
  readonly issues: string[];
  readonly step: string;

  constructor(message: string, issues: string[] = [], step = "卡片校验") {
    super(message);
    this.name = "CardValidationError";
    this.issues = issues;
    this.step = step;
  }
}

const FIELD_LABELS: Record<string, string> = {
  schema: "schema",
  schemaVersion: "schemaVersion",
  id: "id",
  version: "version",
  title: "标题",
  subtitle: "副标题",
  category: "分类",
  tags: "标签",
  difficulty: "难度",
  estimatedMinutes: "预计分钟",
  prompt: "问题",
  prediction: "预测题",
  "prediction.question": "预测题问题",
  "prediction.options": "预测题选项",
  "prediction.answerIndex": "预测题答案",
  explanation: "解释",
  "explanation.headline": "解释标题",
  "explanation.body": "解释正文",
  "explanation.takeaway": "takeaway",
  "explanation.tryThis": "tryThis",
  "explanation.sources": "来源",
  "stage.runtime": "舞台 runtime",
  "stage.html": "舞台 HTML",
  "meta.author": "作者",
  "meta.license": "许可",
  "meta.ai": "AI 标记",
  "meta.reviewedBy": "审核人",
  "meta.reviewedAt": "审核时间",
  "meta.createdAt": "创建时间",
  "meta.updatedAt": "更新时间",
  "meta.exportable": "可导出",
};

export function fieldLabel(path: PropertyKey[]): string {
  const key = path.map(String).join(".");
  return FIELD_LABELS[key] ?? key ?? "字段";
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function zodIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const field = fieldLabel(issue.path);
    return `${field}：${issue.message}`;
  });
}

/**
 * Validate an untrusted object. Never mutate input; unknown fields are stripped.
 * The returned value is a safe, normalized CardPackage.
 */
export function validateCardPackage(input: unknown): CardPackage {
  const parsed = cardPackageSchema.safeParse(input);
  if (!parsed.success) {
    throw new CardValidationError(
      "卡片字段不符合 SimTok Card Package 格式。",
      zodIssues(parsed.error),
    );
  }
  const pkg = parsed.data as CardPackage;

  if (pkg.schemaVersion !== 1) {
    throw new CardValidationError("不支持的 schemaVersion，仅支持 1。");
  }
  if (pkg.stage.runtime !== "html-v1") {
    throw new CardValidationError("不支持的 stage.runtime，仅支持 html-v1。");
  }
  if (pkg.prediction && pkg.prediction.answerIndex >= pkg.prediction.options.length) {
    throw new CardValidationError("预测题的 answerIndex 超出选项范围。", [
      `预测题答案 prediction.answerIndex：必须在 0–${pkg.prediction.options.length - 1} 之间`,
    ]);
  }

  const stageBytes = byteLength(pkg.stage.html);
  if (stageBytes > CARD_LIMITS.stageBytes) {
    throw new CardValidationError(
      `舞台 HTML 超过 ${Math.round(CARD_LIMITS.stageBytes / 1024)} KB 限制。`,
      [`stage.html：${stageBytes} 字节`],
    );
  }
  if (!/<html[\s>]/i.test(pkg.stage.html) || !/<\/html>/i.test(pkg.stage.html)) {
    throw new CardValidationError("舞台 HTML 必须是一份完整的 HTML 文档。", [
      "stage.html：缺少 <html> 或 </html>",
    ]);
  }

  const packageBytes = byteLength(JSON.stringify(pkg));
  if (packageBytes > CARD_LIMITS.packageBytes) {
    throw new CardValidationError(
      `卡片包超过 ${Math.round(CARD_LIMITS.packageBytes / 1024)} KB 限制。`,
      [`package：${packageBytes} 字节`],
    );
  }

  return pkg;
}

export function isSupportedRuntime(runtime: unknown): runtime is "html-v1" {
  return runtime === "html-v1";
}

export function isSimCategoryValue(value: unknown): value is SimCategory {
  return value === "probability" || value === "math" || value === "cs" || value === "physics";
}
