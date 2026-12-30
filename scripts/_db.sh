#!/usr/bin/env bash
# Shared helper for BYM Riječ Bash scripts.
# Supports both host psql/node and Docker-only VPS deployments automatically.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-bym}"
POSTGRES_DB="${POSTGRES_DB:-bym_word}"
APP_BASE_URL="${APP_BASE_URL:-http://127.0.0.1:2027}"

# Runs psql either directly via DATABASE_URL or inside the running postgres container.
# Pass all arguments normally (reads stdin when piped).
run_psql() {
  if [[ "${USE_DOCKER_PSQL:-0}" != "1" ]] && command -v psql >/dev/null 2>&1 && [[ -n "${DATABASE_URL:-}" ]]; then
    psql "$DATABASE_URL" "$@"
  elif command -v docker >/dev/null 2>&1; then
    (cd "$ROOT_DIR" && docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@")
  else
    echo "Greška: Nije pronađen ni lokalni 'psql' (sa DATABASE_URL) ni 'docker compose'." >&2
    exit 1
  fi
}

# Runs node either directly on the host or inside the running app container.
run_node() {
  if command -v node >/dev/null 2>&1; then
    node "$@"
  elif command -v docker >/dev/null 2>&1; then
    (cd "$ROOT_DIR" && docker compose exec -T app node "$@")
  else
    echo "Greška: Nije pronađen ni lokalni 'node' ni 'docker compose'." >&2
    exit 1
  fi
}
