#!/usr/bin/env bash
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_common.sh"

ensure_project_root
ensure_dependencies

if [[ -f ".env" ]]; then
  log "Using .env values for Vite build-time variables."
else
  warn ".env not found; building with default demo configuration."
fi

log "Running production build."
npm run build

[[ -f "dist/index.html" ]] || die "Build finished but dist/index.html is missing."
log "Build complete: dist/"
