import { Delete } from 'lucide-react'
import {
  BHS_KEYBOARD_ROWS,
  formatTileLetter,
  type BhsLetter,
  type TileEvaluation,
} from '@/shared/bhs-alphabet'

interface BhsKeyboardProps {
  letterStates: Record<string, TileEvaluation>
  disabled: boolean
  canSubmit: boolean
  onLetter: (letter: BhsLetter) => void
  onBackspace: () => void
  onEnter: () => void
}

function getKeyClasses(state: TileEvaluation | undefined): string {
  switch (state) {
    case 'correct':
      return 'border-festive-green bg-festive-green text-white'
    case 'present':
      return 'border-festive-yellow bg-festive-yellow text-white'
    case 'absent':
      return 'border-tile-absent bg-tile-absent text-white'
    default:
      return 'border-grid-border bg-paper text-ink hover:bg-key-bg active:bg-key-hover'
  }
}

export function BhsKeyboard({
  letterStates,
  disabled,
  canSubmit,
  onLetter,
  onBackspace,
  onEnter,
}: BhsKeyboardProps) {
  return (
    <div
      className="relative z-10 mx-auto w-full max-w-[520px] shrink-0 px-1.5 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      role="group"
      aria-label="Bosanska tastatura"
    >
      <div className="flex flex-col gap-1">
        {BHS_KEYBOARD_ROWS.map((row, rowIdx) => (
          <div
            key={rowIdx}
            className="flex w-full justify-center gap-1"
          >
            {row.map((letter) => {
              const label = formatTileLetter(letter)
              const isDigraph = label.length > 1
              const colorClasses = getKeyClasses(letterStates[letter])

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={disabled}
                  onClick={() => onLetter(letter)}
                  aria-label={`Slovo ${label}`}
                  className={`flex h-10 flex-1 items-center justify-center border font-bold select-none transition-colors disabled:opacity-55 sm:h-11 ${colorClasses} ${
                    isDigraph
                      ? 'text-[11px] tracking-tight sm:text-xs'
                      : 'text-[13px] sm:text-sm'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        ))}

        {/* Dedicated crisp action row: Enter + Backspace */}
        <div className="flex w-full gap-1 pt-0.5">
          <button
            type="button"
            disabled={disabled}
            onClick={onEnter}
            className={`flex h-10 flex-[2.4] items-center justify-center border text-xs font-bold tracking-[0.12em] uppercase select-none transition-colors disabled:opacity-55 sm:h-11 ${
              canSubmit
                ? 'border-festive-blue bg-festive-blue text-white hover:opacity-95'
                : 'border-grid-border bg-key-bg text-ink hover:bg-key-hover'
            }`}
          >
            POTVRDI
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onBackspace}
            aria-label="Obriši slovo"
            className="flex h-10 flex-1 items-center justify-center gap-1.5 border border-grid-border bg-paper text-xs font-bold tracking-wider text-ink uppercase select-none transition-colors hover:bg-key-bg active:bg-key-hover disabled:opacity-55 sm:h-11"
          >
            <Delete className="h-4 w-4" strokeWidth={2} />
            <span>OBRIŠI</span>
          </button>
        </div>
      </div>
    </div>
  )
}
