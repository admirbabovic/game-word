import type { RefObject } from 'react'
import {
  MAX_GUESSES,
  WORD_LENGTH,
  formatTileLetter,
  type BhsLetter,
  type EvaluatedGuess,
  type TileEvaluation,
} from '@/shared/bhs-alphabet'

interface WordleBoardProps {
  guesses: EvaluatedGuess[]
  currentLetters: BhsLetter[]
  shakingRow: number | null
  revealingRow: number | null
  topRowRefs: RefObject<(HTMLDivElement | null)[]>
}

function getEvaluatedTileClasses(state: TileEvaluation): string {
  switch (state) {
    case 'correct':
      return 'border-festive-green bg-festive-green text-white'
    case 'present':
      return 'border-festive-yellow bg-festive-yellow text-white'
    case 'absent':
      return 'border-tile-absent bg-tile-absent text-white'
  }
}

export function WordleBoard({
  guesses,
  currentLetters,
  shakingRow,
  revealingRow,
  topRowRefs,
}: WordleBoardProps) {
  const activeRowIndex = guesses.length

  return (
    <div
      className="relative z-10 flex flex-col gap-1.5"
      role="grid"
      aria-label="Tabela za pogađanje riječi od 5 slova"
    >
      {Array.from({ length: MAX_GUESSES }, (_, rowIdx) => {
        const submitted = guesses[rowIdx]
        const isCurrentRow = rowIdx === activeRowIndex
        const isShaking = shakingRow === rowIdx
        const isRevealing = revealingRow === rowIdx

        return (
          <div
            key={rowIdx}
            role="row"
            className={`grid grid-cols-5 gap-1.5 ${isShaking ? 'animate-row-shake' : ''}`}
          >
            {Array.from({ length: WORD_LENGTH }, (_, colIdx) => {
              let letter: string | undefined
              let evaluation: TileEvaluation | undefined

              if (submitted) {
                letter = submitted.letters[colIdx]
                evaluation = submitted.evaluation[colIdx]
              } else if (isCurrentRow) {
                letter = currentLetters[colIdx]
              }

              const display = letter ? formatTileLetter(letter) : ''
              const isDigraph = display.length > 1

              const baseColor = evaluation
                ? getEvaluatedTileClasses(evaluation)
                : letter
                  ? 'border-ink bg-paper text-ink animate-tile-pop'
                  : 'border-grid-border bg-paper text-ink'

              return (
                <div
                  key={colIdx}
                  ref={
                    rowIdx === 0
                      ? (el) => {
                          if (topRowRefs.current) {
                            topRowRefs.current[colIdx] = el
                          }
                        }
                      : undefined
                  }
                  role="gridcell"
                  style={
                    isRevealing
                      ? { animationDelay: `${colIdx * 95}ms` }
                      : undefined
                  }
                  className={`wordle-tile-size flex items-center justify-center border-2 font-bold select-none transition-colors ${baseColor} ${
                    isRevealing ? 'animate-tile-flip' : ''
                  } ${
                    isDigraph
                      ? 'text-[clamp(1rem,3.6vw,1.35rem)] tracking-tight'
                      : 'text-[clamp(1.2rem,4.4vw,1.65rem)]'
                  }`}
                >
                  {display}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
