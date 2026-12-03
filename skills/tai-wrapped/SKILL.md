---
name: tai-wrapped
description: Generate a local-first Spotify Wrapped engineering summary across Antigravity (agy), Claude Code, Codex, OpenCode, Gemini CLI, Cline, Cursor, and Aider without uploading raw prompts or secrets.
---

# TAI Wrapped Skill

Use this skill when the user asks to summarize their AI coding agent activity, year-in-review, token usage, cache efficiency, coding rhythm, or wants a Spotify Wrapped story from their local terminal/IDE agent logs.

## Privacy & Execution Contract

1. **Deterministic local aggregation first**: Never attempt to manually read or upload raw `.jsonl` conversation transcripts or `.env` secrets into model context.
2. **Preferred method**:
   - If the `tai-wrapped` MCP server is connected, call `get_wrapped_summary` (and optionally `export_wrapped_story` to save `./tai-wrapped-2026.html`).
   - Otherwise, run the zero-install CLI once locally:
     ```bash
     npx -y github:ThinkAI-Studio/tai-wrapped --year 2026 --html ./tai-wrapped-2026.html --json
     ```
3. **Present the Wrapped Story**:
   - Highlight detected agent CLIs, total sessions & turns, active days & longest streak, total tokens & prompt cache hit ratio (`estimatedCacheSavingsUsd`), peak coding hour / chronotype, top autonomous tools, and builder archetype.
   - Always point the user to the saved `./tai-wrapped-2026.html` file (works offline in Dark Obsidian / Light Paper and includes a 1-click `Download Poster PNG (1200x630)` button).
