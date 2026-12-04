function toLocalDateKey(tsMs) {
  const d = new Date(tsMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function computeStreaks(sortedDateKeys) {
  if (sortedDateKeys.length === 0) return { longestStreak: 0, currentStreak: 0 };
  const dayNums = sortedDateKeys.map((k) => Math.floor(Date.parse(`${k}T00:00:00Z`) / 86_400_000));
  let longest = 1;
  let run = 1;
  for (let i = 1; i < dayNums.length; i++) {
    if (dayNums[i] === dayNums[i - 1] + 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }
  const todayNum = Math.floor(Date.parse(`${toLocalDateKey(Date.now())}T00:00:00Z`) / 86_400_000);
  const lastDay = dayNums[dayNums.length - 1];
  let current = 0;
  if (todayNum - lastDay <= 1) {
    current = 1;
    for (let i = dayNums.length - 1; i > 0; i--) {
      if (dayNums[i] - dayNums[i - 1] === 1) current += 1;
      else break;
    }
  }
  return { longestStreak: longest, currentStreak: current };
}

function classifyChronotype(hourly) {
  const sumRange = (hours) => hours.reduce((acc, h) => acc + (hourly[h] || 0), 0);
  const night = sumRange([22, 23, 0, 1, 2, 3, 4]);
  const morning = sumRange([5, 6, 7, 8, 9, 10, 11]);
  const afternoon = sumRange([12, 13, 14, 15, 16, 17]);
  const evening = sumRange([18, 19, 20, 21]);
  const total = Math.max(1, night + morning + afternoon + evening);

  if (night / total >= 0.3) return "Midnight Ops";
  if (morning / total >= 0.36) return "Dawn Architect";
  if (afternoon / total >= 0.36) return "Afternoon Sprinter";
  return "Full-Cycle Builder";
}

const AGENT_DISPLAY_NAMES = {
  claude: "CLAUDE",
  agy: "ANTIGRAVITY",
  codex: "CODEX",
  opencode: "OPENCODE",
  gemini: "GEMINI",
  cursor: "CURSOR",
  cline: "CLINE",
  aider: "AIDER",
};

function classifyArchetype({ cacheRatioPct, agentCount, totalTools, totalTurns }) {
  if (cacheRatioPct >= 65) return "Cache Whisperer";
  if (agentCount >= 3) return "Multi-Agent Commander";
  if (totalTools >= Math.max(20, totalTurns)) return "Toolsmith";
  return "Deep-Work Shipper";
}

export function formatCompactNumber(n) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function computeWrappedSummary(turns, meta = {}) {
  const sessions = new Set();
  const days = new Map();
  const agents = new Map();
  const models = new Map();
  const tools = new Map();
  const hourly = Array(24).fill(0);
  const monthly = Array(12).fill(0);

  let input = 0;
  let cacheRead = 0;
  let output = 0;
  let reasoning = 0;
  let totalToolCalls = 0;

  for (const t of turns) {
    sessions.add(t.sessionId);
    input += t.inputTokens;
    cacheRead += t.cacheReadTokens;
    output += t.outputTokens;
    reasoning += t.reasoningTokens;

    const d = new Date(t.timestampMs);
    hourly[d.getHours()] += 1;
    monthly[d.getMonth()] += 1;

    const dateKey = toLocalDateKey(t.timestampMs);
    const dayEntry = days.get(dateKey) || { date: dateKey, turns: 0, tokens: 0 };
    const turnTotalTokens = t.inputTokens + t.cacheReadTokens + t.outputTokens + t.reasoningTokens;
    dayEntry.turns += 1;
    dayEntry.tokens += turnTotalTokens;
    days.set(dateKey, dayEntry);

    const ag = agents.get(t.agent) || { agent: t.agent, turns: 0, tokens: 0, sessions: new Set() };
    ag.turns += 1;
    ag.tokens += turnTotalTokens;
    ag.sessions.add(t.sessionId);
    agents.set(t.agent, ag);

    const mod = models.get(t.model) || { model: t.model, turns: 0, tokens: 0 };
    mod.turns += 1;
    mod.tokens += turnTotalTokens;
    models.set(t.model, mod);

    for (const toolName of t.tools || []) {
      totalToolCalls += 1;
      tools.set(toolName, (tools.get(toolName) || 0) + 1);
    }
  }

  const totalTokens = input + cacheRead + output + reasoning;
  const totalInputPool = input + cacheRead;
  const cacheHitRatioPct =
    totalInputPool > 0 ? Number(((cacheRead / totalInputPool) * 100).toFixed(1)) : 0;
  // Conservative blended savings estimate (~$1.35 saved per 1M cached read tokens vs uncached prompt input)
  const estimatedCacheSavingsUsd = Number(((cacheRead / 1_000_000) * 1.35).toFixed(2));

  const sortedDateKeys = Array.from(days.keys()).sort();
  const { longestStreak, currentStreak } = computeStreaks(sortedDateKeys);

  let peakDay = null;
  for (const entry of days.values()) {
    if (!peakDay || entry.tokens > peakDay.tokens || (entry.tokens === peakDay.tokens && entry.turns > peakDay.turns)) {
      peakDay = entry;
    }
  }

  let peakHour = 0;
  for (let h = 1; h < 24; h++) {
    if (hourly[h] > hourly[peakHour]) peakHour = h;
  }

  const agentBreakdown = Array.from(agents.values())
    .map((a) => ({
      agent: a.agent,
      turns: a.turns,
      sessions: a.sessions.size,
      tokens: a.tokens,
      sharePct: totalTokens > 0 ? Number(((a.tokens / totalTokens) * 100).toFixed(1)) : turns.length > 0 ? Number(((a.turns / turns.length) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.tokens - a.tokens || b.turns - a.turns);

  const topModels = Array.from(models.values())
    .sort((a, b) => b.tokens - a.tokens || b.turns - a.turns)
    .slice(0, 6);

  const topTools = Array.from(tools.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const chronotype = classifyChronotype(hourly);
  const archetype = classifyArchetype({
    cacheRatioPct: cacheHitRatioPct,
    agentCount: agentBreakdown.length,
    totalTools: totalToolCalls,
    totalTurns: turns.length,
  });

  const topAgentRaw = agentBreakdown[0]?.agent || "claude";
  const bestEmployee = AGENT_DISPLAY_NAMES[topAgentRaw] || topAgentRaw.toUpperCase();
  const userName = typeof meta.userName === "string" && meta.userName.trim() ? meta.userName.trim() : "Builder";

  return {
    generatedAt: new Date().toISOString(),
    periodLabel: meta.periodLabel || String(new Date().getFullYear()),
    userName,
    bestEmployee,
    detectedAgents: meta.detectedAgents || agentBreakdown.map((a) => a.agent),
    totalSessions: sessions.size,
    totalTurns: turns.length,
    activeDays: sortedDateKeys.length,
    longestStreak,
    currentStreak,
    gitCommits: meta.gitCommits || 0,
    totalToolCalls,
    peakDay,
    peakHour,
    hourlyDistribution: hourly,
    monthlyDistribution: monthly,
    tokenTotals: {
      input,
      cacheRead,
      output,
      reasoning,
      total: totalTokens,
      cacheHitRatioPct,
      estimatedCacheSavingsUsd,
    },
    agentBreakdown,
    topModels,
    topTools,
    chronotype,
    archetype,
  };
}

export function formatTerminalSummary(s) {
  const lines = [
    "",
    `THINKAI :: TAI-WRAPPED (${s.periodLabel}) — ${s.archetype.toUpperCase()}`,
    "================================================================",
    `Agents Detected : ${s.detectedAgents.length > 0 ? s.detectedAgents.join(", ") : "None found"}`,
    `Sessions / Turns: ${s.totalSessions} sessions · ${s.totalTurns} model turns`,
    `Active Days     : ${s.activeDays} days · Longest Streak: ${s.longestStreak}d (Current: ${s.currentStreak}d)`,
    `Total Tokens    : ${formatCompactNumber(s.tokenTotals.total)} (In ${formatCompactNumber(s.tokenTotals.input)} · Cache Read ${formatCompactNumber(s.tokenTotals.cacheRead)} · Out ${formatCompactNumber(s.tokenTotals.output)})`,
    `Cache Efficiency: ${s.tokenTotals.cacheHitRatioPct}% hit rate (~$${s.tokenTotals.estimatedCacheSavingsUsd} saved vs uncached)`,
    `Coding Rhythm   : ${s.chronotype} · Peak Hour ${String(s.peakHour).padStart(2, "0")}:00`,
  ];
  if (s.peakDay) {
    lines.push(`Peak Day        : ${s.peakDay.date} (${formatCompactNumber(s.peakDay.tokens)} tokens, ${s.peakDay.turns} turns)`);
  }
  if (s.gitCommits > 0) {
    lines.push(`Repo Shipped    : ${s.gitCommits} git commits in current repo`);
  }
  if (s.agentBreakdown.length > 0) {
    lines.push("");
    lines.push("Multi-Agent Mix:");
    for (const a of s.agentBreakdown) {
      lines.push(`  - ${a.agent.padEnd(10)} ${String(a.sharePct).padStart(5)}% · ${formatCompactNumber(a.tokens)} tokens · ${a.sessions} sessions`);
    }
  }
  if (s.topTools.length > 0) {
    lines.push("");
    lines.push(`Top Tools (${s.totalToolCalls} calls): ${s.topTools.slice(0, 5).map((t) => `${t.name}(${t.count})`).join(", ")}`);
  }
  lines.push("================================================================");
  return lines.join("\n");
}
