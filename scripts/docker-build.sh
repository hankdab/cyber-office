#!/usr/bin/env bash
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_common.sh"

ensure_project_root
require_cmd docker

IMAGE_NAME="${IMAGE_NAME:-cyber-office-web:local}"
BUILD_ARGS=()

for key in \
  VITE_PUBLIC_API_BASE_URL \
  VITE_AI_PROVIDER \
  VITE_AI_BASE_URL \
  VITE_LOCAL_API_BASE_URL \
  VITE_APP_MODE; do
  value="${!key:-}"
  if [[ -n "${value}" ]]; then
    BUILD_ARGS+=(--build-arg "${key}=${value}")
  fi
done

log "Building Docker image: ${IMAGE_NAME}"
docker build "${BUILD_ARGS[@]}" -t "${IMAGE_NAME}" .

log "Docker image ready: ${IMAGE_NAME}"
