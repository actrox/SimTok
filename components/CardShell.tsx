"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { cardBadges } from "@/lib/library";
import type { StageReadoutItem } from "@/lib/messages";
import { categoryMeta, type CardEntry } from "@/lib/types/card";
import { StageFrame, type StageState } from "./StageFrame";
import {
  IconMore,
  IconPause,
  IconPlay,
  IconReset,
  IconStar,
  IconStop,
} from "./icons";

export interface CardShellProps {
  entry: CardEntry;
  active: boolean;
  seen: boolean;
  saved: boolean;
  answer?: number;
  onToggleSaved: () => void;
  onOpenPrediction: () => void;
  onOpenExplanation: () => void;
  onNext: () => void;
  onMenu: () => void;
  onTrust: () => void;
}

export function CardShell({
  entry,
  active,
  seen,
  saved,
  answer,
  onToggleSaved,
  onOpenPrediction,
  onOpenExplanation,
  onNext,
  onMenu,
  onTrust,
}: CardShellProps) {
  const [paused, setPaused] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [stopToken, setStopToken] = useState(0);
  const [readout, setReadout] = useState<StageReadoutItem[]>([]);
  const [stageState, setStageState] = useState<StageState>("gate");
  const { pkg } = entry;
  const cat = categoryMeta(pkg.category);
  const badges = useMemo(() => cardBadges(entry), [entry]);

  const handleReset = () => {
    setReadout([]);
    setPaused(false);
    setResetToken((value) => value + 1);
  };

  const handleStop = () => {
    setReadout([]);
    setPaused(false);
    setStopToken((value) => value + 1);
  };

  const stageLocked = stageState === "gate";
  const style = {
    "--accent": cat.accent,
    "--accent-2": cat.accent2,
  } as CSSProperties;

  return (
    <article
      className={"card-slide" + (active ? " is-active" : "")}
      style={style}
      data-testid="card-shell"
      data-card-key={entry.key}
      data-origin={entry.origin}
      data-seen={seen ? "true" : "false"}
      aria-label={pkg.title}
    >
      <div className="card-top">
        <div className="card-meta-row">
          <span className="category-pill">
            <i aria-hidden="true" />
            {cat.label}
          </span>
          <span className="card-duration">{pkg.estimatedMinutes} 分钟</span>
          {seen && <span className="card-seen-flag">已看</span>}
        </div>
        <h2 className="card-title">{pkg.title}</h2>
        <p className="card-subtitle">{pkg.subtitle}</p>
        {pkg.prompt && <p className="card-prompt">{pkg.prompt}</p>}
        <div className="card-badges" aria-label="卡片来源">
          {badges.map((badge) => (
            <span
              key={badge.kind + badge.text}
              className={"source-badge source-" + badge.kind}
              data-testid={"provenance-" + badge.kind}
            >
              {badge.text}
            </span>
          ))}
          <span className="card-version">v{pkg.version}</span>
        </div>
      </div>

      <div className="stage-wrap">
        <StageFrame
          pkg={pkg}
          mode="feed"
          active={active}
          trusted={entry.trusted || entry.origin === "builtin"}
          onTrust={onTrust}
          paused={paused}
          resetToken={resetToken}
          stopToken={stopToken}
          onReadout={setReadout}
          onStateChange={setStageState}
        />
      </div>

      <div className="stage-foot">
        <div className="readout-list" aria-live="polite" data-testid="readout">
          {readout.length > 0 ? (
            readout.map((item, index) => (
              <span className="readout-item" key={item.label + index}>
                <span className="readout-label">{item.label}</span>
                <b className="readout-value">{item.value}</b>
              </span>
            ))
          ) : (
            <span className="readout-empty">拖动控件，读数会出现在这里</span>
          )}
        </div>
        <div className="stage-controls">
          <button
            type="button"
            className="stage-control"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? "继续动画" : "暂停动画"}
            title={paused ? "继续" : "暂停"}
            disabled={stageLocked}
            data-testid="stage-pause"
          >
            {paused ? <IconPlay size={14} /> : <IconPause size={14} />}
          </button>
          <button
            type="button"
            className="stage-control"
            onClick={handleReset}
            aria-label="重置舞台"
            title="重置舞台"
            disabled={stageLocked}
            data-testid="stage-reset"
          >
            <IconReset size={14} />
          </button>
          <button
            type="button"
            className="stage-control"
            onClick={handleStop}
            aria-label="停止舞台"
            title="停止舞台并卸载 iframe"
            disabled={stageLocked}
            data-testid="stage-stop"
          >
            <IconStop size={13} />
          </button>
        </div>
      </div>

      <div className="card-actions">
        {pkg.prediction && (
          <button
            type="button"
            className="btn-pill btn-predict"
            onClick={onOpenPrediction}
            data-testid="predict-button"
          >
            {answer === undefined ? "先猜一下" : "已猜 · 再看"}
          </button>
        )}
        <button
          type="button"
          className="btn-pill btn-explain"
          onClick={onOpenExplanation}
          data-testid="explain-button"
        >
          看解释
        </button>
        <button
          type="button"
          className="btn-pill btn-next"
          onClick={onNext}
          data-testid="next-card"
        >
          下一张
        </button>
        <button
          type="button"
          className={"action-icon" + (saved ? " is-saved" : "")}
          onClick={onToggleSaved}
          aria-label={saved ? "取消收藏" : "收藏"}
          aria-pressed={saved}
          title={saved ? "取消收藏" : "收藏"}
          data-testid="save-card"
        >
          <IconStar size={18} filled={saved} />
        </button>
        <button
          type="button"
          className="action-icon"
          onClick={onMenu}
          aria-label="更多操作"
          title="更多操作"
          data-testid="card-menu"
        >
          <IconMore size={19} />
        </button>
      </div>
    </article>
  );
}
