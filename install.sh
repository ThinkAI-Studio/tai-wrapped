#!/usr/bin/env sh
set -eu

TARBALL_URL="https://codeload.github.com/ThinkAI-Studio/tai-wrapped/tar.gz/refs/heads/main"
INSTALL_DIR="${TAI_WRAPPED_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/tai-wrapped}"
BIN_DIR="${HOME}/.local/bin"

if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' "error: Node.js >= 20 is required to install tai-wrapped." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/tai-wrapped-install.XXXXXX")"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT INT TERM

ARCHIVE="$TMP_DIR/tai-wrapped.tar.gz"

if command -v curl >/dev/null 2>&1; then
  curl -fsSL --connect-timeout 8 --max-time 30 "$TARBALL_URL" -o "$ARCHIVE"
else
  node -e '
    const fs = require("node:fs");
    (async () => {
      const res = await fetch(process.argv[1]);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(process.argv[2], buf);
    })().catch((err) => {
      console.error(err);
      process.exit(1);
    });
  ' "$TARBALL_URL" "$ARCHIVE"
fi

EXTRACT_DIR="$TMP_DIR/src"
mkdir -p "$EXTRACT_DIR"
tar -xzf "$ARCHIVE" -C "$EXTRACT_DIR"

ROOT_SRC="$(find "$EXTRACT_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
if [ -z "$ROOT_SRC" ] || [ ! -f "$ROOT_SRC/bin/tai-wrapped.mjs" ]; then
  printf '%s\n' "error: downloaded archive did not contain bin/tai-wrapped.mjs" >&2
  exit 1
fi

mkdir -p "$(dirname "$INSTALL_DIR")" "$BIN_DIR"
rm -rf "$INSTALL_DIR"
mv "$ROOT_SRC" "$INSTALL_DIR"
chmod +x "$INSTALL_DIR/bin/tai-wrapped.mjs"

cat > "$BIN_DIR/tai-wrapped" << 'EOF'
#!/usr/bin/env sh
exec node "${TAI_WRAPPED_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/tai-wrapped}/bin/tai-wrapped.mjs" "$@"
EOF
chmod +x "$BIN_DIR/tai-wrapped"

VER="$(node "$INSTALL_DIR/bin/tai-wrapped.mjs" --version)"
printf 'Installed %s -> %s\n' "$VER" "$INSTALL_DIR"
printf 'Binary wrapper -> %s/tai-wrapped\n' "$BIN_DIR"
printf 'Offline CLI: node "%s/bin/tai-wrapped.mjs" --year 2026 --html ./tai-wrapped-2026.html --json\n' "$INSTALL_DIR"
printf 'MCP stdio config: command="node", args=["%s/bin/tai-wrapped.mjs", "mcp"]\n' "$INSTALL_DIR"
