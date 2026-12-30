import {
  WORD_LENGTH,
  type BhsLetter,
  type TileEvaluation,
} from '@/shared/bhs-alphabet'

/**
 * Standard 2-pass Wordle evaluation on Bosnian alphabet letter tokens.
 * Digraphs ('dž', 'lj', 'nj') are compared as atomic letters so 'lj' never
 * partially matches 'l' or 'j'.
 */
export function evaluateGuess(
  guessLetters: readonly BhsLetter[],
  solutionLetters: readonly BhsLetter[],
): TileEvaluation[] {
  if (
    guessLetters.length !== WORD_LENGTH ||
    solutionLetters.length !== WORD_LENGTH
  ) {
    throw new Error(`Both guess and solution must have ${WORD_LENGTH} letters.`)
  }

  const result: TileEvaluation[] = Array.from(
    { length: WORD_LENGTH },
    () => 'absent',
  )
  const remainingCounts = new Map<BhsLetter, number>()

  // Pass 1: exact positional matches
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guessLetters[i] === solutionLetters[i]) {
      result[i] = 'correct'
    } else {
      const solLetter = solutionLetters[i]
      remainingCounts.set(solLetter, (remainingCounts.get(solLetter) ?? 0) + 1)
    }
  }

  // Pass 2: present in another position (respecting duplicate counts)
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === 'correct') continue
    const guessLetter = guessLetters[i]
    const count = remainingCounts.get(guessLetter) ?? 0
    if (count > 0) {
      result[i] = 'present'
      remainingCounts.set(guessLetter, count - 1)
    }
  }

  return result
}
