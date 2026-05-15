#!/usr/bin/env bash
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_common.sh"

usage() {
  cat <<'USAGE'
Usage:
  scripts/deploy-static.sh /absolute/or/relative/target/path

Builds the Vite frontend if needed and copies dist/ into the target directory.
The target should be the web root served by Nginx, Caddy, Apache, or an object
storage sync mount.
USAGE
}

TARGET_DIR="${1:-}"
if [[ -z "${TARGET_DIR}" || "${TARGET_DIR}" == "-h" || "${TARGET_DIR}" == "--help" ]]; then
  usage
  [[ -n "${TARGET_DIR}" ]] && exit 0
  exit 1
fi

ensure_project_root
ensure_dependencies
ensure_dist

mkdir -p "${TARGET_DIR}"

if command -v rsync >/dev/null 2>&1; then
  log "Syncing dist/ to ${TARGET_DIR} with rsync."
  rsync -a --delete "dist/" "${TARGET_DIR%/}/"
else
  warn "rsync not found; using cp without deleting stale target files."
  cp -R dist/. "${TARGET_DIR%/}/"
fi

log "Static deployment files are ready at ${TARGET_DIR}."
