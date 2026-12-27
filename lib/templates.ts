/** A tiny, accessible starting point for people who don't want to write HTML from scratch. */
export const BASIC_STAGE_TEMPLATE = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    html, body { margin: 0; height: 100%; background: #05060a; color: #f6f7fb; }
    body { font-family: system-ui, -apple-system, "PingFang SC", sans-serif; overflow: hidden; }
    .app { display: flex; height: 100%; flex-direction: column; padding: 14px; gap: 8px;
      background: radial-gradient(90% 80% at 80% 0%, rgba(255,191,91,.18), transparent 58%), linear-gradient(180deg, #0b0f18, #05060a); }
    .eyebrow { color: #ffbf5b; font: 600 9px ui-monospace, monospace; letter-spacing: .16em; }
    .head { display: flex; align-items: baseline; justify-content: space-between; }
    .head strong { font-size: 14px; }
    canvas { flex: 1; min-height: 0; width: 100%; border: 1px solid rgba(255,255,255,.1); border-radius: 12px;
      background: rgba(5,7,12,.5); }
    .controls { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px;
      padding: 9px 11px; border: 1px solid rgba(255,255,255,.1); border-radius: 12px; background: rgba(255,255,255,.04); }
    label { display: flex; align-items: center; gap: 8px; font-size: 12px; color: rgba(255,255,255,.75); }
    input[type="range"] { width: 100%; accent-color: #ffbf5b; min-height: 32px; }
    output { font: 600 12px ui-monospace, monospace; color: #ffd18a; min-width: 42px; text-align: right; }
    @media (prefers-reduced-motion: reduce) { canvas { transition: none; } }
  </style>
</head>
<body>
  <div class="app">
    <div class="head">
      <span class="eyebrow">SIMTOK · TEMPLATE</span>
      <strong>拖动振幅，观察波</strong>
    </div>
    <canvas id="stage" aria-label="可拖动振幅的正弦波"></canvas>
    <div class="controls">
      <label for="amp">振幅 <input id="amp" type="range" min="0.1" max="1" step="0.05" value="0.6" /></label>
      <output id="ampout" for="amp">0.60</output>
    </div>
  </div>
  <script>
    (function () {
      var post = function (type, payload) {
        parent.postMessage(Object.assign({ source: "simtok-card", type: type }, payload || {}), "*");
      };
      var canvas = document.getElementById("stage");
      var ctx = canvas.getContext("2d");
      var amp = document.getElementById("amp");
      var ampout = document.getElementById("ampout");
      var seed = 1;
      var paused = false;
      var raf = 0;
      var t = 0;
      var last = 0;
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      function resize() {
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw();
      }
      function draw() {
        var w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(255,255,255,.07)";
        ctx.lineWidth = 1;
        for (var gx = 0; gx <= 6; gx += 1) {
          ctx.beginPath(); ctx.moveTo((w * gx) / 6, 0); ctx.lineTo((w * gx) / 6, h); ctx.stroke();
        }
        for (var gy = 0; gy <= 4; gy += 1) {
          ctx.beginPath(); ctx.moveTo(0, (h * gy) / 4); ctx.lineTo(w, (h * gy) / 4); ctx.stroke();
        }
        var a = Number(amp.value) * h * 0.32;
        ctx.strokeStyle = "#ffbf5b";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var x = 0; x <= w; x += 2) {
          var y = h / 2 + Math.sin((x / Math.max(1, w)) * Math.PI * 4 + t) * a;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = "rgba(255,191,91,.65)";
        ctx.beginPath();
        ctx.arc(w - 12, h / 2 + Math.sin(Math.PI * 4 + t) * a, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      function readout() {
        post("readout", { items: [
          { label: "振幅", value: Number(amp.value).toFixed(2) },
          { label: "随机种子", value: String(seed % 10000) }
        ] });
      }
      function frame(ts) {
        raf = 0;
        if (paused || document.hidden) return;
        if (!last) last = ts;
        t += Math.min(0.04, (ts - last) / 1000);
        last = ts;
        draw();
        raf = requestAnimationFrame(frame);
      }
      function start() {
        if (reduce || raf) return;
        last = 0;
        raf = requestAnimationFrame(frame);
      }
      function stop() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      }
      amp.addEventListener("input", function () {
        ampout.textContent = Number(amp.value).toFixed(2);
        draw(); readout();
      });
      window.addEventListener("message", function (event) {
        var data = event.data;
        if (!data || data.source !== "simtok-host") return;
        if (data.type === "seed") {
          seed = Number(data.seed) || 1;
          t = (seed % 628) / 100;
          draw(); readout();
        }
        if (data.type === "pause") {
          paused = Boolean(data.paused);
          if (paused) stop(); else start();
        }
        if (data.type === "reset") {
          t = 0; amp.value = "0.6"; ampout.textContent = "0.60";
          draw(); readout();
        }
      });
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) stop(); else if (!paused) start();
      });
      window.addEventListener("resize", resize);
      resize();
      readout();
      post("ready");
      start();
    })();
  </script>
</body>
</html>`;
