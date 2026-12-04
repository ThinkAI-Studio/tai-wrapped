import fsp from "node:fs/promises";
import path from "node:path";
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
        userName: { type: "string", description: "Optional founder/company name shown on 3D employee badges." },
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
      "Render a self-contained offline 6-slide Spotify-style interactive HTML story (default Light Electric Cobalt Blue & White with kinetic motion, theme switcher, and 1200x630 PNG poster export) to a local file.",
    inputSchema: {
      type: "object",
      properties: {
        year: { type: "integer" },
        days: { type: "integer" },
        agents: { type: "array", items: { type: "string" } },
        outputPath: { type: "string", description: "Target local HTML file path." },
        theme: {
          type: "string",
          enum: ["cobalt", "minimal", "obsidian", "emerald"],
          description: "Story color theme preset (default: cobalt — high-contrast Electric Blue & White).",
        },
        userName: { type: "string", description: "Optional founder/company name shown on the 3D employee badges." },
        anonymous: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
];

function sendMessage(msg, useContentLength) {
  const json = JSON.stringify(msg);
  if (useContentLength) {
    const byteLength = Buffer.byteLength(json, "utf8");
    process.stdout.write(`Content-Length: ${byteLength}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

function sendError(id, code, message, useContentLength) {
  sendMessage({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, useContentLength);
}

async function runWrappedQuery(args = {}) {
  const year = typeof args.year === "number" ? args.year : undefined;
  const days = typeof args.days === "number" ? args.days : undefined;
  const agents = Array.isArray(args.agents) ? args.agents.map(String) : undefined;
  const userName = typeof args.userName === "string" ? args.userName : undefined;
  const anonymous = Boolean(args.anonymous);

  const collected = await collectAllTurns({ year, days, agents, userName, anonymous });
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
    const theme = typeof args?.theme === "string" ? args.theme.trim().toLowerCase() : "cobalt";
    await fsp.mkdir(path.dirname(outPath), { recursive: true });
    await fsp.writeFile(outPath, renderWrappedHtml(s, { theme }), "utf8");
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

export function startMcpServer({ version = "0.3.0" } = {}) {
  let buffer = Buffer.alloc(0);
  let preferContentLength = false;
  let stdinEnded = false;
  const inFlight = new Set();

  function maybeExitOnDrain() {
    if (stdinEnded && inFlight.size === 0) {
      // Wait one tick so stdout buffers flush completely on piped exits.
      setImmediate(() => process.exit(0));
    }
  }

  async function dispatchPayload(rawJson, useContentLength) {
    let req;
    try {
      req = JSON.parse(rawJson);
    } catch {
      sendError(null, -32700, "Parse error", useContentLength);
      return;
    }

    if (!req || typeof req !== "object") {
      sendError(null, -32600, "Invalid Request", useContentLength);
      return;
    }

    const { id, method, params } = req;
    if (id === undefined || (typeof method === "string" && method.startsWith("notifications/"))) {
      return;
    }

    try {
      if (method === "initialize") {
        const protocolVersion =
          typeof params?.protocolVersion === "string" ? params.protocolVersion : "2024-11-05";
        sendMessage(
          {
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion,
              capabilities: { tools: {} },
              serverInfo: { name: "tai-wrapped", version },
            },
          },
          useContentLength
        );
        return;
      }

      if (method === "ping") {
        sendMessage({ jsonrpc: "2.0", id, result: {} }, useContentLength);
        return;
      }

      if (method === "tools/list") {
        sendMessage({ jsonrpc: "2.0", id, result: { tools: TOOLS } }, useContentLength);
        return;
      }

      if (method === "resources/list") {
        sendMessage({ jsonrpc: "2.0", id, result: { resources: [] } }, useContentLength);
        return;
      }

      if (method === "prompts/list") {
        sendMessage({ jsonrpc: "2.0", id, result: { prompts: [] } }, useContentLength);
        return;
      }

      if (method === "tools/call") {
        const result = await handleToolCall(params?.name, params?.arguments || {});
        sendMessage({ jsonrpc: "2.0", id, result }, useContentLength);
        return;
      }

      sendError(id, -32601, `Method not found: ${method}`, useContentLength);
    } catch (err) {
      sendError(id, -32603, err instanceof Error ? err.message : "Internal error", useContentLength);
    }
  }

  function scheduleDispatch(rawJson, useContentLength) {
    const task = dispatchPayload(rawJson, useContentLength).finally(() => {
      inFlight.delete(task);
      maybeExitOnDrain();
    });
    inFlight.add(task);
  }

  function drainBuffer() {
    while (buffer.length > 0) {
      // Skip leading ASCII whitespace/newlines between messages
      let offset = 0;
      while (
        offset < buffer.length &&
        (buffer[offset] === 0x20 || buffer[offset] === 0x09 || buffer[offset] === 0x0d || buffer[offset] === 0x0a)
      ) {
        offset++;
      }
      if (offset > 0) {
        buffer = buffer.subarray(offset);
      }
      if (buffer.length === 0) break;

      const head = buffer.subarray(0, Math.min(buffer.length, 32)).toString("ascii");
      if (/^Content-Length:/i.test(head)) {
        const crlfSep = buffer.indexOf("\r\n\r\n");
        const lfSep = buffer.indexOf("\n\n");
        let sepIndex = -1;
        let sepLen = 0;
        if (crlfSep !== -1 && (lfSep === -1 || crlfSep < lfSep)) {
          sepIndex = crlfSep;
          sepLen = 4;
        } else if (lfSep !== -1) {
          sepIndex = lfSep;
          sepLen = 2;
        }
        if (sepIndex === -1) break;

        const headerText = buffer.subarray(0, sepIndex).toString("ascii");
        const match = /Content-Length:\s*(\d+)/i.exec(headerText);
        if (!match) {
          buffer = buffer.subarray(sepIndex + sepLen);
          continue;
        }
        const contentLength = Number(match[1]);
        const totalNeeded = sepIndex + sepLen + contentLength;
        if (buffer.length < totalNeeded) break;

        preferContentLength = true;
        const body = buffer.subarray(sepIndex + sepLen, totalNeeded).toString("utf8");
        buffer = buffer.subarray(totalNeeded);
        scheduleDispatch(body, true);
        continue;
      }

      // Newline-delimited JSON mode
      const nlIndex = buffer.indexOf("\n");
      if (nlIndex === -1) break;
      const line = buffer.subarray(0, nlIndex).toString("utf8").trim();
      buffer = buffer.subarray(nlIndex + 1);
      if (line) {
        scheduleDispatch(line, preferContentLength);
      }
    }
  }

  process.stdin.on("data", (chunk) => {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
    buffer = Buffer.concat([buffer, buf]);
    drainBuffer();
  });

  process.stdin.on("end", () => {
    const trailing = buffer.toString("utf8").trim();
    if (trailing && !/^Content-Length:/i.test(trailing)) {
      buffer = Buffer.alloc(0);
      scheduleDispatch(trailing, preferContentLength);
    }
    stdinEnded = true;
    maybeExitOnDrain();
  });

  process.stdin.resume();
}
