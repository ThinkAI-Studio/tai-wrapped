import { formatCompactNumber } from "./metrics.mjs";

export const VALID_THEMES = ["cobalt", "minimal", "obsidian", "emerald"];

function normalizeTheme(theme) {
  return VALID_THEMES.includes(theme) ? theme : "cobalt";
}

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

function formatCountTokenParts(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000_000) return { val: (num / 1_000_000_000).toFixed(2), dec: 2, suffix: "B" };
  if (num >= 1_000_000) return { val: (num / 1_000_000).toFixed(2), dec: 2, suffix: "M" };
  if (num >= 1_000) return { val: (num / 1_000).toFixed(1), dec: 1, suffix: "K" };
  return { val: String(Math.round(num)), dec: 0, suffix: "" };
}

function renderBarcodeSvg() {
  const bars = [
    [0, 3], [5, 2], [9, 5], [16, 1.5], [20, 4], [26, 2], [31, 1.5], [35, 3],
    [40, 2], [44, 5], [51, 2], [55, 3], [60, 1.5], [64, 4], [71, 2], [75, 5],
    [83, 2], [88, 3], [94, 1.5], [98, 4], [105, 2], [110, 3],
  ];
  return `<svg viewBox="0 0 116 26" class="badge-barcode" aria-hidden="true">${bars
    .map(([x, w]) => `<rect x="${x}" y="0" width="${w}" height="26" fill="currentColor" rx="0.5"/>`)
    .join("")}</svg>`;
}

function renderLanyardBadge({
  serial,
  brandTitle,
  subtitle,
  companyLine,
  roleTag,
  trackLine,
  admitLabel,
  footerLine,
  serialCode,
  delayIdx,
}) {
  return `<div class="lanyard-unit k-in" style="--i:${delayIdx}">
    <div class="lanyard-straps" aria-hidden="true">
      <div class="strap strap-left"><span>THINKAI · 2026</span></div>
      <div class="strap strap-right"><span>2026 · WRAPPED</span></div>
      <div class="strap-clip"></div>
    </div>
    <div class="id-badge-3d" data-tilt-badge>
      <div class="badge-specular" aria-hidden="true"></div>
      <div class="badge-hairline" aria-hidden="true"></div>
      <div class="badge-punch" aria-hidden="true"></div>
      <div class="badge-wm" aria-hidden="true">26</div>
      <div class="badge-top">
        <span class="badge-brand"><span class="badge-mark"></span>${escapeHtml(brandTitle)}</span>
        <span class="badge-no">NO ${escapeHtml(serial)}</span>
      </div>
      <div class="badge-sub">${escapeHtml(subtitle)}</div>
      <div class="badge-hero-gap"></div>
      <div class="badge-meta-mid">
        <div>
          <div class="badge-host">COMPANY: ${escapeHtml(companyLine)}</div>
          <div class="badge-role-box">${escapeHtml(roleTag)}</div>
        </div>
        <div class="badge-track">TRACK: ${escapeHtml(trackLine)}</div>
      </div>
      <div class="badge-bottom">
        <div class="badge-bar-row">
          ${renderBarcodeSvg()}
          <span class="badge-admit">${escapeHtml(admitLabel)}</span>
        </div>
        <div class="badge-code">${escapeHtml(serialCode)}</div>
        <div class="badge-foot">${escapeHtml(footerLine)}</div>
      </div>
    </div>
  </div>`;
}

export function renderWrappedHtml(summary, options = {}) {
  const s = summary;
  const initialTheme = normalizeTheme(options.theme);
  const maxHour = Math.max(1, ...s.hourlyDistribution);
  const topAgent = s.agentBreakdown[0] || { agent: "claude", turns: 0, tokens: 0, sharePct: 0, sessions: 0 };
  const topModel = s.topModels[0] || { model: "none", turns: 0, tokens: 0 };
  const topTool = s.topTools[0] || { name: "none", count: 0 };
  const userName = s.userName || "Builder";
  const bestEmployee = s.bestEmployee || topAgent.agent.toUpperCase();

  const totalTokParts = formatCountTokenParts(s.tokenTotals.total);
  const inTokParts = formatCountTokenParts(s.tokenTotals.input);
  const cacheTokParts = formatCountTokenParts(s.tokenTotals.cacheRead);
  const outTokParts = formatCountTokenParts(s.tokenTotals.output);
  const cachePct = Math.max(0, Math.min(100, Number(s.tokenTotals.cacheHitRatioPct) || 0));
  const ringCircumference = 289.027;
  const ringOffset = Number((ringCircumference * (1 - cachePct / 100)).toFixed(2));
  const marqueeText = `${escapeHtml(s.periodLabel)} WRAPPED · ${escapeHtml(userName.toUpperCase())} · ${escapeHtml(bestEmployee)} · `;

  const slidesHtml = [
    `<section class="slide slide-bold active" data-slide="0">
      <div class="bg-orbit orbit-1" aria-hidden="true"></div>
      <div class="marquee" aria-hidden="true"><span>${marqueeText.repeat(3)}</span></div>
      <div class="slide-inner split-layout">
        <div class="col-main">
          <span class="gum-tag k-in" style="--i:0">01 / ${escapeHtml(s.periodLabel)} YEAR IN CODE</span>
          <h1 class="k-in" style="--i:1">Your agents ran <span class="pop count-num" data-count="${escapeHtml(String(s.totalTurns))}" data-dec="0">${escapeHtml(String(s.totalTurns))}</span> turns across <span class="pop count-num" data-count="${escapeHtml(String(s.totalSessions))}" data-dec="0">${escapeHtml(String(s.totalSessions))}</span> sessions.</h1>
          <p class="lead k-in" style="--i:2">Orchestrated locally across <strong>${escapeHtml(String(s.detectedAgents.length || 0))}</strong> coding agent CLIs over <strong>${escapeHtml(String(s.activeDays))}</strong> active days.</p>
        </div>
        <div class="col-side stat-grid">
          <div class="gum-card k-in" style="--i:3"><div class="k">LONGEST STREAK</div><div class="v"><span class="count-num" data-count="${escapeHtml(String(s.longestStreak))}" data-dec="0" data-suffix="d">${escapeHtml(String(s.longestStreak))}d</span></div></div>
          <div class="gum-card k-in" style="--i:4"><div class="k">CURRENT STREAK</div><div class="v"><span class="count-num" data-count="${escapeHtml(String(s.currentStreak))}" data-dec="0" data-suffix="d">${escapeHtml(String(s.currentStreak))}d</span></div></div>
          <div class="gum-card k-in" style="--i:5"><div class="k">ACTIVE DAYS</div><div class="v"><span class="count-num" data-count="${escapeHtml(String(s.activeDays))}" data-dec="0">${escapeHtml(String(s.activeDays))}</span></div></div>
          <div class="gum-card k-in" style="--i:6"><div class="k">GIT COMMITS</div><div class="v"><span class="count-num" data-count="${escapeHtml(String(s.gitCommits))}" data-dec="0">${escapeHtml(String(s.gitCommits))}</span></div></div>
        </div>
      </div>
    </section>`,

    `<section class="slide slide-light" data-slide="1">
      <div class="bg-stripe" aria-hidden="true"></div>
      <div class="slide-inner split-layout">
        <div class="col-main">
          <span class="gum-tag gum-tag-light k-in" style="--i:0">02 / MULTI-AGENT MIX</span>
          <h1 class="k-in" style="--i:1">Top Co-Pilot: <span class="accent-box">${escapeHtml(bestEmployee)}</span></h1>
          <p class="lead k-in" style="--i:2">Primary model: <strong>${escapeHtml(topModel.model)}</strong> (${escapeHtml(formatCompactNumber(topModel.tokens))} tokens).</p>
        </div>
        <div class="col-side list">
          ${
            s.agentBreakdown.length > 0
              ? s.agentBreakdown
                  .map(
                    (a, idx) => `<div class="bar-row gum-card-light k-in" style="--i:${idx + 3}; --bar-w:${Math.max(6, Math.min(100, a.sharePct))}%">
                      <div class="bar-meta">
                        <span class="bar-name"><span class="rank-chip">0${idx + 1}</span> ${escapeHtml(a.agent.toUpperCase())}</span>
                        <span class="bar-stats"><strong class="count-num" data-count="${escapeHtml(String(a.sharePct))}" data-dec="1" data-suffix="%">${escapeHtml(String(a.sharePct))}%</strong> · ${escapeHtml(formatCompactNumber(a.tokens))}</span>
                      </div>
                      <div class="bar-track"><div class="bar-fill"></div></div>
                    </div>`
                  )
                  .join("")
              : `<p class="muted">No multi-agent turns found for this period.</p>`
          }
        </div>
      </div>
    </section>`,

    `<section class="slide slide-bold" data-slide="2">
      <div class="bg-orbit orbit-2" aria-hidden="true"></div>
      <div class="marquee" aria-hidden="true"><span>CACHE HIT ${escapeHtml(String(cachePct))}% · NEO-BRUTAL TELEMETRY · </span></div>
      <div class="slide-inner cache-layout">
        <div class="cache-copy">
          <span class="gum-tag k-in" style="--i:0">03 / PROMPT CACHE EFFICIENCY</span>
          <h1 class="k-in" style="--i:1"><span class="pop count-num" data-count="${escapeHtml(totalTokParts.val)}" data-dec="${totalTokParts.dec}" data-suffix="${escapeHtml(totalTokParts.suffix)}">${escapeHtml(formatCompactNumber(s.tokenTotals.total))}</span> total tokens.</h1>
          <p class="lead k-in" style="--i:2">Cache hits saved ~<strong><span class="count-num" data-prefix="$" data-count="${escapeHtml(String(s.tokenTotals.estimatedCacheSavingsUsd))}" data-dec="2">$${escapeHtml(String(s.tokenTotals.estimatedCacheSavingsUsd))}</span></strong> locally.</p>
          <div class="stat-grid-3 k-in" style="--i:3">
            <div class="gum-card"><div class="k">INPUT</div><div class="v"><span class="count-num" data-count="${escapeHtml(inTokParts.val)}" data-dec="${inTokParts.dec}" data-suffix="${escapeHtml(inTokParts.suffix)}">${escapeHtml(formatCompactNumber(s.tokenTotals.input))}</span></div></div>
            <div class="gum-card"><div class="k">CACHE READ</div><div class="v"><span class="count-num" data-count="${escapeHtml(cacheTokParts.val)}" data-dec="${cacheTokParts.dec}" data-suffix="${escapeHtml(cacheTokParts.suffix)}">${escapeHtml(formatCompactNumber(s.tokenTotals.cacheRead))}</span></div></div>
            <div class="gum-card"><div class="k">OUTPUT</div><div class="v"><span class="count-num" data-count="${escapeHtml(outTokParts.val)}" data-dec="${outTokParts.dec}" data-suffix="${escapeHtml(outTokParts.suffix)}">${escapeHtml(formatCompactNumber(s.tokenTotals.output))}</span></div></div>
          </div>
        </div>
        <div class="ring-wrap gum-card k-in" style="--i:4" aria-label="Cache hit ratio ${escapeHtml(String(cachePct))}%">
          <svg viewBox="0 0 112 112" class="cache-svg">
            <circle cx="56" cy="56" r="46" class="ring-bg" />
            <circle cx="56" cy="56" r="46" class="ring-fg" style="--ring-offset:${ringOffset}" />
          </svg>
          <div class="ring-center">
            <div class="ring-pct count-num" data-count="${escapeHtml(String(cachePct))}" data-dec="1" data-suffix="%">${escapeHtml(String(cachePct))}%</div>
            <div class="ring-sub">CACHE HIT</div>
          </div>
        </div>
      </div>
    </section>`,

    `<section class="slide slide-light" data-slide="3">
      <div class="bg-grid" aria-hidden="true"></div>
      <div class="slide-inner">
        <div class="rhythm-head">
          <div>
            <span class="gum-tag gum-tag-light k-in" style="--i:0">04 / CODING RHYTHM</span>
            <h1 class="k-in" style="--i:1">Rhythm: <span class="accent-box">${escapeHtml(s.chronotype)}</span></h1>
          </div>
          <div class="gum-card-light peak-badge k-in" style="--i:2">
            <div class="k">PEAK HOUR</div>
            <div class="v">${escapeHtml(String(s.peakHour).padStart(2, "0"))}:00</div>
          </div>
        </div>
        <div class="hours gum-card-light k-in" style="--i:3" aria-label="24-hour coding equalizer">
          ${s.hourlyDistribution
            .map((count, hr) => {
              const hPct = count > 0 ? Math.max(10, Math.round((count / maxHour) * 100)) : 5;
              return `<div class="hr-col" style="--hr-i:${hr}" title="${String(hr).padStart(2, "0")}:00 (${count})">
                <div class="hr-bar${hr === s.peakHour ? " peak" : ""}" style="height:${hPct}%"></div>
                <span>${hr % 6 === 0 ? String(hr).padStart(2, "0") : ""}</span>
              </div>`;
            })
            .join("")}
        </div>
        ${
          s.peakDay
            ? `<p class="lead k-in" style="--i:4">Biggest shipping day: <strong>${escapeHtml(s.peakDay.date)}</strong> (${escapeHtml(formatCompactNumber(s.peakDay.tokens))} tokens).</p>`
            : ""
        }
      </div>
    </section>`,

    `<section class="slide slide-bold" data-slide="4">
      <div class="bg-orbit orbit-1" aria-hidden="true"></div>
      <div class="marquee" aria-hidden="true"><span>TOOL CALL DNA · AUTONOMOUS OPS · </span></div>
      <div class="slide-inner split-layout">
        <div class="col-main">
          <span class="gum-tag k-in" style="--i:0">05 / TOOL-CALL DNA</span>
          <h1 class="k-in" style="--i:1"><span class="pop count-num" data-count="${escapeHtml(String(s.totalToolCalls))}" data-dec="0">${escapeHtml(String(s.totalToolCalls))}</span> autonomous tool calls.</h1>
          <p class="lead k-in" style="--i:2">Most used tool: <strong>${escapeHtml(topTool.name)}</strong> (${escapeHtml(String(topTool.count))} calls).</p>
        </div>
        <div class="col-side pill-grid">
          ${
            s.topTools.length > 0
              ? s.topTools
                  .slice(0, 6)
                  .map(
                    (t, idx) => `<div class="sticker-card k-in" style="--i:${idx + 3}">
                      <span class="idx">0${idx + 1}</span>
                      <strong class="tool-name">${escapeHtml(t.name)}</strong>
                      <span class="cnt count-num" data-count="${escapeHtml(String(t.count))}" data-dec="0">${escapeHtml(String(t.count))}</span>
                    </div>`
                  )
                  .join("")
              : `<p class="muted">No tool invocations recorded in these session logs.</p>`
          }
        </div>
      </div>
    </section>`,

    `<section class="slide slide-finale" data-slide="5">
      <canvas id="confetti-canvas" aria-hidden="true"></canvas>
      <div class="slide-inner finale-inner">
        <div class="finale-top">
          <div>
            <span class="gum-tag gum-tag-light k-in" style="--i:0">06 / 2026 TEAM AWARDS · ${escapeHtml(s.archetype.toUpperCase())}</span>
            <h1 class="k-in" style="--i:1">Best AI &amp; Human Duo</h1>
          </div>
          <div class="poster-actions k-in" style="--i:2">
            <button type="button" id="download-poster" class="gum-btn gum-btn-primary">Download Poster PNG</button>
            <button type="button" id="restart-story" class="gum-btn">Replay</button>
          </div>
        </div>
        <div class="badges-studio">
          ${renderLanyardBadge({
            serial: "00001",
            brandTitle: bestEmployee,
            subtitle: "NHÂN VIÊN TỐT NHẤT · 2026",
            companyLine: userName.toUpperCase(),
            roleTag: "BEST AI EMPLOYEE",
            trackLine: `${cachePct}% CACHE · ${formatCompactNumber(s.totalTurns)} TURNS`,
            admitLabel: "ADMIT ONE",
            footerLine: "24/7 SHIPPING · ZERO PTO",
            serialCode: `4 127 0806 ${String(s.totalTurns).padStart(5, "0").slice(-5)}`,
            delayIdx: 3,
          })}
          ${renderLanyardBadge({
            serial: "00002",
            brandTitle: userName.toUpperCase(),
            subtitle: "ARCHITECT & OWNER · 2026",
            companyLine: userName.toUpperCase(),
            roleTag: s.archetype.toUpperCase(),
            trackLine: `${s.longestStreak}D STREAK · ${s.detectedAgents.length || 1} AGENTS`,
            admitLabel: "BOSS PASS",
            footerLine: "LOCAL TELEMETRY · 100% PRIVATE",
            serialCode: `8 826 2026 ${String(s.totalSessions).padStart(5, "0").slice(-5)}`,
            delayIdx: 4,
          })}
        </div>
      </div>
    </section>`,
  ];

  return `<!DOCTYPE html>
<html lang="en" data-theme="${escapeHtml(initialTheme)}" data-device="desktop">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>TAI Wrapped ${escapeHtml(s.periodLabel)} — ${escapeHtml(bestEmployee)} & ${escapeHtml(userName)}</title>
<style>
  :root, html[data-theme="cobalt"] {
    --outer-bg:#EEF4FF;
    --ink:#06122B;
    --chrome-bg:#FFFFFF;
    --chrome-fg:#06122B;
    --chrome-muted:#42567A;
    --bold-bg:#0052FF;
    --bold-bg-2:#0038CC;
    --bold-fg:#FFFFFF;
    --bold-muted:#DBEAFE;
    --bold-pop:#70D6FF;
    --bold-card:#003ECC;
    --light-bg:#FFFFFF;
    --light-bg-2:#F4F8FF;
    --light-fg:#06122B;
    --light-muted:#42567A;
    --accent:#0052FF;
    --accent-soft:#DBEAFE;
    --bezel-bg:#FFFFFF;
    --bezel-chin:#E2ECFF;
  }
  html[data-theme="minimal"] {
    --outer-bg:#F4F4F5;
    --ink:#09090B;
    --chrome-bg:#FFFFFF;
    --chrome-fg:#09090B;
    --chrome-muted:#52525B;
    --bold-bg:#09090B;
    --bold-bg-2:#18181B;
    --bold-fg:#FFFFFF;
    --bold-muted:#D4D4D8;
    --bold-pop:#38BDF8;
    --bold-card:#18181B;
    --light-bg:#FFFFFF;
    --light-bg-2:#FAFAFA;
    --light-fg:#09090B;
    --light-muted:#52525B;
    --accent:#0052FF;
    --accent-soft:#DBEAFE;
    --bezel-bg:#FFFFFF;
    --bezel-chin:#E4E4E7;
  }
  html[data-theme="obsidian"] {
    --outer-bg:#03050A;
    --ink:#38BDF8;
    --chrome-bg:#090D16;
    --chrome-fg:#F8FAFC;
    --chrome-muted:#94A3B8;
    --bold-bg:#071329;
    --bold-bg-2:#020612;
    --bold-fg:#F8FAFC;
    --bold-muted:#CBD5E1;
    --bold-pop:#38BDF8;
    --bold-card:#0E2244;
    --light-bg:#090D16;
    --light-bg-2:#0D1320;
    --light-fg:#F8FAFC;
    --light-muted:#94A3B8;
    --accent:#38BDF8;
    --accent-soft:rgba(56,189,248,.16);
    --bezel-bg:#090D16;
    --bezel-chin:#0F172A;
  }
  html[data-theme="emerald"] {
    --outer-bg:#ECFDF5;
    --ink:#022C22;
    --chrome-bg:#FFFFFF;
    --chrome-fg:#022C22;
    --chrome-muted:#047857;
    --bold-bg:#059669;
    --bold-bg-2:#047857;
    --bold-fg:#FFFFFF;
    --bold-muted:#D1FAE5;
    --bold-pop:#FDE047;
    --bold-card:#047857;
    --light-bg:#FFFFFF;
    --light-bg-2:#F0FDF4;
    --light-fg:#022C22;
    --light-muted:#047857;
    --accent:#059669;
    --accent-soft:#D1FAE5;
    --bezel-bg:#FFFFFF;
    --bezel-chin:#D1FAE5;
  }

  *{box-sizing:border-box}
  body{
    margin:0;
    min-height:100vh;
    background:var(--outer-bg);
    color:var(--chrome-fg);
    font-family:"Inter",ui-sans-serif,system-ui,-apple-system,sans-serif;
    padding:18px 16px 32px;
    display:flex;
    flex-direction:column;
    align-items:center;
    gap:16px;
    transition:background .3s ease;
  }

  /* Top Gumroad Control Toolbar */
  .toolbar{
    width:100%;
    max-width:1020px;
    background:var(--chrome-bg);
    border:2.5px solid var(--ink);
    box-shadow:5px 5px 0 var(--ink);
    border-radius:16px;
    padding:10px 14px;
    display:flex;
    flex-wrap:wrap;
    align-items:center;
    justify-content:space-between;
    gap:10px;
  }
  .brand{display:inline-flex;align-items:center;gap:8px;font-family:ui-monospace,monospace;font-size:12px;font-weight:900;letter-spacing:.06em}
  .brand-dot{width:10px;height:10px;border-radius:2px;background:var(--accent);border:1.5px solid var(--ink);display:inline-block}
  .pill-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
  .gum-pill{
    padding:6px 11px;
    border-radius:8px;
    border:2px solid var(--ink);
    background:var(--chrome-bg);
    color:var(--chrome-fg);
    font-family:ui-monospace,monospace;
    font-size:11px;
    font-weight:800;
    cursor:pointer;
    box-shadow:2px 2px 0 var(--ink);
    transition:transform .12s ease,box-shadow .12s ease,background .15s ease;
  }
  .gum-pill:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--ink)}
  .gum-pill:active{transform:translate(2px,2px);box-shadow:none}
  .gum-pill.active{background:var(--accent);color:#FFFFFF}
  html[data-theme="obsidian"] .gum-pill.active{color:#050811}

  /* Device Frame Wrapper */
  .device-stage{width:100%;display:flex;flex-direction:column;align-items:center}

  /* Desktop Monitor Model */
  html[data-device="desktop"] .monitor-shell{
    width:100%;
    max-width:1020px;
    display:flex;
    flex-direction:column;
    align-items:center;
  }
  html[data-device="desktop"] .device-frame{
    width:100%;
    background:var(--bezel-bg);
    border:3px solid var(--ink);
    box-shadow:10px 10px 0 var(--ink);
    border-radius:22px;
    overflow:hidden;
  }
  .monitor-top-bar{display:none}
  html[data-device="desktop"] .monitor-top-bar{
    display:flex;
    align-items:center;
    justify-content:center;
    gap:8px;
    height:24px;
    border-bottom:2px solid var(--ink);
    background:var(--bezel-chin);
  }
  .cam-dot{width:8px;height:8px;border-radius:50%;background:var(--ink)}
  .monitor-chin,.monitor-stand{display:none}
  html[data-device="desktop"] .monitor-chin{
    display:flex;
    align-items:center;
    justify-content:space-between;
    padding:8px 18px;
    background:var(--bezel-chin);
    border-top:2px solid var(--ink);
    font-family:ui-monospace,monospace;
    font-size:10px;
    font-weight:900;
    letter-spacing:.12em;
  }
  html[data-device="desktop"] .monitor-stand{
    display:flex;
    flex-direction:column;
    align-items:center;
  }
  .stand-neck{
    width:92px;
    height:34px;
    background:var(--bezel-chin);
    border-left:3px solid var(--ink);
    border-right:3px solid var(--ink);
  }
  .stand-base{
    width:240px;
    height:16px;
    background:var(--bezel-bg);
    border:3px solid var(--ink);
    box-shadow:6px 6px 0 var(--ink);
    border-radius:6px;
  }

  /* iPhone 18 Pro Max Model */
  .iphone-status,.iphone-home{display:none}
  html[data-device="mobile"] .monitor-shell{width:100%;max-width:402px}
  html[data-device="mobile"] .device-frame{
    width:100%;
    background:var(--bezel-bg);
    border:4px solid var(--ink);
    box-shadow:10px 10px 0 var(--ink);
    border-radius:46px;
    padding:10px 12px 12px;
    position:relative;
  }
  html[data-device="mobile"] .iphone-status{
    display:flex;
    align-items:center;
    justify-content:space-between;
    padding:4px 14px 10px;
    font-family:ui-monospace,monospace;
    font-size:11px;
    font-weight:900;
  }
  .dynamic-island{
    width:104px;
    height:24px;
    border-radius:999px;
    background:#06122B;
    border:2px solid var(--ink);
    display:flex;
    align-items:center;
    justify-content:flex-end;
    padding:0 8px;
  }
  .dynamic-lens{width:7px;height:7px;border-radius:50%;background:#38BDF8}
  html[data-device="mobile"] .iphone-home{
    display:block;
    width:120px;
    height:5px;
    border-radius:999px;
    background:var(--ink);
    margin:10px auto 2px;
    opacity:.75;
  }

  /* Screen & Story Progress */
  .screen-body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:12px}
  html[data-device="mobile"] .screen-body{padding:0;gap:10px}
  .progress{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
  .seg{
    height:7px;
    border-radius:999px;
    background:var(--chrome-bg);
    border:2px solid var(--ink);
    cursor:pointer;
    overflow:hidden;
    padding:0;
    position:relative;
  }
  .seg-fill{position:absolute;inset:0;width:0%;background:var(--accent)}
  .seg.done .seg-fill{width:100%}
  .seg.active .seg-fill{width:100%;animation:seg-fill-anim 6500ms linear forwards}
  .device-stage.paused .seg.active .seg-fill{animation-play-state:paused}
  @keyframes seg-fill-anim{from{transform:scaleX(0);transform-origin:left}to{transform:scaleX(1);transform-origin:left}}

  .stage{
    position:relative;
    border:2.5px solid var(--ink);
    border-radius:16px;
    overflow:hidden;
    min-height:470px;
  }
  html[data-device="mobile"] .stage{
    border-radius:28px;
    min-height:540px;
  }

  .slide{
    display:none;
    position:relative;
    min-height:470px;
    padding:30px;
    overflow:hidden;
    flex-direction:column;
    justify-content:center;
  }
  html[data-device="mobile"] .slide{min-height:540px;padding:22px 16px;justify-content:flex-start}
  .slide.active{display:flex}

  .slide-bold{background:linear-gradient(135deg,var(--bold-bg) 0%,var(--bold-bg-2) 100%);color:var(--bold-fg)}
  .slide-light{background:linear-gradient(180deg,var(--light-bg) 0%,var(--light-bg-2) 100%);color:var(--light-fg)}
  .slide-finale{background:var(--light-bg-2);color:var(--light-fg);padding:20px 24px}
  html[data-device="mobile"] .slide-finale{padding:16px 12px}

  .slide-inner{position:relative;z-index:2;display:flex;flex-direction:column;gap:16px;width:100%}
  .split-layout{display:grid;grid-template-columns:1.1fr 1fr;gap:24px;align-items:center}
  html[data-device="mobile"] .split-layout{grid-template-columns:1fr;gap:14px}

  /* Backgrounds */
  .bg-orbit{position:absolute;border-radius:50%;border:2.5px solid rgba(255,255,255,.22);pointer-events:none;z-index:0}
  .orbit-1{width:340px;height:340px;right:-90px;top:-90px;animation:float-slow 10s ease-in-out infinite}
  .orbit-2{width:400px;height:400px;right:-130px;bottom:-150px;border-style:dashed;animation:spin-slow 24s linear infinite}
  .bg-stripe{position:absolute;inset:-40%;background:repeating-linear-gradient(-28deg,transparent,transparent 36px,var(--accent-soft) 36px,var(--accent-soft) 39px);opacity:.45;pointer-events:none;z-index:0}
  .bg-grid{position:absolute;inset:0;background-image:linear-gradient(to right,var(--accent-soft) 1px,transparent 1px),linear-gradient(to bottom,var(--accent-soft) 1px,transparent 1px);background-size:32px 32px;opacity:.45;pointer-events:none;z-index:0}
  .marquee{position:absolute;left:-10%;right:-10%;bottom:8px;white-space:nowrap;font-size:62px;font-weight:900;color:rgba(255,255,255,.08);pointer-events:none;z-index:0}
  .marquee span{display:inline-block;animation:marquee-scroll 18s linear infinite}
  @keyframes marquee-scroll{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(-50%,0,0)}}
  @keyframes float-slow{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(-14px,16px,0)}}
  @keyframes spin-slow{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}

  /* Elastic Bounce Choreography */
  .slide.active .k-in{
    opacity:0;
    animation:pop-bounce .72s cubic-bezier(0.34,1.56,0.64,1) calc(var(--i,0) * 65ms) forwards;
  }
  @keyframes pop-bounce{
    0%{opacity:0;transform:translate3d(0,32px,0) scale(.86) rotate(-1.5deg)}
    68%{opacity:1;transform:translate3d(0,-5px,0) scale(1.03) rotate(.4deg)}
    100%{opacity:1;transform:translate3d(0,0,0) scale(1) rotate(0deg)}
  }

  .gum-tag{
    display:inline-block;
    width:fit-content;
    padding:5px 10px;
    border-radius:8px;
    background:#FFFFFF;
    color:#06122B;
    border:2px solid var(--ink);
    box-shadow:3px 3px 0 var(--ink);
    font-family:ui-monospace,monospace;
    font-size:10px;
    font-weight:900;
    letter-spacing:.12em;
  }
  .gum-tag-light{background:var(--accent);color:#FFFFFF}
  html[data-theme="obsidian"] .gum-tag-light{color:#050811}

  h1{margin:8px 0 0;font-size:clamp(26px,3.8vw,44px);line-height:1.05;letter-spacing:-.04em;font-weight:900}
  html[data-device="mobile"] h1{font-size:26px}
  .pop{color:var(--bold-pop)}
  .accent-box{display:inline-block;padding:0 8px;background:var(--accent);color:#FFFFFF;border:2px solid var(--ink);border-radius:8px;box-shadow:3px 3px 0 var(--ink)}
  html[data-theme="obsidian"] .accent-box{color:#050811}
  .lead{margin:8px 0 0;font-size:14px;line-height:1.5}
  .slide-bold .lead{color:var(--bold-muted)}
  .slide-light .lead{color:var(--light-muted)}

  .stat-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .stat-grid-3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:6px}
  .gum-card{
    background:var(--bold-card);
    border:2.5px solid var(--ink);
    box-shadow:4px 4px 0 var(--ink);
    border-radius:12px;
    padding:14px;
  }
  .gum-card-light{
    background:var(--light-bg);
    border:2px solid var(--ink);
    box-shadow:4px 4px 0 var(--ink);
    border-radius:12px;
    padding:12px 14px;
  }
  .k{font-family:ui-monospace,monospace;font-size:10px;font-weight:800;letter-spacing:.08em;opacity:.85}
  .v{font-family:ui-monospace,monospace;font-size:24px;font-weight:900;margin-top:4px;font-variant-numeric:tabular-nums}
  html[data-device="mobile"] .v{font-size:20px}

  /* Bars Slide 1 */
  .list{display:flex;flex-direction:column;gap:10px}
  .bar-meta{display:flex;justify-content:space-between;align-items:center;font-family:ui-monospace,monospace;font-size:11px;margin-bottom:6px;gap:6px}
  .bar-name{display:inline-flex;align-items:center;gap:6px;font-weight:900}
  .rank-chip{padding:2px 6px;border-radius:6px;background:var(--accent);color:#FFFFFF;border:1.5px solid var(--ink);font-size:10px;font-weight:900}
  html[data-theme="obsidian"] .rank-chip{color:#050811}
  .bar-track{height:12px;background:var(--light-bg-2);border:2px solid var(--ink);border-radius:99px;overflow:hidden}
  .bar-fill{height:100%;width:var(--bar-w,10%);background:var(--accent);transform:scaleX(0);transform-origin:left}
  .slide.active .bar-fill{animation:bar-bounce .8s cubic-bezier(0.34,1.56,0.64,1) calc(var(--i,0) * 80ms) forwards}
  @keyframes bar-bounce{0%{transform:scaleX(0)}80%{transform:scaleX(1.03)}100%{transform:scaleX(1)}}

  /* Cache Ring Slide 2 */
  .cache-layout{display:grid;grid-template-columns:1.2fr auto;gap:24px;align-items:center}
  html[data-device="mobile"] .cache-layout{grid-template-columns:1fr;gap:14px}
  .ring-wrap{position:relative;width:190px;height:190px;display:flex;align-items:center;justify-content:center;margin:0 auto;border-radius:20px}
  html[data-device="mobile"] .ring-wrap{width:144px;height:144px}
  .cache-svg{width:100%;height:100%;transform:rotate(-90deg)}
  .ring-bg{fill:none;stroke:rgba(255,255,255,.22);stroke-width:11}
  .ring-fg{fill:none;stroke:var(--bold-pop);stroke-width:11;stroke-linecap:round;stroke-dasharray:289.027;stroke-dashoffset:289.027}
  .slide.active .ring-fg{animation:ring-draw 1.1s cubic-bezier(0.34,1.56,0.64,1) .25s forwards}
  @keyframes ring-draw{to{stroke-dashoffset:var(--ring-offset,0)}}
  .ring-center{position:absolute;text-align:center}
  .ring-pct{font-family:ui-monospace,monospace;font-size:28px;font-weight:900}
  .ring-sub{font-family:ui-monospace,monospace;font-size:9px;letter-spacing:.14em;color:var(--bold-pop);font-weight:900}

  /* Equalizer Slide 3 */
  .rhythm-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .peak-badge{min-width:110px}
  .hours{height:185px;display:grid;grid-template-columns:repeat(24,1fr);gap:4px;align-items:end;padding:14px}
  html[data-device="mobile"] .hours{height:150px;gap:2px;padding:10px}
  .hr-col{height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}
  .hr-bar{width:100%;background:var(--accent-soft);border:1px solid var(--ink);border-radius:3px;transform:scaleY(0);transform-origin:bottom}
  .hr-bar.peak{background:var(--accent)}
  .slide.active .hr-bar{animation:eq-bounce .75s cubic-bezier(0.34,1.56,0.64,1) calc(var(--hr-i,0) * 20ms + 160ms) forwards}
  @keyframes eq-bounce{0%{transform:scaleY(0)}75%{transform:scaleY(1.08)}100%{transform:scaleY(1)}}
  .hr-col span{font-family:ui-monospace,monospace;font-size:9px;font-weight:800}

  /* Tool Stickers Slide 4 */
  .pill-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  html[data-device="mobile"] .pill-grid{grid-template-columns:1fr}
  .sticker-card{
    display:flex;align-items:center;justify-content:space-between;gap:8px;
    padding:12px;background:#FFFFFF;color:#06122B;
    border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);border-radius:10px;
    font-family:ui-monospace,monospace;font-size:12px;
  }
  .sticker-card .idx{opacity:.55;font-size:10px;font-weight:900}
  .sticker-card .tool-name{font-weight:900;overflow:hidden;text-overflow:ellipsis}
  .sticker-card .cnt{color:#0052FF;font-weight:900}

  /* Finale Slide 5: Confetti + 2 Interactive 3D Translucent Acrylic Lanyard Badges */
  #confetti-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
  .finale-inner{gap:14px}
  .finale-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px}
  .finale-top h1{font-size:clamp(22px,3vw,32px);margin-top:4px}
  .badges-studio{
    position:relative;
    border-radius:16px;
    border:2.5px solid var(--ink);
    box-shadow:5px 5px 0 var(--ink);
    background-color:#050609;
    background-image:linear-gradient(to right,rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(to bottom,rgba(255,255,255,.04) 1px,transparent 1px);
    background-size:44px 44px;
    padding:8px 18px 20px;
    display:grid;
    grid-template-columns:repeat(2,minmax(0,248px));
    justify-content:center;
    gap:26px;
    overflow:hidden;
  }
  html[data-device="mobile"] .badges-studio{
    padding:6px 8px 14px;
    grid-template-columns:repeat(2,minmax(0,1fr));
    gap:8px;
  }

  .lanyard-unit{
    display:flex;
    flex-direction:column;
    align-items:center;
    transform-origin:top center;
  }
  .slide.active .lanyard-unit{
    animation:lanyard-drop .95s cubic-bezier(0.34,1.56,0.64,1) calc(var(--i,0) * 90ms) both;
  }
  @keyframes lanyard-drop{
    0%{opacity:0;transform:translate3d(0,-34px,0) rotate(-4deg)}
    65%{opacity:1;transform:translate3d(0,4px,0) rotate(1.8deg)}
    100%{opacity:1;transform:translate3d(0,0,0) rotate(0deg)}
  }

  .lanyard-straps{position:relative;width:88px;height:36px;display:flex;justify-content:center}
  html[data-device="mobile"] .lanyard-straps{width:64px;height:24px}
  .strap{
    position:absolute;top:-6px;width:16px;height:38px;
    background:linear-gradient(180deg,#252834 0%,#3c4152 100%);
    border-left:1px solid rgba(255,255,255,.14);border-right:1px solid rgba(255,255,255,.14);
    overflow:hidden;display:flex;align-items:center;justify-content:center;
  }
  .strap span{font-family:ui-monospace,monospace;font-size:4px;font-weight:800;letter-spacing:.1em;color:rgba(255,255,255,.55);white-space:nowrap;transform:rotate(90deg)}
  .strap-left{left:14px;transform:rotate(-20deg)}
  .strap-right{right:14px;transform:rotate(20deg)}
  html[data-device="mobile"] .strap{width:11px;height:26px}
  html[data-device="mobile"] .strap-left{left:10px}
  html[data-device="mobile"] .strap-right{right:10px}
  .strap-clip{
    position:absolute;bottom:-3px;width:40px;height:13px;border-radius:4px;
    background:linear-gradient(180deg,#e2e8f0 0%,#94a3b8 55%,#475569 100%);
    border:1px solid rgba(255,255,255,.4);z-index:2;
    box-shadow:0 3px 8px rgba(0,0,0,.6);
  }
  html[data-device="mobile"] .strap-clip{width:28px;height:9px}

  .id-badge-3d{
    position:relative;
    width:100%;
    border-radius:14px;
    padding:16px 14px 14px;
    color:#e2e8f0;
    background:linear-gradient(150deg,rgba(255,255,255,.12) 0%,rgba(28,32,44,.78) 38%,rgba(12,14,20,.92) 100%);
    border:1.5px solid rgba(255,255,255,.26);
    box-shadow:inset 0 1px 1px rgba(255,255,255,.45),inset 0 -2px 6px rgba(255,255,255,.12),0 18px 34px rgba(0,0,0,.65);
    overflow:hidden;
    transform-style:preserve-3d;
    transition:transform .16s ease-out;
    display:flex;
    flex-direction:column;
    gap:7px;
    cursor:pointer;
  }
  html[data-device="mobile"] .id-badge-3d{padding:11px 9px 10px;border-radius:11px;gap:5px}
  .badge-specular{
    position:absolute;inset:0;pointer-events:none;
    background:radial-gradient(circle at var(--gx,50%) var(--gy,28%),rgba(255,255,255,.24),transparent 58%);
  }
  .badge-hairline{position:absolute;top:0;bottom:0;left:50%;width:1px;background:rgba(255,255,255,.22);pointer-events:none}
  .badge-punch{width:44px;height:9px;border-radius:99px;background:#040508;border:1px solid rgba(255,255,255,.2);margin:0 auto 2px;box-shadow:inset 0 2px 3px rgba(0,0,0,.9)}
  html[data-device="mobile"] .badge-punch{width:30px;height:6px}
  .badge-wm{position:absolute;right:8px;bottom:56px;font-size:94px;font-weight:900;line-height:.8;color:rgba(255,255,255,.05);pointer-events:none;user-select:none}
  html[data-device="mobile"] .badge-wm{font-size:62px;bottom:42px}

  .badge-top{display:flex;align-items:center;justify-content:space-between;gap:4px;font-family:ui-monospace,monospace;font-size:10px;font-weight:800;letter-spacing:.08em}
  html[data-device="mobile"] .badge-top{font-size:8px}
  .badge-brand{display:inline-flex;align-items:center;gap:5px;color:#ffffff}
  .badge-mark{width:8px;height:8px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#ffffff,#70D6FF);display:inline-block}
  .badge-no{color:rgba(226,232,240,.65);font-size:9px}
  .badge-sub{font-family:ui-monospace,monospace;font-size:8px;letter-spacing:.12em;color:rgba(226,232,240,.65)}
  html[data-device="mobile"] .badge-sub{font-size:7px}
  .badge-hero-gap{height:22px}
  html[data-device="mobile"] .badge-hero-gap{height:10px}
  .badge-meta-mid{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:6px;font-family:ui-monospace,monospace}
  .badge-host{font-size:9px;letter-spacing:.08em;color:#f1f5f9}
  .badge-role-box{margin-top:4px;display:inline-block;padding:3px 7px;border:1px solid rgba(255,255,255,.35);border-radius:4px;font-size:8px;letter-spacing:.1em;color:#ffffff;font-weight:700}
  .badge-track{font-size:8px;color:rgba(226,232,240,.7);letter-spacing:.06em}
  html[data-device="mobile"] .badge-host,html[data-device="mobile"] .badge-track,html[data-device="mobile"] .badge-role-box{font-size:7px}
  .badge-bottom{padding-top:8px;border-top:1px solid rgba(255,255,255,.12);font-family:ui-monospace,monospace;display:flex;flex-direction:column;gap:4px}
  .badge-bar-row{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .badge-barcode{width:92px;height:20px;color:rgba(226,232,240,.85)}
  html[data-device="mobile"] .badge-barcode{width:64px;height:14px}
  .badge-admit{font-size:8px;letter-spacing:.12em;color:rgba(226,232,240,.75)}
  .badge-code{font-size:8px;letter-spacing:.14em;color:rgba(226,232,240,.5)}
  .badge-foot{font-size:7px;letter-spacing:.14em;color:rgba(226,232,240,.6);text-align:center;padding-top:2px}
  html[data-device="mobile"] .badge-admit,html[data-device="mobile"] .badge-code,html[data-device="mobile"] .badge-foot{font-size:6.5px}

  /* Bottom Navigation Inside Frame */
  .poster-actions,.nav-left,.nav-right{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .nav{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .gum-btn{
    padding:8px 13px;
    border-radius:10px;
    border:2px solid var(--ink);
    box-shadow:3px 3px 0 var(--ink);
    background:var(--chrome-bg);
    color:var(--chrome-fg);
    font-family:ui-monospace,monospace;
    font-size:11px;
    font-weight:900;
    cursor:pointer;
    transition:transform .12s ease,box-shadow .12s ease;
  }
  .gum-btn:hover{transform:translate(-1px,-1px);box-shadow:4px 4px 0 var(--ink)}
  .gum-btn:active{transform:translate(2px,2px);box-shadow:none}
  .gum-btn-primary{background:var(--accent);color:#FFFFFF}
  html[data-theme="obsidian"] .gum-btn-primary{color:#050811}
  .slide-counter{font-family:ui-monospace,monospace;font-size:11px;font-weight:900}

  @media (max-width:760px){
    .split-layout,.cache-layout{grid-template-columns:1fr}
  }
  @media (prefers-reduced-motion:reduce){
    .seg.active .seg-fill,.bg-orbit,.marquee span,.slide.active .k-in,.slide.active .bar-fill,.slide.active .ring-fg,.slide.active .hr-bar,.slide.active .lanyard-unit{
      animation:none !important;opacity:1 !important;transform:none !important;
    }
    .ring-fg{stroke-dashoffset:var(--ring-offset,0)}
  }
</style>
</head>
<body>
  <div class="toolbar">
    <div class="brand">
      <span class="brand-dot" aria-hidden="true"></span>
      <span>TAI-WRAPPED ${escapeHtml(s.periodLabel)} · ${escapeHtml(bestEmployee)} + ${escapeHtml(userName.toUpperCase())}</span>
    </div>
    <div class="pill-row">
      <button type="button" class="gum-pill active" data-set-device="desktop">Desktop Monitor</button>
      <button type="button" class="gum-pill" data-set-device="mobile">iPhone 18 Pro Max</button>
      <span aria-hidden="true">|</span>
      <button type="button" class="gum-pill${initialTheme === "cobalt" ? " active" : ""}" data-set-theme="cobalt">Cobalt Light</button>
      <button type="button" class="gum-pill${initialTheme === "minimal" ? " active" : ""}" data-set-theme="minimal">Paper</button>
      <button type="button" class="gum-pill${initialTheme === "obsidian" ? " active" : ""}" data-set-theme="obsidian">Obsidian</button>
      <button type="button" class="gum-pill${initialTheme === "emerald" ? " active" : ""}" data-set-theme="emerald">Emerald</button>
    </div>
  </div>

  <div class="device-stage" id="wrapped-shell">
    <div class="monitor-shell">
      <div class="device-frame">
        <div class="monitor-top-bar" aria-hidden="true"><span class="cam-dot"></span></div>
        <div class="iphone-status" aria-hidden="true">
          <span>9:41</span>
          <div class="dynamic-island"><span class="dynamic-lens"></span></div>
          <span>5G · 98%</span>
        </div>

        <div class="screen-body">
          <div class="progress" role="tablist" aria-label="Story slides">
            ${[0, 1, 2, 3, 4, 5]
              .map(
                (i) =>
                  `<button type="button" class="seg${i === 0 ? " active" : ""}" data-jump="${i}" aria-label="Slide ${i + 1}"><span class="seg-fill"></span></button>`
              )
              .join("")}
          </div>

          <div class="stage" id="story-stage">
            ${slidesHtml.join("\n")}
          </div>

          <div class="nav">
            <div class="nav-left">
              <button type="button" id="prev-btn" class="gum-btn">Prev</button>
              <button type="button" id="play-pause-btn" class="gum-btn" aria-pressed="false">Pause</button>
            </div>
            <span class="slide-counter" id="slide-counter">1 / 6</span>
            <div class="nav-right">
              <button type="button" id="next-btn" class="gum-btn gum-btn-primary">Next</button>
            </div>
          </div>
        </div>

        <div class="iphone-home" aria-hidden="true"></div>
        <div class="monitor-chin" aria-hidden="true">
          <span>TAI-WRAPPED STUDIO DISPLAY</span>
          <span>GUMROAD · NEO-BRUTAL EDITION</span>
        </div>
      </div>

      <div class="monitor-stand" aria-hidden="true">
        <div class="stand-neck"></div>
        <div class="stand-base"></div>
      </div>
    </div>
  </div>

<script>
(() => {
  const summary = ${safeJsonForHtml(s)};
  const STORY_MS = 6500;
  const shell = document.getElementById("wrapped-shell");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const segs = Array.from(document.querySelectorAll(".seg"));
  const counter = document.getElementById("slide-counter");
  const playBtn = document.getElementById("play-pause-btn");
  const themeBtns = Array.from(document.querySelectorAll("[data-set-theme]"));
  const deviceBtns = Array.from(document.querySelectorAll("[data-set-device]"));
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let idx = 0;
  let playing = !reducedMotion;
  let timerId = 0;
  let confettiRaf = 0;

  function applyTheme(t) {
    const valid = ["cobalt", "minimal", "obsidian", "emerald"];
    const next = valid.includes(t) ? t : "cobalt";
    document.documentElement.dataset.theme = next;
    themeBtns.forEach((b) => b.classList.toggle("active", b.dataset.setTheme === next));
  }

  function applyDevice(d) {
    const next = d === "mobile" ? "mobile" : "desktop";
    document.documentElement.dataset.device = next;
    deviceBtns.forEach((b) => b.classList.toggle("active", b.dataset.setDevice === next));
  }

  applyDevice(window.innerWidth < 860 ? "mobile" : "desktop");
  themeBtns.forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.setTheme)));
  deviceBtns.forEach((b) => b.addEventListener("click", () => applyDevice(b.dataset.setDevice)));

  function animateNumbers(slideEl) {
    const els = Array.from(slideEl.querySelectorAll("[data-count]"));
    if (reducedMotion || els.length === 0) return;
    const duration = 900;
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / duration);
      const ease = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      for (const el of els) {
        const target = Number(el.dataset.count || 0);
        const dec = Number(el.dataset.dec || 0);
        const prefix = el.dataset.prefix || "";
        const suffix = el.dataset.suffix || "";
        const cur = target * ease;
        const formatted = dec > 0 ? cur.toFixed(dec) : Math.round(cur).toLocaleString();
        el.textContent = prefix + formatted + suffix;
      }
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function startConfetti() {
    cancelAnimationFrame(confettiRaf);
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas || reducedMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(300, rect.width || 800);
    const h = Math.max(300, rect.height || 460);
    canvas.width = w;
    canvas.height = h;
    const palette = ["#0052FF", "#70D6FF", "#FFB800", "#059669", "#FFFFFF"];
    const pieces = Array.from({ length: 78 }, (_, i) => ({
      x: w * 0.5 + (Math.random() - 0.5) * 180,
      y: h * 0.35 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 9,
      vy: -3.2 - Math.random() * 5.8,
      size: 6 + (i % 5),
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.24,
      col: palette[i % palette.length],
    }));
    let frame = 0;
    function tick() {
      if (idx !== 5 || frame > 140) {
        ctx.clearRect(0, 0, w, h);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (const p of pieces) {
        p.vy += 0.22;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.col;
        ctx.globalAlpha = Math.max(0, 1 - frame / 140);
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
      frame++;
      confettiRaf = requestAnimationFrame(tick);
    }
    confettiRaf = requestAnimationFrame(tick);
  }

  function scheduleAdvance() {
    clearTimeout(timerId);
    shell.classList.toggle("paused", !playing);
    playBtn.textContent = playing ? "Pause" : "Play";
    playBtn.setAttribute("aria-pressed", playing ? "false" : "true");
    if (playing && !reducedMotion) {
      timerId = setTimeout(() => show(idx + 1), STORY_MS);
    }
  }

  function show(n) {
    idx = (n + slides.length) % slides.length;
    slides.forEach((el, i) => el.classList.toggle("active", i === idx));
    segs.forEach((el, i) => {
      el.classList.remove("active", "done");
      void el.offsetWidth;
      if (i < idx) el.classList.add("done");
      if (i === idx) el.classList.add("active");
    });
    counter.textContent = (idx + 1) + " / " + slides.length;
    animateNumbers(slides[idx]);
    if (idx === 5) startConfetti();
    scheduleAdvance();
  }

  document.getElementById("prev-btn").addEventListener("click", () => show(idx - 1));
  document.getElementById("next-btn").addEventListener("click", () => show(idx + 1));
  document.getElementById("restart-story").addEventListener("click", () => {
    playing = !reducedMotion;
    show(0);
  });
  playBtn.addEventListener("click", () => {
    playing = !playing;
    scheduleAdvance();
  });
  segs.forEach((sBtn, i) => sBtn.addEventListener("click", () => show(i)));

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); show(idx + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); show(idx - 1); }
    if (e.key === " ") { e.preventDefault(); playing = !playing; scheduleAdvance(); }
  });

  // Interactive 3D tilt + specular sweep for the 2 Lanyard Employee Badges
  if (!reducedMotion) {
    document.querySelectorAll("[data-tilt-badge]").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        const py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
        const rx = (py - 0.5) * -18;
        const ry = (px - 0.5) * 18;
        card.style.setProperty("--gx", Math.round(px * 100) + "%");
        card.style.setProperty("--gy", Math.round(py * 100) + "%");
        card.style.transform = "perspective(760px) rotateX(" + rx.toFixed(1) + "deg) rotateY(" + ry.toFixed(1) + "deg) translateZ(8px)";
      });
      card.addEventListener("pointerleave", () => {
        card.style.transform = "";
      });
    });
  }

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
    const theme = document.documentElement.dataset.theme || "cobalt";
    const palettes = {
      cobalt:   { bg: "#0052FF", card: "#FFFFFF", ink: "#06122B", fg: "#FFFFFF", accent: "#70D6FF" },
      minimal:  { bg: "#FFFFFF", card: "#FFFFFF", ink: "#09090B", fg: "#09090B", accent: "#0052FF" },
      obsidian: { bg: "#050811", card: "#0F172A", ink: "#38BDF8", fg: "#F8FAFC", accent: "#38BDF8" },
      emerald:  { bg: "#059669", card: "#FFFFFF", ink: "#022C22", fg: "#FFFFFF", accent: "#FDE047" },
    };
    const p = palettes[theme] || palettes.cobalt;

    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 1152, 582);

    ctx.fillStyle = p.accent;
    ctx.font = "900 18px monospace";
    ctx.fillText("THINKAI :: TAI-WRAPPED " + summary.periodLabel + " · GUMROAD EDITION", 64, 86);

    ctx.fillStyle = p.fg;
    ctx.font = "900 50px sans-serif";
    ctx.fillText((summary.bestEmployee || "CLAUDE") + " & " + (summary.userName || "Builder").toUpperCase(), 64, 152);

    ctx.fillStyle = p.accent;
    ctx.font = "700 20px monospace";
    ctx.fillText("BEST AI EMPLOYEE + FOUNDER DUO · " + summary.archetype, 64, 196);

    const cards = [
      ["TOTAL TOKENS", fmt(summary.tokenTotals.total)],
      ["CACHE HIT", summary.tokenTotals.cacheHitRatioPct + "%"],
      ["TURNS", String(summary.totalTurns)],
      ["STREAK", summary.longestStreak + " days"],
    ];
    cards.forEach((c, i) => {
      const x = 64 + i * 274;
      ctx.fillStyle = p.ink;
      ctx.fillRect(x + 6, 260 + 6, 248, 160);
      ctx.fillStyle = p.card;
      ctx.fillRect(x, 260, 248, 160);
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 4;
      ctx.strokeRect(x, 260, 248, 160);
      ctx.fillStyle = theme === "obsidian" ? "#38BDF8" : "#0052FF";
      ctx.font = "900 14px monospace";
      ctx.fillText(c[0], x + 20, 304);
      ctx.fillStyle = theme === "obsidian" ? "#F8FAFC" : p.ink;
      ctx.font = "900 34px monospace";
      ctx.fillText(c[1], x + 20, 372);
    });

    ctx.fillStyle = p.fg;
    ctx.font = "700 16px monospace";
    ctx.fillText("100% Local Telemetry · ThinkAI-Studio/tai-wrapped v0.3.0 (MIT)", 64, 540);

    const a = document.createElement("a");
    a.href = cv.toDataURL("image/png");
    a.download = "tai-wrapped-" + summary.periodLabel + "-" + theme + ".png";
    a.click();
  });

  show(0);
})();
</script>
</body>
</html>`;
}
