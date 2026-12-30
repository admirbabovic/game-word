import { describe, expect, it } from 'vitest'
import { tokenizeBhsWord } from '@/shared/bhs-alphabet'
import { evaluateGuess } from '@/server/wordle'

function evalWords(guess: string, solution: string) {
  const g = tokenizeBhsWord(guess)!
  const s = tokenizeBhsWord(solution)!
  return evaluateGuess(g, s)
}

describe('Bosnian 5-letter Wordle evaluation', () => {
  it('marks exact match as all correct', () => {
    expect(evalWords('božić', 'božić')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ])
    expect(evalWords('ljubav', 'ljubav')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ])
  })

  it('treats digraphs dž, lj, nj atomically (lj does NOT match l or j)', () => {
    // 'jelka' has 'j' and 'l', 'ljubav' has 'lj' at index 0 -> neither 'j' nor 'l' matches 'lj'
    expect(evalWords('jelka', 'ljubav')).toEqual([
      'absent', // j != lj
      'absent', // e
      'absent', // l != lj
      'absent', // k
      'present', // a is at index 3 in ljubav
    ])

    // 'šljiva' has 'lj' at index 1, 'ljubav' has 'lj' at index 0 -> 'lj' is present!
    expect(evalWords('šljiva', 'ljubav')).toEqual([
      'absent', // š
      'present', // lj
      'absent', // i
      'present', // v (index 4 in ljubav)
      'present', // a (index 3 in ljubav)
    ])

    // 'ljetni' vs 'ljubav': both have 'lj' at index 0 -> correct!
    expect(evalWords('ljetni', 'ljubav')).toEqual([
      'correct', // lj == lj
      'absent', // e
      'absent', // t
      'absent', // n
      'absent', // i
    ])
  })

  it('handles duplicate letters strictly per standard Wordle rules', () => {
    // Guess 'vatra' has two 'a's (index 1, 4), solution 'mašna' has two 'a's (index 1, 4)
    expect(evalWords('vatra', 'mašna')).toEqual([
      'absent', // v
      'correct', // a
      'absent', // t
      'absent', // r
      'correct', // a
    ])

    // Guess 'vatra' (two 'a's at 1 and 4) vs solution 'kamin' (one 'a' at 1)
    // Index 1 is correct -> index 4 'a' must be absent!
    expect(evalWords('vatra', 'kamin')).toEqual([
      'absent', // v
      'correct', // a
      'absent', // t
      'absent', // r
      'absent', // second a exhausted
    ])
  })
})
