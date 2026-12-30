#!/usr/bin/env bash
set -euo pipefail

# shellcheck disable=SC1091
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_db.sh"

INPUT_FILE="${1:-$ROOT_DIR/data/seed-words.txt}"
OUTPUT_FILE="${2:-$ROOT_DIR/db/seed-words.sql}"

if [[ ! -f "$INPUT_FILE" ]]; then
  echo "Greška: Ulazni fajl ne postoji: $INPUT_FILE" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUTPUT_FILE")"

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
    console.error(`Upozorenje — preskočeno neispravnih riječi (${invalid.length}): ${invalid.slice(0, 15).join(", ")}${invalid.length > 15 ? "..." : ""}`);
  }

  const sorted = [...valid].sort((a, b) => a.localeCompare(b, "bs"));
  const rows = sorted.map((w) => `  ('\''${w.replace(/'\''/g, "'\'''\''")}'\'', '\''not used'\'')`);

  const sql = [
    "-- BYM Riječ — Automatski generisane riječi od 5 bosanskih slova",
    `-- Ukupno jedinstvenih riječi: ${sorted.length}`,
    "",
    "BEGIN;",
    "",
    "INSERT INTO words (word, status) VALUES",
    rows.join(",\n"),
    "ON CONFLICT (word) DO NOTHING;",
    "",
    "COMMIT;",
    "",
  ].join("\n");

  process.stdout.write(sql);
  console.error(`Generisan SQL fajl sa ${sorted.length} riječi od 5 bosanskih slova.`);
' < "$INPUT_FILE" > "$OUTPUT_FILE"

echo "Sačuvano u: $OUTPUT_FILE"
