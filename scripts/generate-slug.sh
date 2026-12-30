#!/usr/bin/env bash
set -euo pipefail

# shellcheck disable=SC1091
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_db.sh"

if [[ $# -ge 1 ]]; then
  RAW_NAME="$*"
else
  read -r -p "Unesite ime primaoca poklona: " RAW_NAME
fi

NORMALIZED_NAME="$(
  run_node -e '
    const raw = process.argv[1] ?? "";
    const norm = raw.normalize("NFC").trim().toLocaleLowerCase("bs");
    if (!norm) process.exit(1);
    process.stdout.write(norm);
  ' "$RAW_NAME"
)" || {
  echo "Greška: Ime ne može biti prazno." >&2
  exit 1
}

SLUG="$(run_node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')"

run_psql \
  -v ON_ERROR_STOP=1 \
  -v name="$NORMALIZED_NAME" \
  -v slug="$SLUG" \
  -q <<'SQL'
INSERT INTO gift_slugs (name, slug, used) VALUES (:'name', :'slug', 0);
SQL

URL="${APP_BASE_URL%/}/${SLUG}"

echo ""
echo "Uspješno kreiran poklon link:"
echo "  Ime (baza): $NORMALIZED_NAME"
echo "  Slug:       $SLUG"
echo "  URL:        $URL"
echo ""
