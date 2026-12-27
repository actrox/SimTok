"use client";

import type { CardEntry } from "@/lib/types/card";
import { Sheet } from "./Sheet";

export interface PredictionSheetProps {
  entry: CardEntry;
  selected?: number;
  onSelect: (index: number) => void;
  onOpenExplanation: () => void;
  onClose: () => void;
}

export function PredictionSheet({
  entry,
  selected,
  onSelect,
  onOpenExplanation,
  onClose,
}: PredictionSheetProps) {
  const prediction = entry.pkg.prediction;
  if (!prediction) return null;

  return (
    <Sheet
      title="先猜一下"
      eyebrow="PREDICT"
      onClose={onClose}
      testId="prediction-sheet"
      footer={
        <div className="sheet-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onOpenExplanation}
            data-testid="prediction-skip"
          >
            直接看解释
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onOpenExplanation}
            data-testid="prediction-continue"
          >
            看解释
          </button>
        </div>
      }
    >
      <div className="prediction-sheet-body">
        <span className="prediction-kicker">{entry.pkg.title}</span>
        <h3 className="prediction-question">{prediction.question}</h3>
        <div className="prediction-options" role="radiogroup" aria-label="预测题选项">
          {prediction.options.map((option, index) => (
            <button
              key={option + index}
              type="button"
              role="radio"
              aria-checked={selected === index}
              className={"prediction-option" + (selected === index ? " is-selected" : "")}
              onClick={() => onSelect(index)}
              data-testid={"prediction-option-" + index}
            >
              <span className="prediction-index">{String.fromCharCode(65 + index)}</span>
              <span>{option}</span>
            </button>
          ))}
        </div>
        <p className="prediction-hint">
          {selected === undefined
            ? "选一个答案，再去解释里看看对不对。可以改选。"
            : "已记下你的选择。解释里会揭晓答案——也可以改选。"}
        </p>
      </div>
    </Sheet>
  );
}
