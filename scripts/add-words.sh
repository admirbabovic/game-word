#!/usr/bin/env bash
set -euo pipefail

# shellcheck disable=SC1091
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_db.sh"

TMP_INPUT="$(mktemp)"
TMP_SQL="$(mktemp)"
trap 'rm -f "$TMP_INPUT" "$TMP_SQL"' EXIT

if [[ "${1:-}" == "-f" ]]; then
  if [[ -z "${2:-}" || ! -f "$2" ]]; then
    echo "Greška: Navedite ispravnu putanju do fajla: $0 -f words.txt" >&2
    exit 1
  fi
  cat "$2" > "$TMP_INPUT"
elif [[ $# -ge 1 ]]; then
  printf '%s\n' "$@" > "$TMP_INPUT"
else
  echo "Unesite riječi od 5 bosanskih slova (odvojene razmakom ili novim redom), zatim pritisnite Ctrl+D:"
  cat > "$TMP_INPUT"
fi

run_node -e '
  const fs = require("node:fs");
  const SINGLE = new Set([..."abcčćdđefghijklmnoprsštuvzž"]);

  function tokenizeBhs(raw) {
    const w = raw.normalize("NFC").trim().toLocaleLowerCase("bs");
    if (!w) return null;
    const tokens = [];
    for (let i = 0; i < w.length; ) {
      const pair = w.slice(i, i + 2);
      if (pair === "dž" || pair === "lj" || pair === "nj") {
        tokens.push(pair);
        i += 2;
      } else {
        const ch = w[i];
        if (!SINGLE.has(ch)) return null;
        tokens.push(ch);
        i += 1;
      }
    }
    return { word: w, tokens };
  }

  const content = fs.readFileSync(0, "utf8");
  const rawTokens = content
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, ""))
    .join(" ")
    .split(/[\s,;]+/)
    .filter(Boolean);

  const valid = new Set();
  const invalid = [];

  for (const item of rawTokens) {
    const parsed = tokenizeBhs(item);
    if (!parsed || parsed.tokens.length !== 5) {
      invalid.push(item);
      continue;
    }
    valid.add(parsed.word);
  }

  if (invalid.length > 0) {
    console.error(`Preskočeno neispravnih riječi (${invalid.length}): ${invalid.slice(0, 15).join(", ")}${invalid.length > 15 ? "..." : ""}`);
  }

  const lines = [];
  lines.push("BEGIN;");
  lines.push("CREATE TEMP TABLE _incoming_words (word TEXT) ON COMMIT DROP;");
  for (const word of valid) {
    const escaped = word.replace(/'\''/g, "'\'''\''");
    lines.push(`INSERT INTO _incoming_words (word) VALUES ('\''${escaped}'\'');`);
  }
  lines.push(`
    WITH inserted AS (
      INSERT INTO words (word, status)
      SELECT word, '\''not used'\'' FROM _incoming_words
      ON CONFLICT (word) DO NOTHING
      RETURNING id
    )
    SELECT
      (SELECT count(*) FROM inserted) AS added,
      (SELECT count(*) FROM _incoming_words) - (SELECT count(*) FROM inserted) AS skipped;
  `);
  lines.push("COMMIT;");
  process.stdout.write(lines.join("\n"));
  console.error(`Validnih jedinstvenih riječi za unos: ${valid.size}`);
' < "$TMP_INPUT" > "$TMP_SQL"

run_psql -v ON_ERROR_STOP=1 -q -A -t < "$TMP_SQL" | grep '|' | tail -n 1 | awk -F'|' '{
  printf "Završeno — dodano: %s, već postojalo (preskočeno): %s\n", $1, $2
}'
