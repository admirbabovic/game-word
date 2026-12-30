import fs from 'node:fs'
import path from 'node:path'
import type { PoolClient } from 'pg'
import { normalizeBhs, tokenizeBhsWord, WORD_LENGTH } from '@/shared/bhs-alphabet'

let cachedDictionary: Set<string> | null = null

function resolveDataFile(filename: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'data', filename),
    path.resolve(process.cwd(), '..', 'data', filename),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate
    }
  }
  return null
}

export function getBhsDictionary(): Set<string> {
  if (cachedDictionary) return cachedDictionary

  const set = new Set<string>()
  const files = ['bhs-dictionary-5.txt', 'seed-words.txt']

  for (const file of files) {
    const filePath = resolveDataFile(file)
    if (!filePath) continue
    const content = fs.readFileSync(filePath, 'utf8')
    for (const rawLine of content.split(/\r?\n/)) {
      const cleaned = rawLine.replace(/#.*/, '').trim()
      if (!cleaned) continue
      const normalized = normalizeBhs(cleaned)
      const tokens = tokenizeBhsWord(normalized)
      if (tokens && tokens.length === WORD_LENGTH) {
        set.add(normalized)
      }
    }
  }

  cachedDictionary = set
  return set
}

export async function isValidGuessInDictionary(
  normalizedWord: string,
  client?: PoolClient,
): Promise<boolean> {
  const dict = getBhsDictionary()
  if (dict.has(normalizedWord)) {
    return true
  }

  if (client) {
    const res = await client.query<{ id: number }>(
      'SELECT id FROM words WHERE word = $1 LIMIT 1',
      [normalizedWord],
    )
    return res.rowCount !== null && res.rowCount > 0
  }

  return false
}
