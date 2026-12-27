"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type SyntheticEvent,
} from "react";
import { auditStageHtml, buildStageDocument } from "@/lib/csp";
import { HOST_SOURCE, makeSeed, parseCardMessage, type StageReadoutItem } from "@/lib/messages";
import type { CardPackage } from "@/lib/types/card";
import { IconAlert, IconPlay, IconReset } from "./icons";

export type StageState = "gate" | "loading" | "ready" | "error";

export interface StageFrameProps {
  pkg: CardPackage;
  mode?: "feed" | "preview";
  /** Only the current/adjacent card should keep a live iframe. */
  active?: boolean;
  /** Meaningful only in feed mode. Builtin cards are always trusted. */
  trusted?: boolean;
  onTrust?: () => void;
  paused?: boolean;
  resetToken?: number;
  stopToken?: number;
  onReadout?: (items: StageReadoutItem[]) => void;
  onStateChange?: (state: StageState) => void;
  testId?: string;
}

export function StageFrame({
  pkg,
  mode = "feed",
  active = true,
  trusted = false,
  onTrust,
  paused = false,
  resetToken,
  stopToken,
  onReadout,
  onStateChange,
  testId = "stage-frame",
}: StageFrameProps) {
  const [runRequested, setRunRequested] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [navNotice, setNavNotice] = useState<string | null>(null);
  const [navBlocked, setNavBlocked] = useState(false);
  const [manualStopped, setManualStopped] = useState(false);
  const [loadKey, setLoadKey] = useState(0);
  const [stageState, setStageState] = useState<StageState>("gate");

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const loadCountRef = useRef(0);
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const stateRef = useRef<StageState>("gate");
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onReadoutRef = useRef(onReadout);
  onReadoutRef.current = onReadout;
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  const onTrustRef = useRef(onTrust);
  onTrustRef.current = onTrust;

  const seed = useMemo(() => makeSeed(pkg.id + ":" + pkg.version), [pkg.id, pkg.version]);
  const stageDoc = useMemo(() => buildStageDocument(pkg.stage.html), [pkg.stage.html]);
  const audit = useMemo(() => auditStageHtml(pkg.stage.html), [pkg.stage.html]);

  const autoRun = mode === "feed" && trusted;
  const showFrame = active && !manualStopped && (autoRun || runRequested);
  const preview = mode === "preview";

  const report = useCallback((next: StageState) => {
    stateRef.current = next;
    setStageState(next);
    onStateChangeRef.current?.(next);
  }, []);

  const postToFrame = useCallback((message: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(message, "*");
  }, []);

  const reloadStage = useCallback(() => {
    loadCountRef.current = 0;
    setLoadKey((value) => value + 1);
    setReady(false);
    setError(null);
    setSlow(false);
    setNavNotice(null);
    setNavBlocked(false);
    setManualStopped(false);
    report("loading");
  }, [report]);

  // When a user card is un-trusted, stop it and show the gate again.
  useEffect(() => {
    if (mode !== "feed" || trusted) return;
    setRunRequested(false);
    setReady(false);
    setError(null);
    setSlow(false);
    setNavNotice(null);
    setNavBlocked(false);
    setManualStopped(false);
    loadCountRef.current = 0;
  }, [mode, trusted]);

  // Off-screen cards drop their iframe and restart cleanly when they return.
  useEffect(() => {
    if (active) return;
    setReady(false);
    setError(null);
    setSlow(false);
    setNavNotice(null);
    loadCountRef.current = 0;
  }, [active]);

  useEffect(() => {
    if (!active) {
      report("gate");
      return;
    }
    if (!showFrame) {
      report("gate");
      return;
    }
    if (navBlocked) {
      report("error");
      return;
    }
    if (!ready && !error) report("loading");
  }, [active, showFrame, ready, error, navBlocked, report]);

  useEffect(() => {
    if (!showFrame || ready || error) return;
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, [showFrame, ready, error, loadKey]);

  // Document changes (preview form edits) reset the iframe bookkeeping.
  const docRef = useRef(stageDoc);
  useEffect(() => {
    if (docRef.current === stageDoc) return;
    docRef.current = stageDoc;
    loadCountRef.current = 0;
    setReady(false);
    setError(null);
    setSlow(false);
    setNavNotice(null);
    setNavBlocked(false);
    setManualStopped(false);
    report(showFrame ? "loading" : "gate");
  }, [stageDoc, showFrame, report]);

  // Parent-requested reset (rebuild iframe) — preserves the seed, as specified.
  const resetRef = useRef(resetToken);
  useEffect(() => {
    if (resetRef.current === resetToken) return;
    resetRef.current = resetToken;
    if (!showFrame) return;
    reloadStage();
  }, [resetToken, showFrame, reloadStage]);

  // Parent-requested stop: unmount the iframe and show the gate again.
  const stopRef = useRef(stopToken);
  useEffect(() => {
    if (stopRef.current === stopToken) return;
    stopRef.current = stopToken;
    if (!active) return;
    setManualStopped(true);
    setRunRequested(false);
    setReady(false);
    setError(null);
    setSlow(false);
    setNavNotice(null);
    setNavBlocked(false);
    loadCountRef.current = 0;
    report("gate");
  }, [stopToken, active, report]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = iframeRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const message = parseCardMessage(event.data);
      if (!message) return;
      if (message.type === "ready") {
        setNavNotice(null);
        setError(null);
        setSlow(false);
        setReady(true);
        report("ready");
        postToFrame({ source: HOST_SOURCE, type: "seed", seed });
        postToFrame({ source: HOST_SOURCE, type: "pause", paused: pausedRef.current });
        return;
      }
      if (message.type === "readout") {
        onReadoutRef.current?.(message.items);
        return;
      }
      setError(message.message || "卡片报告了一个错误。");
      report("error");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [seed, postToFrame, report]);

  useEffect(() => {
    if (!ready) return;
    postToFrame({ source: HOST_SOURCE, type: "pause", paused });
  }, [paused, ready, postToFrame]);

  // Host pauses the card while the page/app is hidden (best effort).
  useEffect(() => {
    const onVisibility = () => {
      if (!readyRef.current) return;
      postToFrame({
        source: HOST_SOURCE,
        type: "pause",
        paused: document.hidden || pausedRef.current,
      });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [postToFrame]);

  const handleRun = () => {
    setError(null);
    setSlow(false);
    setNavNotice(null);
    setNavBlocked(false);
    setManualStopped(false);
    loadCountRef.current = 0;
    setReady(false);
    setRunRequested(true);
    setLoadKey((value) => value + 1);
    report("loading");
    if (mode === "feed") onTrustRef.current?.();
  };

  const handleLoad = (event: SyntheticEvent<HTMLIFrameElement>) => {
    // Ignore stale load events from an iframe that was already unmounted/replaced.
    if (event.currentTarget !== iframeRef.current) return;
    loadCountRef.current += 1;
    if (loadCountRef.current <= 1) return;
    // A second document load means the card navigated itself. Stop it: an
    // automatic reload would let a hostile card loop indefinitely.
    setReady(false);
    setError(null);
    setSlow(false);
    setNavNotice("卡片试图离开当前页面，已停止运行。请确认来源后再手动重载。");
    setNavBlocked(true);
    loadCountRef.current = 0;
    report("error");
  };

  const style = {
    "--stage-accent": "#ffbf5b",
  } as CSSProperties;

  if (showFrame) {
    return (
      <div
        className="stage-frame is-live"
        data-testid={testId}
        data-stage-state={stageState}
        style={style}
      >
        {!navBlocked && (
          <iframe
            key={loadKey}
            ref={iframeRef}
            className="stage-iframe"
            title={"SimTok 卡片：" + pkg.title}
            srcDoc={stageDoc}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            onLoad={handleLoad}
          />
        )}
        {!navBlocked && !ready && !error && (
          <div className="stage-overlay stage-loading" role="status">
            <span className="spinner" aria-hidden="true" />
            <span>{slow ? "加载较慢，可能出错…" : "正在加载舞台…"}</span>
          </div>
        )}
        {!navBlocked && error && (
          <div className="stage-overlay stage-error" role="alert" data-testid="stage-error">
            <IconAlert size={20} />
            <strong>卡片出错</strong>
            <p>{error}</p>
            <button type="button" className="btn-secondary btn-small" onClick={reloadStage}>
              <IconReset size={14} />
              重载舞台
            </button>
          </div>
        )}
        {navBlocked && (
          <div className="stage-overlay stage-error" role="alert" data-testid="stage-nav-notice">
            <IconAlert size={20} />
            <strong>卡片试图离开当前页面</strong>
            <p>{navNotice}</p>
            <button type="button" className="btn-secondary btn-small" onClick={reloadStage}>
              <IconReset size={14} />
              重载舞台
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="stage-frame"
      data-testid={testId}
      data-stage-state={active ? "gate" : "standby"}
      style={style}
    >
      <div className="stage-gate" data-testid="stage-gate">
        <span className="stage-gate-icon" aria-hidden="true">
          <IconPlay size={20} />
        </span>
        <strong>
          {manualStopped
            ? "舞台已停止"
            : preview
              ? "预览舞台，点击运行"
              : "用户卡，点击运行"}
        </strong>
        <p>
          {manualStopped
            ? "已卸载 iframe。重新运行会在沙箱中重新加载这张卡。"
            : preview
              ? "预览在沙箱 iframe 中运行；不会保存或信任这张卡。"
              : "未审核的卡片不会自动运行。运行时已启用沙箱与 CSP。"}
        </p>
        {audit.warnings.length > 0 && (
          <p className="stage-gate-warning" data-testid="stage-audit-warning">
            {audit.warnings[0]}
          </p>
        )}
        <button
          type="button"
          className="btn-stage-run"
          onClick={handleRun}
          disabled={!active}
          data-testid="stage-run"
        >
          <IconPlay size={15} />
          {manualStopped ? "重新运行" : preview ? "运行预览" : "运行此卡"}
        </button>
        <span className="stage-gate-note">
          {preview
            ? "先预览，再决定是否保存。"
            : "运行后会记住信任；可到卡库撤销。"}
        </span>
      </div>
    </div>
  );
}
