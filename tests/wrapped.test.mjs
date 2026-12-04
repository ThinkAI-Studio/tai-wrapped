import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { collectAllTurns } from "../src/adapters.mjs";
import { computeWrappedSummary } from "../src/metrics.mjs";
import { renderWrappedHtml } from "../src/render-html.mjs";

async function createFixtureHome() {
  const root = await fsp.mkdtemp(path.join(os.tmpdir(), "tai-wrapped-test-"));

  // 1. AGY transcript
  const agyDir = path.join(root, ".gemini", "antigravity-cli", "brain", "conv-1", ".system_generated", "logs");
  await fsp.mkdir(agyDir, { recursive: true });
  await fsp.writeFile(
    path.join(agyDir, "transcript.jsonl"),
    [
      JSON.stringify({
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        created_at: "2026-04-10T10:15:00Z",
        model: "gemini-4-neon-high",
        input_tokens: 1000,
        cache_read_tokens: 4000,
        output_tokens: 250,
        tool_calls: [{ name: "read_file" }, { name: "run_command" }],
      }),
    ].join("\n") + "\n"
  );

  // 2. Claude Code JSONL (including duplicate message.id chunk to verify dedup)
  const claudeDir = path.join(root, ".claude", "projects", "-home-dev-app");
  await fsp.mkdir(claudeDir, { recursive: true });
  const claudeMsg = {
    type: "assistant",
    sessionId: "cl-sess-1",
    timestamp: "2026-04-11T10:00:00Z",
    message: {
      id: "msg_dup_1",
      model: "claude-sonnet-4-5",
      usage: { input_tokens: 500, cache_read_input_tokens: 2500, output_tokens: 150 },
      content: [{ type: "tool_use", name: "Bash" }],
    },
  };
  await fsp.writeFile(
    path.join(claudeDir, "sess.jsonl"),
    [JSON.stringify(claudeMsg), JSON.stringify(claudeMsg)].join("\n") + "\n"
  );

  // 3. Codex CLI JSONL (verifies delta last_token_usage + duplicate suppression)
  const codexDir = path.join(root, ".codex", "sessions", "2026", "04", "12");
  await fsp.mkdir(codexDir, { recursive: true });
  await fsp.writeFile(
    path.join(codexDir, "rollout-1.jsonl"),
    [
      JSON.stringify({ type: "session_meta", payload: { session_id: "cx-1", cwd: "/tmp/secret-repo", model: "gpt-5-codex" } }),
      JSON.stringify({ type: "response_item", payload: { type: "function_call", name: "exec_command" } }),
      JSON.stringify({
        timestamp: "2026-04-12T08:00:00Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: {
            total_token_usage: { input_tokens: 1000, cached_input_tokens: 800, output_tokens: 100, total_tokens: 1100 },
            last_token_usage: { input_tokens: 1000, cached_input_tokens: 800, output_tokens: 100, total_tokens: 1100 },
          },
        },
      }),
    ].join("\n") + "\n"
  );

  // 4. Gemini CLI JSON
  const gemDir = path.join(root, ".gemini", "tmp", "hash123", "chats");
  await fsp.mkdir(gemDir, { recursive: true });
  await fsp.writeFile(
    path.join(gemDir, "chat.json"),
    JSON.stringify({
      sessionId: "gem-1",
      startTime: "2026-04-13T09:00:00Z",
      messages: [
        { type: "gemini", model: "gemini-2.5-pro", tokens: { input: 300, cached: 600, output: 120 }, toolCalls: [{ name: "search" }] },
      ],
    })
  );

  // 5. Cline, Cursor, Aider fixtures
  const clineDir = path.join(root, ".cline", "data", "sessions", "task-1");
  await fsp.mkdir(clineDir, { recursive: true });
  await fsp.writeFile(
    path.join(clineDir, "task-1.messages.json"),
    JSON.stringify([{ role: "assistant", ts: "2026-04-14T10:00:00Z", model: "claude-cline", usage: { input_tokens: 200, output_tokens: 50 } }])
  );

  const cursorDir = path.join(root, ".cursor", "projects", "demo", "agent-transcripts");
  await fsp.mkdir(cursorDir, { recursive: true });
  await fsp.writeFile(
    path.join(cursorDir, "t1.jsonl"),
    JSON.stringify({ role: "assistant", timestamp: "2026-04-15T11:00:00Z", model: "cursor-fast", usage: { input_tokens: 100, output_tokens: 40 } }) + "\n"
  );

  await fsp.writeFile(
    path.join(root, ".aider.chat.history.md"),
    "# aider chat started at 2026-04-16 12:00:00\n"
  );

  return root;
}

test("collectAllTurns aggregates 7+ file-based agents accurately without double counting", async () => {
  const home = await createFixtureHome();
  try {
    const res = await collectAllTurns({ homeDir: home, year: 2026, anonymous: true, cwd: home });
    assert.equal(res.turns.length, 7);
    assert.equal(res.userName, "Builder");
    assert.deepEqual(res.detectedAgents, ["agy", "aider", "claude", "cline", "codex", "cursor", "gemini"]);
    assert.ok(res.turns.every((t) => !t.projectLabel.includes("secret-repo")));

    const summary = computeWrappedSummary(res.turns, res);
    assert.equal(summary.totalSessions, 7);
    assert.equal(summary.totalTurns, 7);
    assert.equal(summary.activeDays, 7);
    assert.equal(summary.longestStreak, 7);
    assert.equal(summary.tokenTotals.cacheRead, 7900);
    assert.equal(summary.archetype, "Cache Whisperer");
    assert.ok(summary.bestEmployee.length > 0);

    const customNamedSummary = computeWrappedSummary(res.turns, { ...res, userName: "Minh" });
    const html = renderWrappedHtml(customNamedSummary);
    assert.ok(html.includes('data-theme="cobalt"'));
    assert.ok(html.includes('data-device="desktop"'));
    assert.ok(html.includes('data-set-device="mobile"'));
    assert.ok(html.includes(">Desktop</button>"));
    assert.ok(html.includes(">Mobile</button>"));
    assert.ok(html.includes("NEO-RUSTIC · HANDMADE EDITION"));
    assert.ok(html.includes("F4EDE4"));
    assert.ok(!html.includes("GUMROAD"));
    assert.ok(!html.includes("iPhone 18 Pro Max"));
    assert.ok(html.includes("NO 00001") && html.includes("NO 00002"));
    assert.ok(html.includes("MINH"));
    assert.ok(html.includes("#0052FF"));
    assert.ok(html.includes('data-set-theme="obsidian"'));
    assert.ok(html.includes('id="confetti-canvas"'));
    assert.ok(html.includes('data-count='));
    assert.ok(html.includes('data-slide="0"') && html.includes('data-slide="5"'));
    assert.ok(!html.includes("https://cdn."));
    assert.ok(!html.includes("<script src="));

    const customHtml = renderWrappedHtml(summary, { theme: "obsidian" });
    assert.ok(customHtml.includes('data-theme="obsidian"'));
  } finally {
    await fsp.rm(home, { recursive: true, force: true });
  }
});

test("MCP stdio server completes initialize, tools/list, and get_wrapped_summary", async () => {
  const home = await createFixtureHome();
  try {
    const binPath = path.resolve("./bin/tai-wrapped.mjs");
    const child = spawn(process.execPath, [binPath, "mcp"], {
      env: { ...process.env, HOME: home, GEMINI_CLI_HOME: path.join(home, ".gemini") },
      stdio: ["pipe", "pipe", "pipe"],
    });

    const responses = [];
    let buffer = "";
    const donePromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for MCP responses (got ${responses.length})`)), 5000);
      child.stdout.on("data", (chunk) => {
        buffer += chunk.toString();
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const l of lines) {
          if (l.trim()) {
            responses.push(JSON.parse(l));
          }
        }
        if (responses.length >= 3) {
          clearTimeout(timer);
          resolve();
        }
      });
    });

    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } }) + "\n");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_wrapped_summary", arguments: { year: 2026 } } }) + "\n");

    await donePromise;
    child.stdin.end();
    child.kill();

    const byId = new Map(responses.map((r) => [r.id, r]));
    assert.equal(byId.get(1).result.serverInfo.name, "tai-wrapped");
    assert.equal(byId.get(2).result.tools.length, 3);
    const payload = JSON.parse(byId.get(3).result.content[0].text);
    assert.equal(payload.totalSessions, 7);
    assert.equal(payload.totalTurns, 7);
  } finally {
    await fsp.rm(home, { recursive: true, force: true });
  }
});

test("MCP stdio server supports --mcp alias, Content-Length framing, resources/prompts lists, and EOF flush", async () => {
  const home = await createFixtureHome();
  try {
    const binPath = path.resolve("./bin/tai-wrapped.mjs");

    // 1. Content-Length framed round-trip with --mcp
    const clResult = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [binPath, "--mcp"], {
        env: { ...process.env, HOME: home, GEMINI_CLI_HOME: path.join(home, ".gemini") },
        stdio: ["pipe", "pipe", "pipe"],
      });
      const outChunks = [];
      const errChunks = [];
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("Timed out in Content-Length MCP test"));
      }, 5000);

      child.stdout.on("data", (c) => outChunks.push(c));
      child.stderr.on("data", (c) => errChunks.push(c));
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({
          code,
          stdout: Buffer.concat(outChunks).toString("utf8"),
          stderr: Buffer.concat(errChunks).toString("utf8"),
        });
      });

      const msgs = [
        { jsonrpc: "2.0", id: 10, method: "initialize", params: { protocolVersion: "2024-11-05" } },
        { jsonrpc: "2.0", id: 11, method: "resources/list", params: {} },
        { jsonrpc: "2.0", id: 12, method: "prompts/list", params: {} },
        { jsonrpc: "2.0", id: 13, method: "tools/list", params: {} },
      ];
      for (const m of msgs) {
        const s = JSON.stringify(m);
        child.stdin.write(`Content-Length: ${Buffer.byteLength(s, "utf8")}\r\n\r\n${s}`);
      }
      child.stdin.end();
    });

    assert.equal(clResult.code, 0);
    assert.equal(clResult.stderr, "");
    const decoded = [];
    let rest = clResult.stdout;
    while (rest.length > 0) {
      const sep = rest.indexOf("\r\n\r\n");
      assert.notEqual(sep, -1, `Expected Content-Length header in: ${rest}`);
      const lenMatch = /Content-Length:\s*(\d+)/i.exec(rest.slice(0, sep));
      assert.ok(lenMatch);
      const byteLen = Number(lenMatch[1]);
      const bodyStart = sep + 4;
      const buf = Buffer.from(rest.slice(bodyStart), "utf8");
      decoded.push(JSON.parse(buf.subarray(0, byteLen).toString("utf8")));
      rest = buf.subarray(byteLen).toString("utf8");
    }
    const byId = new Map(decoded.map((r) => [r.id, r]));
    assert.equal(byId.get(10).result.serverInfo.version, "0.3.0");
    assert.deepEqual(byId.get(11).result.resources, []);
    assert.deepEqual(byId.get(12).result.prompts, []);
    assert.equal(byId.get(13).result.tools.length, 3);

    // 2. Piped single-shot NDJSON tools/call flushes completely before exit on EOF
    const pipedResult = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [binPath, "mcp"], {
        env: { ...process.env, HOME: home, GEMINI_CLI_HOME: path.join(home, ".gemini") },
        stdio: ["pipe", "pipe", "pipe"],
      });
      let stdout = "";
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("Timed out waiting for EOF flush on tools/call"));
      }, 5000);
      child.stdout.on("data", (c) => {
        stdout += c.toString("utf8");
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ code, stdout });
      });

      child.stdin.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 99,
          method: "tools/call",
          params: { name: "get_wrapped_summary", arguments: { year: 2026 } },
        }) + "\n"
      );
    });

    assert.equal(pipedResult.code, 0);
    const callResp = JSON.parse(pipedResult.stdout.trim());
    assert.equal(callResp.id, 99);
    const summary = JSON.parse(callResp.result.content[0].text);
    assert.equal(summary.totalTurns, 7);

    // 3. MCP export_wrapped_story renders high-contrast Light Cobalt HTML story
    const outHtml = path.join(home, "wrapped-export.html");
    const exportResult = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [binPath, "mcp"], {
        env: { ...process.env, HOME: home, GEMINI_CLI_HOME: path.join(home, ".gemini") },
        stdio: ["pipe", "pipe", "pipe"],
      });
      let stdout = "";
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("Timed out waiting for export_wrapped_story"));
      }, 5000);
      child.stdout.on("data", (c) => {
        stdout += c.toString("utf8");
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ code, stdout });
      });

      child.stdin.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 100,
          method: "tools/call",
          params: { name: "export_wrapped_story", arguments: { year: 2026, outputPath: outHtml, theme: "cobalt" } },
        }) + "\n"
      );
    });
    assert.equal(exportResult.code, 0);
    const exportedHtml = fs.readFileSync(outHtml, "utf8");
    assert.ok(exportedHtml.includes('data-theme="cobalt"'));
    assert.ok(exportedHtml.includes('id="confetti-canvas"'));
  } finally {
    await fsp.rm(home, { recursive: true, force: true });
  }
});
