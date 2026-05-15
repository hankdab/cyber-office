#!/usr/bin/env bash
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_common.sh"

ensure_project_root
ensure_dependencies

if [[ ! -f ".env" ]]; then
  warn ".env not found. Copy .env.example to .env when you need API/provider overrides."
fi

log "Starting Vite dev server. Default URL: http://127.0.0.1:5173"
npm run dev
