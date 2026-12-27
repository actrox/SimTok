"use client";

import { authorLine, cardBadges, cardProvenanceNote, licenseLine, reviewLine } from "@/lib/library";
import type { CardEntry } from "@/lib/types/card";
import { SafeMarkdown } from "./SafeMarkdown";
import { Sheet } from "./Sheet";
import { IconLink } from "./icons";

export interface ExplanationSheetProps {
  entry: CardEntry;
  selected?: number;
  onClose: () => void;
}

function safeHref(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

export function ExplanationSheet({ entry, selected, onClose }: ExplanationSheetProps) {
  const { pkg } = entry;
  const badges = cardBadges(entry);
  const prediction = pkg.prediction;
  const correctIndex = prediction?.answerIndex;
  const correct = prediction && selected !== undefined ? selected === correctIndex : null;
  const review = reviewLine(entry);

  return (
    <Sheet
      title="解释"
      eyebrow="AHA"
      onClose={onClose}
      testId="explanation-sheet"
      footer={
        <div className="sheet-actions">
          <button type="button" className="btn-primary" onClick={onClose} data-testid="explanation-close">
            继续刷
          </button>
        </div>
      }
    >
      <div className="explanation-body">
        <div className="card-badges">
          {badges.map((badge) => (
            <span
              key={badge.kind + badge.text}
              className={"source-badge source-" + badge.kind}
              data-testid={"explanation-provenance-" + badge.kind}
            >
              {badge.text}
            </span>
          ))}
          <span className="card-version">v{pkg.version}</span>
        </div>

        {prediction && (
          <section
            className={
              "prediction-result" +
              (correct === true ? " is-correct" : correct === false ? " is-wrong" : "")
            }
            aria-label="预测题结果"
            data-testid="prediction-result"
          >
            <span className="eyebrow">
              {selected === undefined ? "没有先猜" : correct ? "答对了" : "差一点"}
            </span>
            <p className="prediction-result-question">{prediction.question}</p>
            <div className="prediction-result-rows">
              <span>
                你的答案：
                <b>
                  {selected === undefined
                    ? "未选择"
                    : prediction.options[selected] ?? "—"}
                </b>
              </span>
              <span>
                正确答案：
                <b>{prediction.options[prediction.answerIndex] ?? "—"}</b>
              </span>
            </div>
          </section>
        )}

        <h3 className="explanation-headline" data-testid="explanation-headline">
          {pkg.explanation.headline}
        </h3>
        <SafeMarkdown className="explanation-text">{pkg.explanation.body}</SafeMarkdown>

        <blockquote className="explanation-takeaway" data-testid="explanation-takeaway">
          <span className="eyebrow">TAKEAWAY</span>
          <p>{pkg.explanation.takeaway}</p>
        </blockquote>

        {pkg.explanation.tryThis && (
          <div className="explanation-try">
            <span className="eyebrow">TRY THIS</span>
            <p>{pkg.explanation.tryThis}</p>
          </div>
        )}

        {pkg.explanation.sources.length > 0 && (
          <section className="explanation-sources" aria-label="来源">
            <span className="eyebrow">SOURCES</span>
            <ul>
              {pkg.explanation.sources.map((source, index) => {
                const href = safeHref(source.url);
                return (
                  <li key={source.title + index}>
                    {href ? (
                      <a href={href} target="_blank" rel="noreferrer noopener">
                        <IconLink size={13} />
                        {source.title}
                      </a>
                    ) : (
                      <span className="source-nonlink">
                        <IconLink size={13} />
                        {source.title}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="explanation-meta">
          <p>{authorLine(pkg)}</p>
          <p>{licenseLine(pkg)}</p>
          {review && <p>{review}</p>}
          <p>{cardProvenanceNote(entry)}</p>
          {entry.origin !== "builtin" && (
            <p className="explanation-warning">
              用户卡的解释文本未经项目方审核；应用只做了 Markdown 安全过滤。
            </p>
          )}
        </div>
      </div>
    </Sheet>
  );
}
