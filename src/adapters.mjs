import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const SUPPORTED_AGENTS = [
  { id: "agy", name: "Antigravity (agy)", source: "~/.gemini/antigravity-cli/brain/*/transcript.jsonl" },
  { id: "claude", name: "Claude Code", source: "~/.claude/projects/**/*.jsonl" },
  { id: "codex", name: "OpenAI Codex CLI", source: "~/.codex/sessions/**/*.jsonl" },
  { id: "opencode", name: "OpenCode", source: "~/.local/share/opencode/opencode.db" },
  { id: "gemini", name: "Gemini CLI", source: "~/.gemini/tmp/*/chats/*.{json,jsonl}" },
  { id: "cline", name: "Cline & Roo Code", source: "~/.cline/data/sessions/*/*.messages.json" },
  { id: "cursor", name: "Cursor Agent", source: "~/.cursor/projects/*/agent-transcripts/*.jsonl" },
  { id: "aider", name: "Aider", source: "~/.aider.chat.history.md" },
];

const NON_NEGATIVE = (n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

function sanitizeProjectLabel(rawPath, anonymous) {
  if (!rawPath || typeof rawPath !== "string") return "workspace";
  const base = path.basename(rawPath.replace(/[\\/]+$/, "")) || "workspace";
  if (!anonymous) return base;
  const digest = crypto.createHash("sha256").update(rawPath).digest("hex").slice(0, 6);
  return `proj-${digest}`;
}

function parseTimestampMs(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw < 1e12 ? raw * 1000 : raw;
  }
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

async function walkFiles(rootDir, matcher, maxDepth = 5) {
  const out = [];
  if (!rootDir) return out;

  async function visit(dir, depth) {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        await visit(full, depth + 1);
      } else if (ent.isFile() && matcher(full, ent.name)) {
        out.push(full);
      }
    }
  }

  await visit(rootDir, 0);
  return out;
}

async function readLinesSafe(filePath, onLine) {
  let content;
  try {
    content = await fsp.readFile(filePath, "utf8");
  } catch {
    return;
  }
  let start = 0;
  while (start < content.length) {
    const nl = content.indexOf("\n", start);
    const end = nl === -1 ? content.length : nl;
    const line = content.slice(start, end).trim();
    start = end + 1;
    if (!line) continue;
    try {
      onLine(JSON.parse(line));
    } catch {
      // Skip malformed partial lines safely
    }
  }
}

async function collectAgy(homeDir, anonymous) {
  const brainDir = path.join(homeDir, ".gemini", "antigravity-cli", "brain");
  const files = await walkFiles(brainDir, (_full, name) => name === "transcript.jsonl", 4);
  const turns = [];

  for (const file of files) {
    const rel = path.relative(brainDir, file).split(path.sep);
    const convId = rel[0] || path.basename(path.dirname(file));
    const sessionId = `agy:${convId}`;
    let fileStatMs = null;

    await readLinesSafe(file, (row) => {
      if (row.source !== "MODEL" && row.type !== "PLANNER_RESPONSE" && row.type !== "MODEL_RESPONSE") {
        return;
      }
      const ts = parseTimestampMs(row.created_at) ?? fileStatMs;
      if (!ts) return;

      const tools = Array.isArray(row.tool_calls)
        ? row.tool_calls.map((t) => (t && typeof t.name === "string" ? t.name : null)).filter(Boolean)
        : [];
      const inputTokens = NON_NEGATIVE(row.input_tokens);
      const cacheReadTokens = NON_NEGATIVE(row.cache_read_tokens);
      const outputTokens = NON_NEGATIVE(row.output_tokens);
      if (inputTokens === 0 && cacheReadTokens === 0 && outputTokens === 0 && tools.length === 0) return;

      turns.push({
        timestampMs: ts,
        agent: "agy",
        model: typeof row.model === "string" && row.model ? row.model : "gemini-antigravity",
        inputTokens,
        cacheReadTokens,
        outputTokens,
        reasoningTokens: NON_NEGATIVE(row.thinking_tokens),
        tools,
        sessionId,
        projectLabel: anonymous ? sanitizeProjectLabel(convId, true) : "antigravity",
      });
    });
  }
  return turns;
}

async function collectClaude(homeDir, anonymous) {
  const projectsDir = path.join(homeDir, ".claude", "projects");
  const files = await walkFiles(projectsDir, (_full, name) => name.endsWith(".jsonl"), 3);
  const turns = [];
  const seenIds = new Set();

  for (const file of files) {
    const projectFolder = path.basename(path.dirname(file));
    const projectLabel = sanitizeProjectLabel(projectFolder, anonymous);

    await readLinesSafe(file, (row) => {
      if (row.type !== "assistant" || !row.message || typeof row.message !== "object") return;
      const msg = row.message;
      const msgId = typeof msg.id === "string" ? msg.id : null;
      if (msgId && seenIds.has(msgId)) return;
      if (msgId) seenIds.add(msgId);

      const model = typeof msg.model === "string" ? msg.model : "";
      if (model === "<synthetic>") return;

      const usage = msg.usage || {};
      const inputTokens = NON_NEGATIVE(usage.input_tokens) + NON_NEGATIVE(usage.cache_creation_input_tokens);
      const cacheReadTokens = NON_NEGATIVE(usage.cache_read_input_tokens);
      const outputTokens = NON_NEGATIVE(usage.output_tokens);
      const tools = Array.isArray(msg.content)
        ? msg.content
            .filter((b) => b && b.type === "tool_use" && typeof b.name === "string")
            .map((b) => b.name)
        : [];

      if (inputTokens === 0 && cacheReadTokens === 0 && outputTokens === 0 && tools.length === 0) return;
      const ts = parseTimestampMs(row.timestamp);
      if (!ts) return;

      turns.push({
        timestampMs: ts,
        agent: "claude",
        model: model || "claude-code",
        inputTokens,
        cacheReadTokens,
        outputTokens,
        reasoningTokens: 0,
        tools,
        sessionId: `claude:${row.sessionId || path.basename(file, ".jsonl")}`,
        projectLabel,
      });
    });
  }
  return turns;
}

async function collectCodex(homeDir, anonymous) {
  const sessionsDir = path.join(homeDir, ".codex", "sessions");
  const files = await walkFiles(sessionsDir, (_full, name) => name.endsWith(".jsonl"), 4);
  const turns = [];

  for (const file of files) {
    let sessionId = `codex:${path.basename(file, ".jsonl")}`;
    let projectLabel = "codex-workspace";
    let model = "gpt-codex";
    let pendingTools = [];
    let lastCumulativeTotal = -1;

    await readLinesSafe(file, (row) => {
      if (row.type === "session_meta" && row.payload) {
        if (typeof row.payload.session_id === "string") sessionId = `codex:${row.payload.session_id}`;
        if (typeof row.payload.cwd === "string") projectLabel = sanitizeProjectLabel(row.payload.cwd, anonymous);
        if (typeof row.payload.model === "string") model = row.payload.model;
        return;
      }

      if (row.type === "turn_context" && row.payload && typeof row.payload.model === "string") {
        model = row.payload.model;
        return;
      }

      if (row.type === "response_item" && row.payload) {
        const pt = row.payload.type;
        if ((pt === "function_call" || pt === "custom_tool_call") && typeof row.payload.name === "string") {
          pendingTools.push(row.payload.name);
        } else if (pt === "message" && row.payload.model) {
          model = String(row.payload.model);
        }
        return;
      }

      if (row.type === "event_msg" && row.payload?.type === "token_count" && row.payload.info) {
        const info = row.payload.info;
        const cumTotal = NON_NEGATIVE(info.total_token_usage?.total_tokens);
        if (cumTotal > 0 && cumTotal === lastCumulativeTotal) return;
        if (cumTotal > 0) lastCumulativeTotal = cumTotal;

        const delta = info.last_token_usage || info.total_token_usage || {};
        const cacheReadTokens = NON_NEGATIVE(delta.cached_input_tokens);
        const rawIn = NON_NEGATIVE(delta.input_tokens) + NON_NEGATIVE(delta.cache_write_input_tokens);
        const inputTokens = rawIn >= cacheReadTokens ? rawIn - cacheReadTokens : rawIn;
        const outputTokens = NON_NEGATIVE(delta.output_tokens);
        const reasoningTokens = NON_NEGATIVE(delta.reasoning_output_tokens);
        const ts = parseTimestampMs(row.timestamp);
        if (!ts) return;

        turns.push({
          timestampMs: ts,
          agent: "codex",
          model,
          inputTokens,
          cacheReadTokens,
          outputTokens,
          reasoningTokens,
          tools: pendingTools,
          sessionId,
          projectLabel,
        });
        pendingTools = [];
      }
    });
  }
  return turns;
}

async function collectOpenCode(homeDir, anonymous) {
  const dbPath = path.join(homeDir, ".local", "share", "opencode", "opencode.db");
  const turns = [];

  if (fs.existsSync(dbPath)) {
    let db = null;
    try {
      const { DatabaseSync } = await import("node:sqlite");
      db = new DatabaseSync(dbPath, { readOnly: true });
      const sessions = db
        .prepare(
          "SELECT id, directory, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write, model, time_created FROM session_v2"
        )
        .all();

      const toolBySession = new Map();
      try {
        const parts = db.prepare("SELECT session_id, type, data FROM session_part WHERE type = 'tool'").all();
        for (const p of parts) {
          let toolName = "tool";
          try {
            const parsed = JSON.parse(p.data || "{}");
            toolName = parsed.tool || parsed.name || "tool";
          } catch {
            // keep default
          }
          const list = toolBySession.get(p.session_id) || [];
          list.push(toolName);
          toolBySession.set(p.session_id, list);
        }
      } catch {
        // Optional tool table query
      }

      for (const s of sessions) {
        const ts = parseTimestampMs(Number(s.time_created));
        if (!ts) continue;
        let model = "opencode";
        if (typeof s.model === "string" && s.model) {
          try {
            const m = JSON.parse(s.model);
            model = m.id || m.modelID || s.model;
          } catch {
            model = s.model;
          }
        }
        turns.push({
          timestampMs: ts,
          agent: "opencode",
          model,
          inputTokens: NON_NEGATIVE(Number(s.tokens_input)) + NON_NEGATIVE(Number(s.tokens_cache_write)),
          cacheReadTokens: NON_NEGATIVE(Number(s.tokens_cache_read)),
          outputTokens: NON_NEGATIVE(Number(s.tokens_output)),
          reasoningTokens: NON_NEGATIVE(Number(s.tokens_reasoning)),
          tools: toolBySession.get(s.id) || [],
          sessionId: `opencode:${s.id}`,
          projectLabel: sanitizeProjectLabel(s.directory, anonymous),
        });
      }
      return turns;
    } catch {
      // Fallback safely if SQLite is locked or Node < 22.5
    } finally {
      try {
        db?.close();
      } catch {
        // ignore close errors
      }
    }
  }

  // Fallback legacy JSON message directory
  const msgDir = path.join(homeDir, ".local", "share", "opencode", "storage", "message");
  const files = await walkFiles(msgDir, (_full, name) => name.endsWith(".json"), 3);
  for (const file of files) {
    try {
      const msg = JSON.parse(await fsp.readFile(file, "utf8"));
      const ts = parseTimestampMs(msg.time?.created);
      if (!ts || !msg.tokens) continue;
      turns.push({
        timestampMs: ts,
        agent: "opencode",
        model: msg.modelID || "opencode",
        inputTokens: NON_NEGATIVE(msg.tokens.input),
        cacheReadTokens: NON_NEGATIVE(msg.tokens.cache?.read),
        outputTokens: NON_NEGATIVE(msg.tokens.output),
        reasoningTokens: NON_NEGATIVE(msg.tokens.reasoning),
        tools: [],
        sessionId: `opencode:${msg.sessionID || path.basename(path.dirname(file))}`,
        projectLabel: "opencode",
      });
    } catch {
      // skip invalid file
    }
  }
  return turns;
}

async function collectGeminiCli(homeDir, anonymous) {
  const geminiTmp = path.join(process.env.GEMINI_CLI_HOME || path.join(homeDir, ".gemini"), "tmp");
  const files = await walkFiles(
    geminiTmp,
    (full, name) => full.includes(`${path.sep}chats${path.sep}`) && (name.endsWith(".json") || name.endsWith(".jsonl")),
    4
  );
  const turns = [];

  for (const file of files) {
    const projectHash = path.basename(path.dirname(path.dirname(file)));
    if (file.endsWith(".jsonl")) {
      await readLinesSafe(file, (row) => {
        const ts = parseTimestampMs(row.timestamp || row.createdAt);
        const tok = row.tokens || row.usageMetadata || {};
        const input = NON_NEGATIVE(tok.input || tok.promptTokenCount);
        const output = NON_NEGATIVE(tok.output || tok.candidatesTokenCount);
        const cached = NON_NEGATIVE(tok.cached || tok.cachedContentTokenCount);
        if (!ts || (input === 0 && output === 0 && cached === 0)) return;
        turns.push({
          timestampMs: ts,
          agent: "gemini",
          model: row.model || "gemini-cli",
          inputTokens: input,
          cacheReadTokens: cached,
          outputTokens: output,
          reasoningTokens: NON_NEGATIVE(tok.thoughts || tok.thoughtsTokenCount),
          tools: Array.isArray(row.toolCalls) ? row.toolCalls.map((t) => t?.name).filter(Boolean) : [],
          sessionId: `gemini:${path.basename(file, ".jsonl")}`,
          projectLabel: sanitizeProjectLabel(projectHash, anonymous),
        });
      });
    } else {
      try {
        const data = JSON.parse(await fsp.readFile(file, "utf8"));
        const messages = Array.isArray(data.messages) ? data.messages : [];
        for (const m of messages) {
          if (m.type !== "gemini" && m.role !== "model") continue;
          const ts = parseTimestampMs(m.timestamp || data.startTime);
          const tok = m.tokens || {};
          if (!ts) continue;
          turns.push({
            timestampMs: ts,
            agent: "gemini",
            model: m.model || "gemini-cli",
            inputTokens: NON_NEGATIVE(tok.input),
            cacheReadTokens: NON_NEGATIVE(tok.cached),
            outputTokens: NON_NEGATIVE(tok.output),
            reasoningTokens: NON_NEGATIVE(tok.thoughts),
            tools: Array.isArray(m.toolCalls) ? m.toolCalls.map((t) => t?.name).filter(Boolean) : [],
            sessionId: `gemini:${data.sessionId || path.basename(file, ".json")}`,
            projectLabel: sanitizeProjectLabel(projectHash, anonymous),
          });
        }
      } catch {
        // skip
      }
    }
  }
  return turns;
}

async function collectClineAndRoo(homeDir) {
  const dirs = [
    path.join(homeDir, ".cline", "data", "sessions"),
    path.join(homeDir, ".config", "Code", "User", "globalStorage", "saoudrizwan.claude-dev", "tasks"),
    path.join(homeDir, ".config", "Code", "User", "globalStorage", "rooveterinaryinc.roo-cline", "tasks"),
  ];
  const turns = [];
  for (const dir of dirs) {
    const files = await walkFiles(
      dir,
      (_full, name) => name.endsWith(".messages.json") || name === "api_conversation_history.json",
      3
    );
    for (const file of files) {
      let statMs = Date.now();
      try {
        statMs = (await fsp.stat(file)).mtimeMs;
      } catch {
        // fallback now
      }
      try {
        const parsed = JSON.parse(await fsp.readFile(file, "utf8"));
        const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.messages) ? parsed.messages : [];
        const sessionId = `cline:${path.basename(path.dirname(file))}`;
        for (const msg of arr) {
          if (msg.role !== "assistant") continue;
          const ts = parseTimestampMs(msg.ts || msg.timestamp) ?? statMs;
          const usage = msg.usage || {};
          turns.push({
            timestampMs: ts,
            agent: "cline",
            model: msg.model || "cline-agent",
            inputTokens: NON_NEGATIVE(usage.input_tokens || usage.inputTokens),
            cacheReadTokens: NON_NEGATIVE(usage.cache_read_input_tokens || usage.cacheReadTokens),
            outputTokens: NON_NEGATIVE(usage.output_tokens || usage.outputTokens),
            reasoningTokens: 0,
            tools: Array.isArray(msg.content)
              ? msg.content.filter((b) => b?.type === "tool_use" && b.name).map((b) => b.name)
              : [],
            sessionId,
            projectLabel: "cline",
          });
        }
      } catch {
        // skip
      }
    }
  }
  return turns;
}

async function collectCursor(homeDir, anonymous) {
  const projectsDir = path.join(homeDir, ".cursor", "projects");
  const files = await walkFiles(
    projectsDir,
    (full, name) => full.includes("agent-transcripts") && name.endsWith(".jsonl"),
    4
  );
  const turns = [];
  for (const file of files) {
    let statMs = Date.now();
    try {
      statMs = (await fsp.stat(file)).mtimeMs;
    } catch {
      // ignore
    }
    const projectLabel = sanitizeProjectLabel(path.basename(path.dirname(path.dirname(file))), anonymous);
    await readLinesSafe(file, (row) => {
      if (row.role !== "assistant") return;
      const ts = parseTimestampMs(row.timestamp) ?? statMs;
      const usage = row.usage || {};
      turns.push({
        timestampMs: ts,
        agent: "cursor",
        model: row.model || "cursor-agent",
        inputTokens: NON_NEGATIVE(usage.input_tokens),
        cacheReadTokens: NON_NEGATIVE(usage.cache_read_tokens),
        outputTokens: NON_NEGATIVE(usage.output_tokens),
        reasoningTokens: 0,
        tools: Array.isArray(row.toolCalls) ? row.toolCalls.map((t) => t?.name).filter(Boolean) : [],
        sessionId: `cursor:${path.basename(file, ".jsonl")}`,
        projectLabel,
      });
    });
  }
  return turns;
}

async function collectAider(homeDir, cwd) {
  const candidates = [path.join(homeDir, ".aider.chat.history.md")];
  if (cwd) candidates.push(path.join(cwd, ".aider.chat.history.md"));
  const turns = [];
  const seenFiles = new Set();

  for (const file of candidates) {
    if (seenFiles.has(file) || !fs.existsSync(file)) continue;
    seenFiles.add(file);
    try {
      const content = await fsp.readFile(file, "utf8");
      const matches = content.matchAll(/^# aider chat started at (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/gm);
      for (const m of matches) {
        const ts = parseTimestampMs(m[1].replace(" ", "T"));
        if (!ts) continue;
        turns.push({
          timestampMs: ts,
          agent: "aider",
          model: "aider-cli",
          inputTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 0,
          reasoningTokens: 0,
          tools: ["git_edit"],
          sessionId: `aider:${m[1]}`,
          projectLabel: path.basename(path.dirname(file)) || "aider",
        });
      }
    } catch {
      // skip
    }
  }
  return turns;
}

export function collectGitStats({ cwd = process.cwd(), sinceIso }) {
  try {
    const args = ["log", "--no-merges", "--format=%aI"];
    if (sinceIso) args.push(`--since=${sinceIso}`);
    const out = execFileSync("git", args, { cwd, timeout: 2500, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const lines = out.trim().split("\n").filter(Boolean);
    return { gitCommits: lines.length };
  } catch {
    return { gitCommits: 0 };
  }
}

export function detectUserName({ userName, cwd = process.cwd(), anonymous = false } = {}) {
  if (anonymous) return "Builder";
  if (typeof userName === "string" && userName.trim()) {
    return userName.trim().slice(0, 32);
  }
  try {
    const gitName = execFileSync("git", ["config", "user.name"], {
      cwd,
      timeout: 1000,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (gitName) return gitName.slice(0, 32);
  } catch {
    // ignore git config absence
  }
  try {
    const info = os.userInfo();
    if (info?.username) return info.username.slice(0, 32);
  } catch {
    // ignore os userInfo errors
  }
  return "Builder";
}

export async function collectAllTurns(options = {}) {
  const homeDir = options.homeDir || os.homedir();
  const cwd = options.cwd || process.cwd();
  const anonymous = Boolean(options.anonymous);
  const selected =
    Array.isArray(options.agents) && options.agents.length > 0
      ? new Set(options.agents.map((a) => a.trim().toLowerCase()))
      : null;

  const allow = (id) => !selected || selected.has(id);

  const collectors = [
    allow("agy") ? collectAgy(homeDir, anonymous) : [],
    allow("claude") ? collectClaude(homeDir, anonymous) : [],
    allow("codex") ? collectCodex(homeDir, anonymous) : [],
    allow("opencode") ? collectOpenCode(homeDir, anonymous) : [],
    allow("gemini") ? collectGeminiCli(homeDir, anonymous) : [],
    allow("cline") ? collectClineAndRoo(homeDir) : [],
    allow("cursor") ? collectCursor(homeDir, anonymous) : [],
    allow("aider") ? collectAider(homeDir, cwd) : [],
  ];

  const batches = await Promise.all(collectors);
  let allTurns = batches.flat();

  let sinceMs = null;
  let untilMs = null;
  let periodLabel = "All Time";

  if (typeof options.days === "number" && Number.isFinite(options.days) && options.days > 0) {
    sinceMs = Date.now() - options.days * 86_400_000;
    periodLabel = `Last ${options.days} Days`;
  } else if (typeof options.year === "number" && Number.isFinite(options.year)) {
    sinceMs = Date.UTC(options.year, 0, 1, 0, 0, 0);
    untilMs = Date.UTC(options.year + 1, 0, 1, 0, 0, 0);
    periodLabel = String(options.year);
  }

  if (sinceMs !== null) {
    allTurns = allTurns.filter((t) => t.timestampMs >= sinceMs && (untilMs === null || t.timestampMs < untilMs));
  }

  const detectedAgents = Array.from(new Set(allTurns.map((t) => t.agent))).sort();
  const { gitCommits } = collectGitStats({
    cwd,
    sinceIso: sinceMs !== null ? new Date(sinceMs).toISOString() : undefined,
  });
  const userName = detectUserName({ userName: options.userName, cwd, anonymous });

  return { turns: allTurns, detectedAgents, gitCommits, periodLabel, userName };
}
