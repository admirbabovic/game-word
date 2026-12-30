import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getCookie, setResponseHeaders } from '@tanstack/react-start/server'
import { BhsKeyboard } from '@/components/BhsKeyboard'
import { GameModal, type ModalKind } from '@/components/GameModal'
import { SnowfallCanvas } from '@/components/SnowfallCanvas'
import { WordleBoard } from '@/components/WordleBoard'
import {
  BYM_COOKIE_NAME,
  loadSlugGameState,
  type FinalOutcome,
  type RecipientOption,
  type SlugPageState,
} from '@/server/game-service'
import {
  BHS_LETTER_SET,
  WORD_LENGTH,
  formatDisplayName,
  type BhsLetter,
  type EvaluatedGuess,
  type TileEvaluation,
} from '@/shared/bhs-alphabet'

const fetchSlugState = createServerFn({ method: 'GET' })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }): Promise<SlugPageState> => {
    setResponseHeaders(
      new Headers({
        'Cache-Control':
          'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
        Vary: 'Cookie',
      }),
    )
    const cookieName = getCookie(BYM_COOKIE_NAME)
    return loadSlugGameState(slug, cookieName)
  })

export const Route = createFileRoute('/$slug')({
  loader: async ({ params }) => fetchSlugState({ data: params.slug }),
  headers: () => ({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
    Vary: 'Cookie',
  }),
  component: SlugGamePage,
})

const TILE_PRIORITY: Record<TileEvaluation, number> = {
  absent: 1,
  present: 2,
  correct: 3,
}

function SlugGamePage() {
  const initialState = Route.useLoaderData()
  const router = useRouter()

  const topRowRefs = useRef<(HTMLDivElement | null)[]>([])

  const [guesses, setGuesses] = useState<EvaluatedGuess[]>(() =>
    initialState.kind === 'playing' || initialState.kind === 'needs_finalize'
      ? initialState.guesses
      : [],
  )
  const [currentLetters, setCurrentLetters] = useState<BhsLetter[]>([])
  const [isSubmittingGuess, setIsSubmittingGuess] = useState(false)
  const [shakingRow, setShakingRow] = useState<number | null>(null)
  const [revealingRow, setRevealingRow] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [finalOutcome, setFinalOutcome] = useState<FinalOutcome | null>(null)
  const [selectingName, setSelectingName] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const [recipientOverrides, setRecipientOverrides] = useState<
    RecipientOption[] | null
  >(null)

  const finalizedSessionRef = useRef<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  // Synchronize local board state whenever loader re-runs (e.g. after name pick or slug change)
  useEffect(() => {
    if (
      initialState.kind === 'playing' ||
      initialState.kind === 'needs_finalize'
    ) {
      setGuesses(initialState.guesses)
    } else {
      setGuesses([])
    }
    setCurrentLetters([])
    setFinalOutcome(null)
    setRevealingRow(null)
    setShakingRow(null)
    setRecipientOverrides(null)
    finalizedSessionRef.current = null
  }, [initialState])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 2200)
  }, [])

  const triggerShake = useCallback((rowIdx: number) => {
    setShakingRow(rowIdx)
    window.setTimeout(() => {
      setShakingRow((prev) => (prev === rowIdx ? null : prev))
    }, 400)
  }, [])

  const sendFinalizePatch = useCallback(
    async (sessionId: string) => {
      if (finalizedSessionRef.current === sessionId) return
      finalizedSessionRef.current = sessionId

      try {
        const res = await fetch(`/api/game/${encodeURIComponent(sessionId)}`, {
          method: 'PATCH',
          cache: 'no-store',
        })
        const data = (await res.json().catch(() => ({}))) as {
          outcome?: FinalOutcome
          error?: string
        }
        if (!res.ok || !data.outcome) {
          finalizedSessionRef.current = null
          showToast(data.error || 'Greška pri završavanju igre.')
          return
        }
        setFinalOutcome(data.outcome)
      } catch {
        finalizedSessionRef.current = null
        showToast('Greška u mreži pri završavanju igre.')
      }
    },
    [showToast],
  )

  // Auto-finalize if user refreshed after winning/losing before PATCH completed
  useEffect(() => {
    if (initialState.kind === 'needs_finalize') {
      void sendFinalizePatch(initialState.sessionId)
    }
  }, [initialState, sendFinalizePatch])

  const activeSessionId =
    initialState.kind === 'playing' ? initialState.sessionId : null

  const playerName =
    'playerName' in initialState ? initialState.playerName : null

  const isBoardInteractive =
    initialState.kind === 'playing' &&
    finalOutcome === null &&
    !isSubmittingGuess

  const letterStates = useMemo(() => {
    const map: Record<string, TileEvaluation> = {}
    for (const row of guesses) {
      row.letters.forEach((letter, idx) => {
        const next = row.evaluation[idx]
        const prev = map[letter]
        if (!prev || TILE_PRIORITY[next] > TILE_PRIORITY[prev]) {
          map[letter] = next
        }
      })
    }
    return map
  }, [guesses])

  const handleSelectName = useCallback(
    async (name: string) => {
      setSelectingName(true)
      setNameError(null)
      try {
        const res = await fetch('/api/player', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ name }),
        })
        const data = (await res.json().catch(() => ({}))) as {
          error?: string
          code?: string
          recipients?: RecipientOption[]
        }
        if (!res.ok) {
          if (Array.isArray(data.recipients)) {
            setRecipientOverrides(data.recipients)
          }
          setNameError(data.error || 'Nije moguće sačuvati ime.')
          setSelectingName(false)
          return
        }
        await router.invalidate()
      } catch {
        setNameError('Greška u mreži. Pokušajte ponovo.')
      } finally {
        setSelectingName(false)
      }
    },
    [router],
  )

  const handleLetter = useCallback(
    (letter: BhsLetter) => {
      if (!isBoardInteractive) return
      setCurrentLetters((prev) =>
        prev.length < WORD_LENGTH ? [...prev, letter] : prev,
      )
    },
    [isBoardInteractive],
  )

  const handleBackspace = useCallback(() => {
    if (!isBoardInteractive) return
    setCurrentLetters((prev) => prev.slice(0, -1))
  }, [isBoardInteractive])

  const handleSubmit = useCallback(async () => {
    if (!isBoardInteractive || !activeSessionId) return

    if (currentLetters.length < WORD_LENGTH) {
      triggerShake(guesses.length)
      showToast(`Unesite svih ${WORD_LENGTH} slova.`)
      return
    }

    const guessWord = currentLetters.join('')
    setIsSubmittingGuess(true)

    try {
      const res = await fetch(
        `/api/game/${encodeURIComponent(activeSessionId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ guess: guessWord }),
        },
      )
      const data = (await res.json().catch(() => ({}))) as {
        guess?: EvaluatedGuess
        rowIndex?: number
        gameStatus?: 'in_progress' | 'won' | 'lost'
        error?: string
      }

      if (!res.ok || !data.guess) {
        triggerShake(guesses.length)
        showToast(data.error || 'Riječ nije važeća.')
        setIsSubmittingGuess(false)
        return
      }

      const rowIdx = data.rowIndex ?? guesses.length
      setGuesses((prev) => [...prev, data.guess!])
      setCurrentLetters([])
      setRevealingRow(rowIdx)

      if (data.gameStatus === 'won' || data.gameStatus === 'lost') {
        // Allow tile flip animation to complete before showing result modal
        window.setTimeout(() => {
          void sendFinalizePatch(activeSessionId)
        }, 780)
      } else {
        window.setTimeout(() => {
          setRevealingRow((prev) => (prev === rowIdx ? null : prev))
          setIsSubmittingGuess(false)
        }, 620)
      }
    } catch {
      triggerShake(guesses.length)
      showToast('Greška u mreži. Pokušajte ponovo.')
      setIsSubmittingGuess(false)
    }
  }, [
    activeSessionId,
    currentLetters,
    guesses.length,
    isBoardInteractive,
    sendFinalizePatch,
    showToast,
    triggerShake,
  ])

  // Physical keyboard support (with Bosnian digraph auto-pairing: l+j -> lj, n+j -> nj, d+ž -> dž)
  useEffect(() => {
    if (!isBoardInteractive) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return

      if (e.key === 'Enter') {
        e.preventDefault()
        void handleSubmit()
        return
      }

      if (e.key === 'Backspace') {
        e.preventDefault()
        handleBackspace()
        return
      }

      const key = e.key.normalize('NFC').toLocaleLowerCase('bs')
      if (key.length !== 1 || !BHS_LETTER_SET.has(key)) return

      e.preventDefault()
      setCurrentLetters((prev) => {
        const last = prev[prev.length - 1]
        if (last === 'l' && key === 'j') {
          return [...prev.slice(0, -1), 'lj']
        }
        if (last === 'n' && key === 'j') {
          return [...prev.slice(0, -1), 'nj']
        }
        if (last === 'd' && key === 'ž') {
          return [...prev.slice(0, -1), 'dž']
        }
        if (prev.length >= WORD_LENGTH) return prev
        return [...prev, key as BhsLetter]
      })
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleBackspace, handleSubmit, isBoardInteractive])

  // Determine modal to display, if any
  const activeModal: ModalKind | null = useMemo(() => {
    if (finalOutcome === 'gift_found' && playerName) {
      return { type: 'gift_found', playerName }
    }
    if (finalOutcome === 'not_your_gift' && playerName) {
      return { type: 'not_your_gift', playerName }
    }
    if (finalOutcome === 'lost' && playerName) {
      return { type: 'lost', playerName }
    }
    if (finalOutcome === 'already_claimed') {
      return { type: 'already_claimed' }
    }

    switch (initialState.kind) {
      case 'invalid_slug':
        return { type: 'invalid_slug' }
      case 'already_claimed':
        return { type: 'already_claimed' }
      case 'needs_name':
        return {
          type: 'needs_name',
          recipients: recipientOverrides ?? initialState.recipients,
          submitting: selectingName,
          error: nameError,
        }
      case 'repeat_blocked':
        return { type: 'repeat_blocked', playerName: initialState.playerName }
      case 'no_words':
        return { type: 'no_words' }
      default:
        return null
    }
  }, [
    finalOutcome,
    initialState,
    nameError,
    playerName,
    recipientOverrides,
    selectingName,
  ])

  return (
    <main className="relative flex h-dvh w-full flex-col justify-between overflow-hidden bg-snow-bg select-none">
      {/* Snowfall behind board + accumulating snow caps anchored on Row 0 */}
      <SnowfallCanvas topRowRefs={topRowRefs} active={true} />

      {/* Festive November / New Year 4-color hairline bar */}
      <div className="relative z-30 shrink-0">
        <div className="grid h-1 w-full grid-cols-4">
          <div className="bg-festive-red" />
          <div className="bg-festive-green" />
          <div className="bg-festive-yellow" />
          <div className="bg-festive-blue" />
        </div>

        <header className="flex h-11 items-center justify-between border-b border-grid-border bg-paper/95 px-3 sm:px-5">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 bg-festive-red"
              aria-hidden="true"
            />
            <h1 className="font-display text-lg font-bold tracking-[0.14em] text-ink sm:text-xl">
              BYM RIJEČ
            </h1>
          </div>

          {playerName ? (
            <div className="border border-grid-border bg-snow-bg px-2.5 py-0.5 text-xs font-semibold tracking-wide text-ink">
              {formatDisplayName(playerName)}
            </div>
          ) : (
            <div className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              5 SLOVA
            </div>
          )}
        </header>
      </div>

      {/* Inline validation toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 left-1/2 z-50 -translate-x-1/2 border border-ink bg-ink px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white"
        >
          {toast}
        </div>
      )}

      {/* Centered 6x6 Wordle Grid with headroom above Row 0 for snow buildup */}
      <section className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-3 pt-6 pb-1.5">
        <WordleBoard
          guesses={guesses}
          currentLetters={currentLetters}
          shakingRow={shakingRow}
          revealingRow={revealingRow}
          topRowRefs={topRowRefs}
        />
      </section>

      {/* Full 30-letter Bosnian Keyboard */}
      <BhsKeyboard
        letterStates={letterStates}
        disabled={!isBoardInteractive}
        canSubmit={currentLetters.length === WORD_LENGTH}
        onLetter={handleLetter}
        onBackspace={handleBackspace}
        onEnter={() => void handleSubmit()}
      />

      {/* Crisp Editorial Modals */}
      {activeModal && (
        <GameModal modal={activeModal} onSelectName={handleSelectName} />
      )}
    </main>
  )
}
