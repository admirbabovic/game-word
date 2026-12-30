import {
  MAX_GUESSES,
  WORD_LENGTH,
  normalizeBhs,
  normalizeName,
  tokenizeBhsWord,
  type EvaluatedGuess,
} from '@/shared/bhs-alphabet'
import { isValidGuessInDictionary } from './bhs'
import { query, withTransaction } from './db'
import { evaluateGuess } from './wordle'

export const BYM_COOKIE_NAME = 'bym_name'

export class GameError extends Error {
  constructor(
    public readonly code:
      | 'INVALID_NAME'
      | 'NAME_ALREADY_CLAIMED'
      | 'UNAUTHORIZED'
      | 'SESSION_NOT_FOUND'
      | 'SESSION_CLOSED'
      | 'INVALID_WORD'
      | 'NOT_IN_DICTIONARY'
      | 'NOT_FINISHED',
    message: string,
    public readonly status: number = 400,
  ) {
    super(message)
    this.name = 'GameError'
  }
}

export interface RecipientOption {
  name: string
  claimed: boolean
}

export type FinalOutcome =
  | 'gift_found'
  | 'not_your_gift'
  | 'lost'
  | 'already_claimed'

export type SlugPageState =
  | { kind: 'invalid_slug' }
  | { kind: 'already_claimed' }
  | { kind: 'needs_name'; recipients: RecipientOption[] }
  | { kind: 'repeat_blocked'; playerName: string }
  | { kind: 'no_words'; playerName: string }
  | {
      kind: 'playing'
      playerName: string
      sessionId: string
      guesses: EvaluatedGuess[]
    }
  | {
      kind: 'needs_finalize'
      playerName: string
      sessionId: string
      guesses: EvaluatedGuess[]
      gameStatus: 'won' | 'lost'
    }

interface GiftSlugRow {
  id: number
  name: string
  slug: string
  used: number
}

interface PlayerRow {
  name: string
  last_done_slug: string | null
}

interface ActiveSessionRow {
  id: string
  player_name: string
  slug: string
  word_id: number
  guesses: EvaluatedGuess[]
  status: 'in_progress' | 'won' | 'lost' | 'finalized'
  won: boolean | null
}

let ensurePlayerUsedPromise: Promise<void> | null = null

async function ensurePlayerUsedColumn(): Promise<void> {
  if (!ensurePlayerUsedPromise) {
    ensurePlayerUsedPromise = query(
      `ALTER TABLE players
       ADD COLUMN IF NOT EXISTS used SMALLINT NOT NULL DEFAULT 1 CHECK (used IN (0, 1))`,
    )
      .then(() => undefined)
      .catch((err) => {
        ensurePlayerUsedPromise = null
        throw err
      })
  }
  await ensurePlayerUsedPromise
}

export async function getRecipientOptions(): Promise<RecipientOption[]> {
  await ensurePlayerUsedColumn()
  const res = await query<{ name: string; claimed: boolean }>(
    `SELECT
       g.name,
       COALESCE(p.used = 1, FALSE) AS claimed
     FROM (SELECT DISTINCT name FROM gift_slugs) g
     LEFT JOIN players p ON p.name = g.name
     ORDER BY g.name ASC`,
  )
  return res.rows.map((r) => ({ name: r.name, claimed: Boolean(r.claimed) }))
}

export async function registerPlayer(rawName: string): Promise<string> {
  await ensurePlayerUsedColumn()
  const normalized = normalizeName(rawName)
  if (!normalized) {
    throw new GameError('INVALID_NAME', 'Molimo odaberite svoje ime.')
  }

  const known = await query<{ name: string }>(
    'SELECT name FROM gift_slugs WHERE name = $1 LIMIT 1',
    [normalized],
  )
  if (!known.rowCount) {
    throw new GameError(
      'INVALID_NAME',
      'Odabrano ime ne postoji na listi učesnika.',
    )
  }

  // Atomic claim: PostgreSQL UNIQUE index + conditional ON CONFLICT guarantees
  // that even 1ms-apart concurrent clicks can only succeed for ONE user.
  const claimed = await query<{ name: string }>(
    `INSERT INTO players (name, used)
     VALUES ($1, 1)
     ON CONFLICT (name) DO UPDATE
       SET used = 1, updated_at = NOW()
       WHERE players.used = 0
     RETURNING name`,
    [normalized],
  )

  if (!claimed.rowCount) {
    throw new GameError(
      'NAME_ALREADY_CLAIMED',
      'Ovo ime je već zauzeto. Odaberite drugo ime.',
      409,
    )
  }

  return normalized
}

export async function loadSlugGameState(
  slug: string,
  rawCookieName: string | undefined,
): Promise<SlugPageState> {
  const trimmedSlug = slug.trim()
  if (!trimmedSlug) {
    return { kind: 'invalid_slug' }
  }

  const giftRes = await query<GiftSlugRow>(
    'SELECT id, name, slug, used FROM gift_slugs WHERE slug = $1 LIMIT 1',
    [trimmedSlug],
  )
  const gift = giftRes.rows[0]
  if (!gift) {
    return { kind: 'invalid_slug' }
  }

  if (gift.used === 1) {
    return { kind: 'already_claimed' }
  }

  const recipients = await getRecipientOptions()
  const playerName = rawCookieName ? normalizeName(rawCookieName) : ''
  const isKnownRecipient = recipients.some((r) => r.name === playerName)

  if (!playerName || !isKnownRecipient) {
    return { kind: 'needs_name', recipients }
  }

  return withTransaction(async (client) => {
    // Re-check gift status inside transaction
    const txGift = await client.query<GiftSlugRow>(
      'SELECT id, name, slug, used FROM gift_slugs WHERE slug = $1 LIMIT 1',
      [trimmedSlug],
    )
    if (!txGift.rows[0]) return { kind: 'invalid_slug' }
    if (txGift.rows[0].used === 1) return { kind: 'already_claimed' }

    // Ensure player row exists and lock it to serialize concurrent tab loads
    await client.query(
      `INSERT INTO players (name, used)
       VALUES ($1, 1)
       ON CONFLICT (name) DO NOTHING`,
      [playerName],
    )

    const playerRes = await client.query<PlayerRow>(
      'SELECT name, last_done_slug FROM players WHERE name = $1 FOR UPDATE',
      [playerName],
    )
    const player = playerRes.rows[0]

    // Resume any existing active or unfinalized session for (player, slug)
    const existingRes = await client.query<ActiveSessionRow>(
      `SELECT id, player_name, slug, word_id, guesses, status, won
       FROM game_sessions
       WHERE player_name = $1
         AND slug = $2
         AND status IN ('in_progress', 'won', 'lost')
       ORDER BY created_at DESC
       LIMIT 1`,
      [playerName, trimmedSlug],
    )

    const existing = existingRes.rows[0]
    if (existing) {
      const guesses = Array.isArray(existing.guesses) ? existing.guesses : []
      if (existing.status === 'in_progress') {
        return {
          kind: 'playing',
          playerName,
          sessionId: existing.id,
          guesses,
        }
      }
      return {
        kind: 'needs_finalize',
        playerName,
        sessionId: existing.id,
        guesses,
        gameStatus: existing.status === 'won' ? 'won' : 'lost',
      }
    }

    // Anti-repeat rule: cannot retry the exact same QR code twice in a row
    if (player.last_done_slug === trimmedSlug) {
      return {
        kind: 'repeat_blocked',
        playerName,
      }
    }

    // Atomically pull one 'not used' word and mark it 'pending'
    const wordRes = await client.query<{ id: number }>(
      `UPDATE words
       SET status = 'pending', updated_at = NOW()
       WHERE id = (
         SELECT id
         FROM words
         WHERE status = 'not used'
         ORDER BY random()
         LIMIT 1
         FOR UPDATE SKIP LOCKED
       )
       RETURNING id`,
    )

    const claimedWord = wordRes.rows[0]
    if (!claimedWord) {
      return {
        kind: 'no_words',
        playerName,
      }
    }

    const sessionRes = await client.query<{ id: string }>(
      `INSERT INTO game_sessions (player_name, slug, word_id, guesses, status)
       VALUES ($1, $2, $3, '[]'::jsonb, 'in_progress')
       RETURNING id`,
      [playerName, trimmedSlug, claimedWord.id],
    )

    return {
      kind: 'playing',
      playerName,
      sessionId: sessionRes.rows[0].id,
      guesses: [],
    }
  })
}

export interface GuessResult {
  guess: EvaluatedGuess
  rowIndex: number
  gameStatus: 'in_progress' | 'won' | 'lost'
}

export async function submitGuess(
  sessionId: string,
  rawCookieName: string | undefined,
  rawGuess: string,
): Promise<GuessResult> {
  const playerName = rawCookieName ? normalizeName(rawCookieName) : ''
  if (!playerName) {
    throw new GameError('UNAUTHORIZED', 'Molimo prvo odaberite svoje ime.', 401)
  }

  const normalizedGuess = normalizeBhs(rawGuess)
  const guessTokens = tokenizeBhsWord(normalizedGuess)
  if (!guessTokens || guessTokens.length !== WORD_LENGTH) {
    throw new GameError(
      'INVALID_WORD',
      `Riječ mora imati tačno ${WORD_LENGTH} bosanskih slova.`,
      400,
    )
  }

  return withTransaction(async (client) => {
    const sessionRes = await client.query<
      ActiveSessionRow & { secret_word: string }
    >(
      `SELECT gs.id, gs.player_name, gs.slug, gs.word_id, gs.guesses, gs.status, gs.won, w.word AS secret_word
       FROM game_sessions gs
       JOIN words w ON w.id = gs.word_id
       WHERE gs.id = $1
       FOR UPDATE OF gs`,
      [sessionId],
    )

    const session = sessionRes.rows[0]
    if (!session) {
      throw new GameError('SESSION_NOT_FOUND', 'Igra nije pronađena.', 404)
    }

    if (session.player_name !== playerName) {
      throw new GameError('UNAUTHORIZED', 'Nemate pristup ovoj igri.', 403)
    }

    if (session.status !== 'in_progress') {
      throw new GameError('SESSION_CLOSED', 'Ova igra je već završena.', 409)
    }

    // Check valid BHS dictionary (always accepts the target word itself too)
    if (normalizedGuess !== session.secret_word) {
      const valid = await isValidGuessInDictionary(normalizedGuess, client)
      if (!valid) {
        throw new GameError(
          'NOT_IN_DICTIONARY',
          'Riječ nije pronađena u rječniku.',
          400,
        )
      }
    }

    const solutionTokens = tokenizeBhsWord(session.secret_word)
    if (!solutionTokens || solutionTokens.length !== WORD_LENGTH) {
      throw new Error('Stored secret word failed Bosnian tokenization.')
    }

    const evaluation = evaluateGuess(guessTokens, solutionTokens)
    const evaluatedGuess: EvaluatedGuess = {
      word: normalizedGuess,
      letters: guessTokens,
      evaluation,
    }

    const existingGuesses = Array.isArray(session.guesses)
      ? session.guesses
      : []
    const nextGuesses = [...existingGuesses, evaluatedGuess]
    const rowIndex = existingGuesses.length

    const isWin = evaluation.every((tile) => tile === 'correct')
    const isLoss = !isWin && nextGuesses.length >= MAX_GUESSES
    const nextStatus: 'in_progress' | 'won' | 'lost' = isWin
      ? 'won'
      : isLoss
        ? 'lost'
        : 'in_progress'

    await client.query(
      `UPDATE game_sessions
       SET guesses = $2::jsonb,
           status = $3,
           won = $4,
           updated_at = NOW()
       WHERE id = $1`,
      [
        sessionId,
        JSON.stringify(nextGuesses),
        nextStatus,
        isWin ? true : isLoss ? false : null,
      ],
    )

    return {
      guess: evaluatedGuess,
      rowIndex,
      gameStatus: nextStatus,
    }
  })
}

export interface FinalizeResult {
  outcome: FinalOutcome
  wordStatus: 'used'
}

export async function finalizeGameSession(
  sessionId: string,
  rawCookieName: string | undefined,
): Promise<FinalizeResult> {
  const playerName = rawCookieName ? normalizeName(rawCookieName) : ''
  if (!playerName) {
    throw new GameError('UNAUTHORIZED', 'Molimo prvo odaberite svoje ime.', 401)
  }

  return withTransaction(async (client) => {
    const sessionRes = await client.query<ActiveSessionRow>(
      `SELECT id, player_name, slug, word_id, guesses, status, won
       FROM game_sessions
       WHERE id = $1
       FOR UPDATE`,
      [sessionId],
    )

    const session = sessionRes.rows[0]
    if (!session) {
      throw new GameError('SESSION_NOT_FOUND', 'Igra nije pronađena.', 404)
    }

    if (session.player_name !== playerName) {
      throw new GameError('UNAUTHORIZED', 'Nemate pristup ovoj igri.', 403)
    }

    if (session.status === 'in_progress') {
      throw new GameError(
        'NOT_FINISHED',
        'Igra još nije završena.',
        409,
      )
    }

    const giftRes = await client.query<GiftSlugRow>(
      'SELECT id, name, slug, used FROM gift_slugs WHERE slug = $1 FOR UPDATE',
      [session.slug],
    )
    const gift = giftRes.rows[0]

    // Idempotent response if already finalized
    if (session.status === 'finalized') {
      if (!session.won) {
        return { outcome: 'lost', wordStatus: 'used' }
      }
      if (gift && gift.name === session.player_name && gift.used === 1) {
        return { outcome: 'gift_found', wordStatus: 'used' }
      }
      if (gift && gift.used === 1) {
        return { outcome: 'already_claimed', wordStatus: 'used' }
      }
      return { outcome: 'not_your_gift', wordStatus: 'used' }
    }

    // 1. Mark word status 'pending' -> 'used'
    await client.query(
      `UPDATE words
       SET status = 'used', updated_at = NOW()
       WHERE id = $1`,
      [session.word_id],
    )

    // 2. Record this URL slug as player's last_done_slug
    await client.query(
      `UPDATE players
       SET last_done_slug = $2, updated_at = NOW()
       WHERE name = $1`,
      [session.player_name, session.slug],
    )

    // 3. Determine gift ownership outcome
    let outcome: FinalOutcome
    if (!session.won) {
      outcome = 'lost'
    } else if (!gift || gift.used === 1) {
      outcome = 'already_claimed'
    } else if (gift.name === session.player_name) {
      await client.query(
        `UPDATE gift_slugs
         SET used = 1, claimed_at = NOW()
         WHERE slug = $1`,
        [session.slug],
      )
      outcome = 'gift_found'
    } else {
      outcome = 'not_your_gift'
    }

    // 4. Mark session finalized
    await client.query(
      `UPDATE game_sessions
       SET status = 'finalized', finalized_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [session.id],
    )

    return {
      outcome,
      wordStatus: 'used',
    }
  })
}
