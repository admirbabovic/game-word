-- BYM Word Game — PostgreSQL Schema
-- Full 30-letter Bosnian/Croatian/Serbian alphabet (dž, lj, nj count as 1 letter each)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS gift_slugs (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL CHECK (name = lower(btrim(name)) AND btrim(name) <> ''),
  slug        TEXT NOT NULL UNIQUE CHECK (btrim(slug) <> ''),
  used        SMALLINT NOT NULL DEFAULT 0 CHECK (used IN (0, 1)),
  claimed_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gift_slugs_name ON gift_slugs (name);

CREATE TABLE IF NOT EXISTS players (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL UNIQUE CHECK (name = lower(btrim(name)) AND btrim(name) <> ''),
  used            SMALLINT NOT NULL DEFAULT 1 CHECK (used IN (0, 1)),
  last_done_slug  TEXT REFERENCES gift_slugs(slug) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS words (
  id          SERIAL PRIMARY KEY,
  word        TEXT NOT NULL UNIQUE CHECK (
                word = lower(btrim(word))
                AND word ~ '^[abcčćdđefghijklmnoprsštuvzž]+$'
                AND char_length(regexp_replace(word, '(dž|lj|nj)', '_', 'g')) = 5
              ),
  status      TEXT NOT NULL DEFAULT 'not used'
              CHECK (status IN ('not used', 'pending', 'used')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_words_status ON words (status);

CREATE TABLE IF NOT EXISTS game_sessions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_name    TEXT NOT NULL REFERENCES players(name) ON DELETE CASCADE,
  slug           TEXT NOT NULL REFERENCES gift_slugs(slug) ON DELETE CASCADE,
  word_id        INTEGER NOT NULL REFERENCES words(id),
  guesses        JSONB NOT NULL DEFAULT '[]'::jsonb,
  status         TEXT NOT NULL DEFAULT 'in_progress'
                 CHECK (status IN ('in_progress', 'won', 'lost', 'finalized')),
  won            BOOLEAN,
  finalized_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_active_session_per_player_slug
  ON game_sessions (player_name, slug)
  WHERE status IN ('in_progress', 'won', 'lost');
