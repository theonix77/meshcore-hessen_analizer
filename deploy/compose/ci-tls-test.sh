#!/usr/bin/env bash
set -euo pipefail

# GitHub-hosted, throwaway runner ONLY. Never operate on user Docker volumes.
if [[ "${GITHUB_ACTIONS:-}" != "true" || ! "${GITHUB_RUN_ID:-}" =~ ^[0-9]+$ ||
      ! "${GITHUB_RUN_ATTEMPT:-}" =~ ^[0-9]+$ ]]; then
  echo "Nur auf einem dedizierten GitHub-Actions-Test-Runner ausführbar." >&2
  exit 1
fi
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
if [[ -e .local-compose-tls ]]; then
  echo "Vorhandenes TLS-Material: CI verweigert eine Überschreibung." >&2
  exit 1
fi

PROJECT="meshcore-ci-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
# Fail closed if an unexpected resource already uses this project identity.
if [[ -n "$(docker ps -aq --filter "label=com.docker.compose.project=$PROJECT")" ||
      -n "$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT")" ||
      -n "$(docker network ls -q --filter "label=com.docker.compose.project=$PROJECT")" ]]; then
  echo "Isoliertes Compose-Projekt existiert bereits. Keine Ressourcen überschreiben." >&2
  exit 1
fi

# The unique project, TLS files and schema are created exclusively by this job.
cleanup() {
  code=$?
  trap - EXIT
  docker compose -p "$PROJECT" down --volumes --remove-orphans >/dev/null 2>&1 || true
  rm -rf -- .local-compose-tls
  exit "$code"
}
trap cleanup EXIT

umask 077
export DB_PASSWORD="$(openssl rand -hex 32)"
export DB_ROOT_PASSWORD="$(openssl rand -hex 32)"
export ADMIN_OTP_SECRET="$(openssl rand -hex 32)"
# Vite and Playwright use 127.0.0.1, not localhost; the backend requires
# the precise browser Origin for WebSocket upgrades.
export ANALYZER_BROWSER_ORIGIN="http://127.0.0.1:5173"
bash deploy/compose/generate-tls.sh >/dev/null
openssl verify -CAfile .local-compose-tls/ca.crt -verify_hostname db \
  .local-compose-tls/server.crt >/dev/null

# Never weaken the regular frontend/backend CI checks.
docker compose -p "$PROJECT" config --quiet
docker compose -p "$PROJECT" up --build --detach --wait db backend
# The Docker port proxy can briefly reset an idempotent health GET even
# after the container healthcheck is green. Retry within a strict time box;
# a real failing health endpoint still fails the job.
curl --fail --silent --show-error --retry 12 --retry-connrefused --retry-all-errors \
  --retry-delay 2 --retry-max-time 35 --max-time 10 http://127.0.0.1:8081/api/health >/dev/null
docker compose -p "$PROJECT" --profile tls-test run --rm tls-test
# No API mocks: use a real Chromium UI through the Vite /api and /ws proxy
# to the still-running TLS-backed Go/MariaDB Compose service.
npx playwright test --config playwright.live-backend.config.ts
echo "Compose-TLS: realer Backendstart, geprüfter MariaDB-Cipher, Migrationen, Grants, Negativtests und Browser-REST/WebSocket-Datenweg erfolgreich."
