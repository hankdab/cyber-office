#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${PROJECT_ROOT}"

log() {
  printf '[deploy] %s\n' "$*"
}

warn() {
  printf '[deploy][warn] %s\n' "$*" >&2
}

die() {
  printf '[deploy][error] %s\n' "$*" >&2
  exit 1
}

require_cmd() {
  local cmd="$1"
  command -v "${cmd}" >/dev/null 2>&1 || die "Missing required command: ${cmd}"
}

ensure_project_root() {
  [[ -f "package.json" ]] || die "Run this script from the project root or keep it inside scripts/."
  [[ -f "vite.config.ts" ]] || die "vite.config.ts was not found; this script expects the Vite frontend project."
}

ensure_node_tools() {
  require_cmd node
  require_cmd npm
  local node_major
  node_major="$(node -p "process.versions.node.split('.')[0]")"
  if (( node_major < 20 )); then
    die "Node.js 20+ is required. Current version: $(node -v)"
  fi
}

ensure_dependencies() {
  ensure_node_tools
  if [[ ! -d "node_modules" ]]; then
    log "node_modules not found; installing dependencies with npm ci."
    npm ci
  fi
}

ensure_dist() {
  if [[ ! -f "dist/index.html" ]]; then
    warn "dist/index.html not found; running a production build first."
    "${SCRIPT_DIR}/build.sh"
  fi
}
