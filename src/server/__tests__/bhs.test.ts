import { describe, expect, it } from 'vitest'
import {
  BHS_ALPHABET,
  formatDisplayName,
  isValidFiveLetterBhsWord,
  normalizeBhs,
  normalizeName,
  tokenizeBhsWord,
} from '@/shared/bhs-alphabet'
import { getBhsDictionary } from '@/server/bhs'

describe('Bosnian 30-letter alphabet & 5-letter tokenization', () => {
  it('contains all 30 Bosnian Latin letters including dž, lj, nj', () => {
    expect(BHS_ALPHABET).toHaveLength(30)
    expect(BHS_ALPHABET).toContain('dž')
    expect(BHS_ALPHABET).toContain('lj')
    expect(BHS_ALPHABET).toContain('nj')
    expect(BHS_ALPHABET).toContain('č')
    expect(BHS_ALPHABET).toContain('ć')
    expect(BHS_ALPHABET).toContain('đ')
    expect(BHS_ALPHABET).toContain('š')
    expect(BHS_ALPHABET).toContain('ž')
  })

  it('normalizes uppercase and mixed-case Bosnian names and words to lowercase', () => {
    expect(normalizeName('  ĐORĐE  ')).toBe('đorđe')
    expect(normalizeName('Željko Čović')).toBe('željko čović')
    expect(normalizeBhs('DŽEPNI')).toBe('džepni')
    expect(normalizeBhs('LJUBAV')).toBe('ljubav')
    expect(formatDisplayName('željko čović')).toBe('Željko Čović')
  })

  it('treats dž, lj, and nj as single letters when counting 5-letter words', () => {
    expect(tokenizeBhsWord('ljubav')).toEqual(['lj', 'u', 'b', 'a', 'v'])
    expect(tokenizeBhsWord('Džepni')).toEqual(['dž', 'e', 'p', 'n', 'i'])
    expect(tokenizeBhsWord('sanjke')).toEqual(['s', 'a', 'nj', 'k', 'e'])
    expect(tokenizeBhsWord('tanjir')).toEqual(['t', 'a', 'nj', 'i', 'r'])
    expect(tokenizeBhsWord('ljutnja')).toEqual(['lj', 'u', 't', 'nj', 'a'])
    expect(tokenizeBhsWord('božić')).toEqual(['b', 'o', 'ž', 'i', 'ć'])

    expect(isValidFiveLetterBhsWord('ljubav')).toBe(true)
    expect(isValidFiveLetterBhsWord('džepni')).toBe(true)
    expect(isValidFiveLetterBhsWord('sanjke')).toBe(true)
    expect(isValidFiveLetterBhsWord('ljutnja')).toBe(true)
    expect(isValidFiveLetterBhsWord('božić')).toBe(true)

    // pahulja has 6 Bosnian letters: p-a-h-u-lj-a
    expect(tokenizeBhsWord('pahulja')).toEqual(['p', 'a', 'h', 'u', 'lj', 'a'])
    expect(isValidFiveLetterBhsWord('pahulja')).toBe(false)

    // Rejects non-Bosnian letters (q, w, x, y, digits)
    expect(tokenizeBhsWord('world')).toBeNull()
    expect(tokenizeBhsWord('bož1ć')).toBeNull()
  })

  it('loads the bundled 5-letter BHS dictionary with digraph words included', () => {
    const dict = getBhsDictionary()
    expect(dict.size).toBeGreaterThan(50_000)
    expect(dict.has('ljubav')).toBe(true)
    expect(dict.has('božić')).toBe(true)
    expect(dict.has('sanjke')).toBe(true)
    expect(dict.has('tanjir')).toBe(true)
    expect(dict.has('zemlja')).toBe(true)
    expect(dict.has('knjiga')).toBe(true)
    expect(dict.has('džepni')).toBe(true)
    expect(dict.has('pahulja')).toBe(false)
  })
})
