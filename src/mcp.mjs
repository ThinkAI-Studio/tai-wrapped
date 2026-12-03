import fsp from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import { collectAllTurns } from "./adapters.mjs";
import { computeWrappedSummary } from "./metrics.mjs";
import { renderWrappedHtml } from "./render-html.mjs";

const TOOLS = [
  {
    name: "get_wrapped_summary",
    description:
      "Compute redacted Spotify-Wrapped style year/period engineering summary across local AI coding agent logs (AGY, Claude Code, Codex, OpenCode, Gemini CLI, Cline, Cursor, Aider). Zero raw prompts leave disk.",
    inputSchema: {
      type: "object",
      properties: {
        year: { type: "integer", description: "Filter stats to calendar year (e.g. 2026)." },
        days: { type: "integer", description: "Rolling window in days (overrides year)." },
        agents: {
          type: "array",
          items: { type: "string" },
          description: "Subset of agents: agy, claude, codex, opencode, gemini, cline, cursor, aider",
        },
        anonymous: { type: "boolean", description: "Hash project labels for privacy." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_tool_dna",
    description:
      "Return top autonomous tool invocations, hourly coding rhythm, peak hour, and agent usage distribution across local agent logs.",
    inputSchema: {
      type: "object",
      properties: {
        year: { type: "integer" },
        days: { type: "integer" },
        agents: { type: "array", items: { type: "string" } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "export_wrapped_story",
    description:
      "Render a self-contained offline 6-slide interactive HTML story (Dark/Light mode + PNG poster export) to a local file.",
    inputSchema: {
      type: "object",
      properties: {
        year: { type: "integer" },
        days: { type: "integer" },
        agents: { type: "array", items: { type: "string" } },
        outputPath: { type: "string", description: "Target local HTML file path." },
        anonymous: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
];

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function sendError(id, code, message) {
  send({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
}

async function runWrappedQuery(args = {}) {
  const year = typeof args.year === "number" ? args.year : undefined;
  const days = typeof args.days === "number" ? args.days : undefined;
  const agents = Array.isArray(args.agents) ? args.agents.map(String) : undefined;
  const anonymous = Boolean(args.anonymous);

  const collected = await collectAllTurns({ year, days, agents, anonymous });
  return computeWrappedSummary(collected.turns, collected);
}

async function handleToolCall(name, args) {
  if (name === "get_wrapped_summary") {
    const summary = await runWrappedQuery(args);
    return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
  }
  if (name === "get_tool_dna") {
    const s = await runWrappedQuery(args);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              periodLabel: s.periodLabel,
              chronotype: s.chronotype,
              peakHour: s.peakHour,
              totalToolCalls: s.totalToolCalls,
              topTools: s.topTools,
              agentBreakdown: s.agentBreakdown,
            },
            null,
            2
          ),
        },
      ],
    };
  }
  if (name === "export_wrapped_story") {
    const s = await runWrappedQuery(args);
    const outPath = path.resolve(
      typeof args?.outputPath === "string" && args.outputPath.trim()
        ? args.outputPath.trim()
        : `tai-wrapped-${s.periodLabel.replace(/[^a-zA-Z0-9_-]+/g, "-")}.html`
    );
    await fsp.mkdir(path.dirname(outPath), { recursive: true });
    await fsp.writeFile(outPath, renderWrappedHtml(s), "utf8");
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              savedPath: outPath,
              periodLabel: s.periodLabel,
              archetype: s.archetype,
              totalSessions: s.totalSessions,
              totalTokens: s.tokenTotals.total,
              cacheHitRatioPct: s.tokenTotals.cacheHitRatioPct,
            },
            null,
            2
          ),
        },
      ],
    };
  }
  throw new Error(`Unknown tool: ${name}`);
}

export function startMcpServer({ version = "0.1.0" } = {}) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let req;
    try {
      req = JSON.parse(trimmed);
    } catch {
      sendError(null, -32700, "Parse error");
      return;
    }

    const { id, method, params } = req;
    if (method === "notifications/initialized" || id === undefined) {
      return;
    }

    try {
      if (method === "initialize") {
        const protocolVersion =
          typeof params?.protocolVersion === "string" ? params.protocolVersion : "2024-11-05";
        send({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion,
            capabilities: { tools: {} },
            serverInfo: { name: "tai-wrapped", version },
          },
        });
        return;
      }

      if (method === "ping") {
        send({ jsonrpc: "2.0", id, result: {} });
        return;
      }

      if (method === "tools/list") {
        send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
        return;
      }

      if (method === "tools/call") {
        const result = await handleToolCall(params?.name, params?.arguments || {});
        send({ jsonrpc: "2.0", id, result });
        return;
      }

      sendError(id, -32601, `Method not found: ${method}`);
    } catch (err) {
      sendError(id, -32603, err instanceof Error ? err.message : "Internal error");
    }
  });
}
