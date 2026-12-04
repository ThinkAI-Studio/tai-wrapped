#!/usr/bin/env node

import fsp from "node:fs/promises";
import path from "node:path";
import { collectAllTurns } from "../src/adapters.mjs";
import { computeWrappedSummary, formatTerminalSummary } from "../src/metrics.mjs";
import { renderWrappedHtml, VALID_THEMES } from "../src/render-html.mjs";
import { startMcpServer } from "../src/mcp.mjs";

const VERSION = "0.3.0";

function printHelp() {
  process.stdout.write(`tai-wrapped v${VERSION} — Local-first Spotify Wrapped CLI & MCP for AI coding agents

Usage:
  tai-wrapped [options]        Analyze local agent logs & print wrapped report
  tai-wrapped mcp              Start MCP stdio server for Claude, Codex, AGY, Cursor

Options:
  --year <YYYY>                Filter to calendar year (default: current year ${new Date().getFullYear()})
  --days <N>                   Rolling N-day window (overrides --year)
  --agents <a,b>               Comma-separated agents (agy,claude,codex,opencode,gemini,cline,cursor,aider)
  --html <path>                Write standalone 6-slide HTML story + PNG poster exporter
  --theme <name>               Story theme preset (cobalt [default], minimal, obsidian, emerald)
  --user <name>                Company / founder name printed on the 3D employee badges
  --json                       Print redacted JSON summary only
  --anonymous                  Hash workspace/project labels
  --version                    Show version
  -h, --help                   Show this help
`);
}

function parseArgs(argv) {
  const opts = {
    mode: "cli",
    year: new Date().getFullYear(),
    days: undefined,
    agents: undefined,
    htmlPath: undefined,
    theme: "cobalt",
    userName: undefined,
    json: false,
    anonymous: false,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "mcp" || a === "--mcp") {
      opts.mode = "mcp";
    } else if (a === "-h" || a === "--help") {
      opts.help = true;
    } else if (a === "--version" || a === "-v") {
      opts.version = true;
    } else if (a === "--json") {
      opts.json = true;
    } else if (a === "--anonymous") {
      opts.anonymous = true;
    } else if (a === "--year" && argv[i + 1]) {
      const y = Number(argv[++i]);
      if (Number.isInteger(y) && y >= 2020) opts.year = y;
    } else if (a === "--days" && argv[i + 1]) {
      const d = Number(argv[++i]);
      if (Number.isInteger(d) && d > 0) opts.days = d;
    } else if (a === "--agents" && argv[i + 1]) {
      opts.agents = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    } else if (a === "--html" && argv[i + 1]) {
      opts.htmlPath = argv[++i];
    } else if (a === "--theme" && argv[i + 1]) {
      const candidate = argv[++i].trim().toLowerCase();
      if (VALID_THEMES.includes(candidate)) opts.theme = candidate;
    } else if (a === "--user" && argv[i + 1]) {
      opts.userName = argv[++i];
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.version) {
    process.stdout.write(`tai-wrapped v${VERSION}\n`);
    return;
  }
  if (opts.help) {
    printHelp();
    return;
  }
  if (opts.mode === "mcp") {
    startMcpServer({ version: VERSION });
    return;
  }

  const collected = await collectAllTurns({
    year: opts.days ? undefined : opts.year,
    days: opts.days,
    agents: opts.agents,
    userName: opts.userName,
    anonymous: opts.anonymous,
  });
  const summary = computeWrappedSummary(collected.turns, collected);

  if (opts.htmlPath) {
    const out = path.resolve(opts.htmlPath);
    await fsp.mkdir(path.dirname(out), { recursive: true });
    await fsp.writeFile(out, renderWrappedHtml(summary, { theme: opts.theme }), "utf8");
    if (!opts.json) {
      process.stdout.write(`Saved interactive HTML story -> ${out}\n`);
    }
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  } else {
    process.stdout.write(`${formatTerminalSummary(summary)}\n`);
  }
}

main().catch((err) => {
  process.stderr.write(`tai-wrapped error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
