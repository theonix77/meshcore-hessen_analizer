#!/usr/bin/env bash
# One R1 Analyzer: independent Linux entry point for the existing PowerShell packager.
# No production installation, no change to main, no bypass of test gates.
set -Eeuo pipefail
cd "$(dirname "$0")/../.."
fail() { printf 'ABBRUCH: %s\n' "$*" >&2; exit 1; }
for tool in git node npm go pwsh sha256sum; do
  command -v "$tool" >/dev/null 2>&1 || fail "$tool fehlt. Keine Pakete gebaut."
done
[[ -d .git ]] || fail "Vollstaendiger Git-Checkout (.git) erforderlich, kein Quellcode-ZIP."
branch="$(git branch --show-current)"
case "$branch" in
  dev/modernisierung-mariadb-admin-20261019|assist/observer-complete-integration-20261028) ;;
  "")
    tag="$(git describe --tags --exact-match HEAD 2>/dev/null || true)"
    [[ "$tag" =~ ^r1-rc-[0-9]{8}-[a-z0-9-]+$ ]] || fail "Nicht freigegebener Git-Tag/Commit."
    ;;
  *) fail "Falscher Entwicklungsbranch: $branch." ;;
esac
[[ -z "$(git status --porcelain --untracked-files=normal)" ]] || fail "Git-Arbeitskopie ist nicht sauber."
commit="$(git rev-parse --verify HEAD)"
[[ "$commit" =~ ^[a-f0-9]{40}$ ]] || fail "Kein gueltiger Git-HEAD."
[[ "$(node -p 'process.versions.node.split(".")[0]')" == "24" ]] || fail "Node.js 24 erforderlich."
[[ "$(go version)" == *"go1.26.11 "* ]] || fail "Go 1.26.11 erforderlich."
[[ -f package-lock.json && -f backend/go.sum ]] || fail "Lockdateien fehlen."
[[ -n "${DB_NAME:-}" && "${DB_NAME}" == *_test ]] || fail "DB_NAME muss auf eine getrennte Testdatenbank (_test) zeigen."
[[ "${DB_HOST:-}" == "127.0.0.1" || "${DB_HOST:-}" == "localhost" ]] || fail "DB_HOST muss die isolierte lokale MariaDB sein."
[[ -n "${DB_USER:-}" && -n "${DB_PASSWORD:-}" ]] || fail "Test-Datenbankzugang (DB_USER/DB_PASSWORD) fehlt."
# The existing packager performs npm ci, Vitest, Playwright, npm audit,
# TypeScript/Vite builds, go mod verify, go test -race, go vet, and Go builds.
# It writes staged ZIPs and SHA256SUMS only after all checks succeed.
pwsh -NoProfile -File ./deploy/downloads/build-packages.ps1 -SourceCommit "$commit"
(
  cd release-assets
  sha256sum -c SHA256SUMS.txt
)
printf 'Lokale R1-Vorabpakete fuer Commit %s erstellt und SHA256 geprueft.\n' "$commit"
printf 'Dies ist keine Hardware-, SMTP- oder KeyHelp-Produktivabnahme.\n'
