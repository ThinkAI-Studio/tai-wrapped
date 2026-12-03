import { formatCompactNumber } from "./metrics.mjs";

function escapeHtml(raw) {
  return String(raw)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeJsonForHtml(obj) {
  return JSON.stringify(obj).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e");
}

export function renderWrappedHtml(summary) {
  const s = summary;
  const maxHour = Math.max(1, ...s.hourlyDistribution);
  const topAgent = s.agentBreakdown[0] || { agent: "none", turns: 0, tokens: 0, sharePct: 0, sessions: 0 };
  const topModel = s.topModels[0] || { model: "none", turns: 0, tokens: 0 };
  const topTool = s.topTools[0] || { name: "none", count: 0 };

  const slidesHtml = [
    `<section class="slide active" data-slide="0">
      <div class="eyebrow">01 / YEAR IN CODE · ${escapeHtml(s.periodLabel)}</div>
      <h1>Your agents ran <span class="accent">${escapeHtml(String(s.totalTurns))}</span> turns across <span class="accent">${escapeHtml(String(s.totalSessions))}</span> sessions.</h1>
      <p class="lead">Across ${escapeHtml(String(s.detectedAgents.length || 0))} local coding agent CLIs over ${escapeHtml(String(s.activeDays))} active days.</p>
      <div class="stat-grid">
        <div class="stat-box"><div class="k">LONGEST STREAK</div><div class="v">${escapeHtml(String(s.longestStreak))}d</div></div>
        <div class="stat-box"><div class="k">CURRENT STREAK</div><div class="v">${escapeHtml(String(s.currentStreak))}d</div></div>
        <div class="stat-box"><div class="k">ACTIVE DAYS</div><div class="v">${escapeHtml(String(s.activeDays))}</div></div>
        <div class="stat-box"><div class="k">GIT COMMITS</div><div class="v">${escapeHtml(String(s.gitCommits))}</div></div>
      </div>
    </section>`,

    `<section class="slide" data-slide="1">
      <div class="eyebrow">02 / MULTI-AGENT MIX</div>
      <h1>Lead Co-Pilot: <span class="accent">${escapeHtml(topAgent.agent.toUpperCase())}</span></h1>
      <p class="lead">Primary model: ${escapeHtml(topModel.model)} (${escapeHtml(formatCompactNumber(topModel.tokens))} tokens).</p>
      <div class="list">
        ${
          s.agentBreakdown.length > 0
            ? s.agentBreakdown
                .map(
                  (a) => `<div class="bar-row">
                    <div class="bar-meta"><strong>${escapeHtml(a.agent)}</strong><span>${escapeHtml(String(a.sharePct))}% · ${escapeHtml(formatCompactNumber(a.tokens))} tok · ${escapeHtml(String(a.sessions))} sess</span></div>
                    <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, Math.min(100, a.sharePct))}%"></div></div>
                  </div>`
                )
                .join("")
            : `<p class="muted">No multi-agent turns found for this period.</p>`
        }
      </div>
    </section>`,

    `<section class="slide" data-slide="2">
      <div class="eyebrow">03 / TOKEN VOLUME &amp; PROMPT CACHE</div>
      <h1><span class="accent">${escapeHtml(formatCompactNumber(s.tokenTotals.total))}</span> total tokens processed locally.</h1>
      <p class="lead">Prompt cache hit ratio reached <strong>${escapeHtml(String(s.tokenTotals.cacheHitRatioPct))}%</strong>, saving ~<strong>$${escapeHtml(String(s.tokenTotals.estimatedCacheSavingsUsd))}</strong> vs uncached input.</p>
      <div class="stat-grid">
        <div class="stat-box"><div class="k">INPUT (UNCACHED)</div><div class="v">${escapeHtml(formatCompactNumber(s.tokenTotals.input))}</div></div>
        <div class="stat-box"><div class="k">CACHE READ</div><div class="v">${escapeHtml(formatCompactNumber(s.tokenTotals.cacheRead))}</div></div>
        <div class="stat-box"><div class="k">OUTPUT</div><div class="v">${escapeHtml(formatCompactNumber(s.tokenTotals.output))}</div></div>
        <div class="stat-box"><div class="k">EST. SAVED</div><div class="v">$${escapeHtml(String(s.tokenTotals.estimatedCacheSavingsUsd))}</div></div>
      </div>
    </section>`,

    `<section class="slide" data-slide="3">
      <div class="eyebrow">04 / CODING RHYTHM</div>
      <h1>Your rhythm is <span class="accent">${escapeHtml(s.chronotype)}</span>.</h1>
      <p class="lead">Peak coding hour: <strong>${escapeHtml(String(s.peakHour).padStart(2, "0"))}:00</strong>${
        s.peakDay ? ` · Peak day: <strong>${escapeHtml(s.peakDay.date)}</strong> (${escapeHtml(formatCompactNumber(s.peakDay.tokens))} tokens)` : ""
      }.</p>
      <div class="hours" aria-label="24-hour coding activity histogram">
        ${s.hourlyDistribution
          .map((count, hr) => {
            const hPct = count > 0 ? Math.max(8, Math.round((count / maxHour) * 100)) : 4;
            return `<div class="hr-col" title="${String(hr).padStart(2, "0")}:00 (${count} turns)"><div class="hr-bar${hr === s.peakHour ? " peak" : ""}" style="height:${hPct}%"></div><span>${hr % 6 === 0 ? String(hr).padStart(2, "0") : ""}</span></div>`;
          })
          .join("")}
      </div>
    </section>`,

    `<section class="slide" data-slide="4">
      <div class="eyebrow">05 / TOOL-CALL DNA</div>
      <h1><span class="accent">${escapeHtml(String(s.totalToolCalls))}</span> autonomous tool calls executed.</h1>
      <p class="lead">Most-invoked capability: <strong>${escapeHtml(topTool.name)}</strong> (${escapeHtml(String(topTool.count))} invocations).</p>
      <div class="pill-grid">
        ${
          s.topTools.length > 0
            ? s.topTools
                .map(
                  (t, idx) => `<div class="tool-card"><span class="idx">0${idx + 1}</span><strong>${escapeHtml(t.name)}</strong><span class="cnt">${escapeHtml(String(t.count))}</span></div>`
                )
                .join("")
            : `<p class="muted">No tool invocations recorded in these session logs.</p>`
        }
      </div>
    </section>`,

    `<section class="slide" data-slide="5">
      <div class="eyebrow">06 / YOUR BUILDER ARCHETYPE</div>
      <h1><span class="accent">${escapeHtml(s.archetype)}</span></h1>
      <p class="lead">100% computed offline from local logs with zero raw prompt uploads.</p>
      <div class="poster-actions">
        <button type="button" id="download-poster" class="primary-btn">Download Poster PNG (1200x630)</button>
        <button type="button" id="restart-story" class="ghost-btn">Replay Story</button>
      </div>
      <div class="privacy-note">Generated by tai-wrapped (MIT) · ThinkAI Studio</div>
    </section>`,
  ];

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>TAI Wrapped ${escapeHtml(s.periodLabel)} — ${escapeHtml(s.archetype)}</title>
<style>
  :root { --bg:#010103; --surface:#090b10; --well:#050609; --border:rgba(255,255,255,.1); --fg:#ededed; --muted:#94a3b8; --accent:#38bdf8; --accent-fg:#05070a; }
  html[data-theme="light"] { --bg:#f4f5f7; --surface:#ffffff; --well:#f8fafc; --border:rgba(15,23,42,.12); --fg:#0b0e14; --muted:#475569; --accent:#dc2626; --accent-fg:#ffffff; }
  *{box-sizing:border-box} body{margin:0;min-height:100vh;background:var(--bg);color:var(--fg);font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px}
  .shell{width:100%;max-width:860px;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:28px;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 24px 60px rgba(0,0,0,.35)}
  .topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:var(--muted)}
  .progress{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:28px}
  .seg{height:4px;border-radius:99px;background:var(--border);cursor:pointer;overflow:hidden;border:0;padding:0}
  .seg.done,.seg.active{background:var(--accent)}
  .slide{display:none;min-height:360px;flex-direction:column;justify-content:center;gap:18px}
  .slide.active{display:flex}
  .eyebrow{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;letter-spacing:.16em;color:var(--accent)}
  h1{margin:0;font-size:clamp(28px,4.5vw,44px);line-height:1.08;letter-spacing:-.035em;font-weight:600}
  .accent{color:var(--accent)}
  .lead{margin:0;font-size:15px;line-height:1.6;color:var(--muted);max-width:640px}
  .stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin-top:8px}
  .stat-box{background:var(--well);border:1px solid var(--border);border-radius:12px;padding:14px}
  .stat-box .k{font-family:ui-monospace,monospace;font-size:10px;color:var(--muted);letter-spacing:.08em}
  .stat-box .v{font-family:ui-monospace,monospace;font-size:24px;font-weight:700;margin-top:6px;font-variant-numeric:tabular-nums}
  .list{display:flex;flex-direction:column;gap:12px}
  .bar-meta{display:flex;justify-content:space-between;font-family:ui-monospace,monospace;font-size:12px;margin-bottom:5px}
  .bar-track{height:8px;background:var(--well);border:1px solid var(--border);border-radius:99px;overflow:hidden}
  .bar-fill{height:100%;background:var(--accent)}
  .hours{height:150px;display:grid;grid-template-columns:repeat(24,1fr);gap:4px;align-items:end;padding:14px;background:var(--well);border:1px solid var(--border);border-radius:12px}
  .hr-col{height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}
  .hr-bar{width:100%;background:var(--border);border-radius:3px}
  .hr-bar.peak{background:var(--accent)}
  .hr-col span{font-family:ui-monospace,monospace;font-size:9px;color:var(--muted)}
  .pill-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px}
  .tool-card{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:var(--well);border:1px solid var(--border);border-radius:10px;font-family:ui-monospace,monospace;font-size:12px}
  .tool-card .idx{color:var(--muted);font-size:10px}
  .tool-card .cnt{color:var(--accent);font-weight:700}
  .nav{display:flex;align-items:center;justify-content:space-between;margin-top:26px;padding-top:16px;border-top:1px solid var(--border)}
  .poster-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}
  button{font-family:ui-monospace,monospace;font-size:12px;font-weight:600;border-radius:10px;padding:9px 14px;cursor:pointer;border:1px solid var(--border);background:var(--well);color:var(--fg)}
  .primary-btn{background:var(--fg);color:var(--bg);border-color:var(--fg)}
  .ghost-btn:hover,button:hover{opacity:.9}
  .privacy-note,.muted{font-family:ui-monospace,monospace;font-size:11px;color:var(--muted)}
</style>
</head>
<body>
  <div class="shell">
    <div class="topbar">
      <span>THINKAI :: TAI-WRAPPED (${escapeHtml(s.periodLabel)})</span>
      <button type="button" id="theme-toggle">Toggle Light/Dark</button>
    </div>
    <div class="progress" role="tablist" aria-label="Story slides">
      ${[0, 1, 2, 3, 4, 5].map((i) => `<button type="button" class="seg${i === 0 ? " active" : ""}" data-jump="${i}" aria-label="Slide ${i + 1}"></button>`).join("")}
    </div>
    ${slidesHtml.join("\n")}
    <div class="nav">
      <button type="button" id="prev-btn">Prev</button>
      <span class="privacy-note" id="slide-counter">1 / 6</span>
      <button type="button" id="next-btn" class="primary-btn">Next</button>
    </div>
  </div>
<script>
(() => {
  const summary = ${safeJsonForHtml(s)};
  const slides = Array.from(document.querySelectorAll(".slide"));
  const segs = Array.from(document.querySelectorAll(".seg"));
  const counter = document.getElementById("slide-counter");
  let idx = 0;

  function show(n) {
    idx = (n + slides.length) % slides.length;
    slides.forEach((el, i) => el.classList.toggle("active", i === idx));
    segs.forEach((el, i) => {
      el.classList.toggle("active", i === idx);
      el.classList.toggle("done", i < idx);
    });
    counter.textContent = (idx + 1) + " / " + slides.length;
  }

  document.getElementById("prev-btn").addEventListener("click", () => show(idx - 1));
  document.getElementById("next-btn").addEventListener("click", () => show(idx + 1));
  document.getElementById("restart-story").addEventListener("click", () => show(0));
  segs.forEach((sBtn, i) => sBtn.addEventListener("click", () => show(i)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); show(idx + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(idx - 1); }
  });
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const r = document.documentElement;
    r.dataset.theme = r.dataset.theme === "light" ? "dark" : "light";
  });

  function fmt(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return String(n);
  }

  document.getElementById("download-poster").addEventListener("click", () => {
    const cv = document.createElement("canvas");
    cv.width = 1200;
    cv.height = 630;
    const ctx = cv.getContext("2d");
    const light = document.documentElement.dataset.theme === "light";
    ctx.fillStyle = light ? "#f4f5f7" : "#010103";
    ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = light ? "rgba(15,23,42,.15)" : "rgba(255,255,255,.14)";
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, 1128, 558);

    ctx.fillStyle = light ? "#dc2626" : "#38bdf8";
    ctx.font = "700 18px monospace";
    ctx.fillText("THINKAI :: TAI-WRAPPED " + summary.periodLabel, 76, 98);

    ctx.fillStyle = light ? "#0b0e14" : "#ededed";
    ctx.font = "700 54px sans-serif";
    ctx.fillText(summary.archetype, 76, 174);

    ctx.fillStyle = light ? "#475569" : "#94a3b8";
    ctx.font = "400 22px monospace";
    ctx.fillText(summary.chronotype + " · Agents: " + (summary.detectedAgents.join(", ") || "local"), 76, 224);

    const cards = [
      ["TOTAL TOKENS", fmt(summary.tokenTotals.total)],
      ["CACHE HIT RATE", summary.tokenTotals.cacheHitRatioPct + "%"],
      ["SESSIONS / TURNS", summary.totalSessions + " / " + summary.totalTurns],
      ["LONGEST STREAK", summary.longestStreak + " days"],
    ];
    cards.forEach((c, i) => {
      const x = 76 + i * 268;
      ctx.fillStyle = light ? "#ffffff" : "#090b10";
      ctx.fillRect(x, 286, 246, 152);
      ctx.strokeRect(x, 286, 246, 152);
      ctx.fillStyle = light ? "#475569" : "#94a3b8";
      ctx.font = "600 14px monospace";
      ctx.fillText(c[0], x + 20, 326);
      ctx.fillStyle = light ? "#0b0e14" : "#ffffff";
      ctx.font = "700 34px monospace";
      ctx.fillText(c[1], x + 20, 392);
    });

    ctx.fillStyle = light ? "#475569" : "#94a3b8";
    ctx.font = "500 16px monospace";
    ctx.fillText("100% Local Telemetry · Generated by ThinkAI-Studio/tai-wrapped (MIT)", 76, 540);

    const a = document.createElement("a");
    a.href = cv.toDataURL("image/png");
    a.download = "tai-wrapped-" + summary.periodLabel + ".png";
    a.click();
  });
})();
</script>
</body>
</html>`;
}
