/**
 * Full 30-letter Bosnian/Croatian/Serbian Latin alphabet (abeceda).
 * Digraphs 'dž', 'lj', and 'nj' are treated as single letters (1 tile each).
 */

export const WORD_LENGTH = 5
export const MAX_GUESSES = 6

export const BHS_ALPHABET = [
  'a',
  'b',
  'c',
  'č',
  'ć',
  'd',
  'dž',
  'đ',
  'e',
  'f',
  'g',
  'h',
  'i',
  'j',
  'k',
  'l',
  'lj',
  'm',
  'n',
  'nj',
  'o',
  'p',
  'r',
  's',
  'š',
  't',
  'u',
  'v',
  'z',
  'ž',
] as const

export type BhsLetter = (typeof BHS_ALPHABET)[number]

export const BHS_LETTER_SET: ReadonlySet<string> = new Set(BHS_ALPHABET)

const BHS_SINGLE_CHARS = new Set([
  ...'abcčćdđefghijklmnoprsštuvzž',
])

export const BHS_KEYBOARD_ROWS: ReadonlyArray<ReadonlyArray<BhsLetter>> = [
  ['e', 'r', 't', 'z', 'u', 'i', 'o', 'p', 'š', 'đ'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'č', 'ć'],
  ['dž', 'lj', 'nj', 'c', 'v', 'b', 'n', 'm', 'ž'],
]

export function normalizeBhs(raw: string): string {
  return raw.normalize('NFC').trim().toLocaleLowerCase('bs')
}

export function normalizeName(raw: string): string {
  return raw.normalize('NFC').trim().toLocaleLowerCase('bs')
}

/**
 * Splits a Bosnian word into individual alphabet letters, treating
 * 'dž', 'lj', and 'nj' as single letters. Returns null if any invalid
 * character is present or if the input is empty.
 */
export function tokenizeBhsWord(raw: string): BhsLetter[] | null {
  const normalized = normalizeBhs(raw)
  if (!normalized) return null

  const tokens: BhsLetter[] = []
  let i = 0
  while (i < normalized.length) {
    const pair = normalized.slice(i, i + 2)
    if (pair === 'dž' || pair === 'lj' || pair === 'nj') {
      tokens.push(pair)
      i += 2
    } else {
      const ch = normalized[i]
      if (!BHS_SINGLE_CHARS.has(ch)) {
        return null
      }
      tokens.push(ch as BhsLetter)
      i += 1
    }
  }

  return tokens
}

export function isValidFiveLetterBhsWord(raw: string): boolean {
  const tokens = tokenizeBhsWord(raw)
  return tokens !== null && tokens.length === WORD_LENGTH
}

export function formatTileLetter(letter: string): string {
  return letter.toLocaleUpperCase('bs')
}

export function formatDisplayName(name: string): string {
  const trimmed = name.normalize('NFC').trim()
  if (!trimmed) return ''
  return trimmed
    .split(/\s+/)
    .map((part) => {
      const lower = part.toLocaleLowerCase('bs')
      const [first, ...rest] = [...lower]
      return first ? `${first.toLocaleUpperCase('bs')}${rest.join('')}` : ''
    })
    .join(' ')
}

export type TileEvaluation = 'correct' | 'present' | 'absent'

export interface EvaluatedGuess {
  word: string
  letters: BhsLetter[]
  evaluation: TileEvaluation[]
}
