#!/usr/bin/env bash
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_common.sh"

ensure_project_root
ensure_dependencies
ensure_dist

log "Starting local production preview. Default URL: http://127.0.0.1:4173"
npm run preview
