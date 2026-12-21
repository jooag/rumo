#!/usr/bin/env bash
# Deploys one commit on the VPS. Run as the `deploy` user from /opt/rumo:
#   scripts/deploy.sh <git-sha>
# Called by .github/workflows/deploy.yml over SSH (through WireGuard), or by hand.
#
# Steps: fetch → checkout sha → build images tagged with the sha → migrate → translations →
# swap the app container → wait for /api/v1/health → on failure roll back to
# the last good tag. Postgres/Redis containers are left running throughout.
set -euo pipefail

SHA="${1:?usage: deploy.sh <git-sha>}"
cd "$(dirname "$0")/.."

COMPOSE=(docker compose -f compose.prod.yaml)
HEALTH_URL="http://127.0.0.1:3000/api/v1/health"
LAST_GOOD_FILE=".deploy/last-good"
mkdir -p .deploy

log() { printf '\n[deploy %s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }

wait_healthy() {
  for _ in $(seq 1 60); do
    if curl -fsS --max-time 3 "$HEALTH_URL" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  return 1
}

log "fetching $SHA"
git fetch --quiet origin
git checkout --quiet --detach "$SHA"
TAG="$(git rev-parse --short=12 HEAD)"
export APP_TAG="$TAG"

log "building images (tag $TAG)"
"${COMPOSE[@]}" --profile tools build app migrate

log "ensuring db/redis are up"
"${COMPOSE[@]}" up -d db redis

log "running migrations"
"${COMPOSE[@]}" --profile tools run --rm migrate

log "applying content translations (non-destructive)"
"${COMPOSE[@]}" --profile tools run --rm migrate npx tsx scripts/apply-translations.ts

log "starting app $TAG"
"${COMPOSE[@]}" up -d --no-deps app

if wait_healthy; then
  echo "$TAG" >"$LAST_GOOD_FILE"
  # Point :latest at the live version, so manual commands without APP_TAG
  # (e.g. `--profile tools run --rm seed`) use the deployed images.
  docker tag "rumo:$TAG" rumo:latest
  docker tag "rumo-tools:$TAG" rumo-tools:latest
  log "healthy — $TAG is live"
  # Keep the current and previous app images; drop older ones.
  docker image ls rumo --format '{{.Tag}}' | grep -vE "^($TAG|latest)$" \
    | tail -n +2 | xargs -r -I{} docker image rm "rumo:{}" >/dev/null 2>&1 || true
  docker image prune -f >/dev/null 2>&1 || true
  exit 0
fi

log "health check FAILED for $TAG"
"${COMPOSE[@]}" logs --tail 80 app || true
if [[ -s "$LAST_GOOD_FILE" ]] && [[ "$(cat "$LAST_GOOD_FILE")" != "$TAG" ]]; then
  PREV="$(cat "$LAST_GOOD_FILE")"
  log "rolling back to $PREV"
  APP_TAG="$PREV" "${COMPOSE[@]}" up -d --no-deps app
  wait_healthy && log "rollback healthy ($PREV)" || log "rollback ALSO unhealthy — manual action needed"
fi
exit 1
