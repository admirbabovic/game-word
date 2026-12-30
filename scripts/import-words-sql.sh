#!/usr/bin/env bash
set -euo pipefail

# shellcheck disable=SC1091
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_db.sh"

SQL_FILE="${1:-$ROOT_DIR/db/seed-words.sql}"

if [[ ! -f "$SQL_FILE" ]]; then
  echo "Greška: SQL fajl ne postoji: $SQL_FILE" >&2
  echo "Prvo pokrenite: ./scripts/generate-words-sql.sh" >&2
  exit 1
fi

echo "Učitavam riječi iz $SQL_FILE u PostgreSQL bazu..."
run_psql -v ON_ERROR_STOP=1 -q < "$SQL_FILE"

COUNTS="$(run_psql -v ON_ERROR_STOP=1 -A -t -c "SELECT count(*), count(*) FILTER (WHERE status = 'not used') FROM words;")"
IFS='|' read -r TOTAL NOT_USED <<< "$COUNTS"

echo "Uvoz završen — ukupno riječi u bazi: ${TOTAL:-0} (slobodnih 'not used': ${NOT_USED:-0})"
