# tai-wrapped

> **Local-first Spotify Wrapped CLI, MCP server, and offline 6-slide Story generator for AI coding agents.**

Zero external runtime dependencies (`"dependencies": {}`), 100% offline JSONL/SQLite parsing, zero raw prompt leaks.

## Supported Agent CLIs (8 Adapters)

| Agent | Local Telemetry Source |
| :--- | :--- |
| **Antigravity (`agy`)** | `~/.gemini/antigravity-cli/brain/*/transcript.jsonl` |
| **Claude Code** | `~/.claude/projects/**/*.jsonl` (deduplicated by `message.id`) |
| **OpenAI Codex CLI** | `~/.codex/sessions/**/*.jsonl` (`last_token_usage` deltas) |
| **OpenCode** | `~/.local/share/opencode/opencode.db` (read-only `node:sqlite`) |
| **Gemini CLI** | `~/.gemini/tmp/*/chats/*.{json,jsonl}` |
| **Cline & Roo Code** | `~/.cline/data/sessions/*/*.messages.json` + VS Code globalStorage |
| **Cursor Agent** | `~/.cursor/projects/*/agent-transcripts/*.jsonl` |
| **Aider** | `~/.aider.chat.history.md` & `<cwd>/.aider.chat.history.md` |

## Zero-Install Quick Start

Run directly via `npx` (Node.js >= 20, read-only):

```bash
npx -y github:ThinkAI-Studio/tai-wrapped --year 2026 --html ./tai-wrapped-2026.html
```

Or paste the ready-to-run **Agent Prompt** from [thinkai.id.vn/wrapped](https://thinkai.id.vn/wrapped) straight into Claude Code, Codex, Antigravity, OpenCode, or Cursor.

## MCP Server Configuration (`stdio`)

Register once in your agent MCP settings:

```json
{
  "mcpServers": {
    "tai-wrapped": {
      "command": "npx",
      "args": ["-y", "github:ThinkAI-Studio/tai-wrapped", "mcp"]
    }
  }
}
```

Tools exposed:
- `get_wrapped_summary` — Redacted aggregate metrics (tokens, cache hit rate, streaks, chronotype, archetype)
- `get_tool_dna` — Top autonomous tool calls & hourly distribution
- `export_wrapped_story` — Self-contained 6-slide HTML Story + client-side 1200x630 PNG poster exporter

## License

MIT © ThinkAI Studio
