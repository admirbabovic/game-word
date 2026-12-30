#!/usr/bin/env bash
set -euo pipefail

# shellcheck disable=SC1091
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_db.sh"

echo "Primjenjujem PostgreSQL šemu..."
run_psql -v ON_ERROR_STOP=1 -q < "$ROOT_DIR/db/schema.sql"

if [[ ! -f "$ROOT_DIR/db/seed-words.sql" && -f "$ROOT_DIR/data/seed-words.txt" ]]; then
  echo "Generišem db/seed-words.sql iz data/seed-words.txt..."
  "$ROOT_DIR/scripts/generate-words-sql.sh" "$ROOT_DIR/data/seed-words.txt" "$ROOT_DIR/db/seed-words.sql"
fi

if [[ -f "$ROOT_DIR/db/seed-words.sql" ]]; then
  "$ROOT_DIR/scripts/import-words-sql.sh" "$ROOT_DIR/db/seed-words.sql"
fi

echo "Baza je spremna!"
