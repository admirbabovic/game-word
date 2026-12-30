import {
  AlertTriangle,
  CheckCircle2,
  Gift,
  Lock,
  RotateCw,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { formatDisplayName } from '@/shared/bhs-alphabet'
import type { RecipientOption } from '@/server/game-service'

export type ModalKind =
  | {
      type: 'needs_name'
      recipients: RecipientOption[]
      submitting: boolean
      error: string | null
    }
  | { type: 'already_claimed' }
  | { type: 'repeat_blocked'; playerName: string }
  | { type: 'invalid_slug' }
  | { type: 'no_words' }
  | { type: 'gift_found'; playerName: string }
  | { type: 'not_your_gift'; playerName: string }
  | { type: 'lost'; playerName: string }

interface GameModalProps {
  modal: ModalKind
  onSelectName?: (name: string) => void
}

export function GameModal({ modal, onSelectName }: GameModalProps) {
  let accentClass = 'bg-festive-blue'
  let icon = <UserCheck className="h-6 w-6 text-festive-blue" strokeWidth={1.75} />
  let title = ''
  let body = ''
  let footerNote: string | null = null

  switch (modal.type) {
    case 'needs_name':
      accentClass = 'bg-festive-blue'
      icon = <UserCheck className="h-6 w-6 text-festive-blue" strokeWidth={1.75} />
      title = 'Ko skenira ovaj poklon?'
      body = 'Odaberite svoje ime kako bismo znali da li ovaj poklon pripada vama.'
      break

    case 'gift_found':
      accentClass = 'bg-festive-green'
      icon = <Gift className="h-6 w-6 text-festive-green" strokeWidth={1.75} />
      title = 'Čestitamo! Pronašli ste svoj poklon!'
      body = `${formatDisplayName(modal.playerName)}, uspješno ste pogodili riječ i ovaj poklon je zaista vaš! Sretna Nova godina!`
      footerNote = 'Ovaj QR kod je sada označen kao preuzet.'
      break

    case 'not_your_gift':
      accentClass = 'bg-festive-blue'
      icon = <CheckCircle2 className="h-6 w-6 text-festive-blue" strokeWidth={1.75} />
      title = 'Ovaj poklon nije vaš'
      body = 'Bravo, uspješno ste pogodili riječ — ali ovaj poklon pripada nekome drugom. Nastavite potragu sa drugim QR kodom!'
      break

    case 'lost':
      accentClass = 'bg-festive-red'
      icon = <XCircle className="h-6 w-6 text-festive-red" strokeWidth={1.75} />
      title = 'Niste uspjeli pogoditi riječ'
      body = 'Potrošili ste svih 6 pokušaja. Pokušajte prvo sa nekim drugim QR kodom, pa se kasnije možete vratiti na ovaj.'
      break

    case 'repeat_blocked':
      accentClass = 'bg-festive-yellow'
      icon = <RotateCw className="h-6 w-6 text-festive-yellow" strokeWidth={1.75} />
      title = 'Pokušajte drugi QR kod'
      body = `${formatDisplayName(modal.playerName)}, vaš prethodni pokušaj je već bio na ovom istom QR kodu. Skenirajte neki drugi poklon, pa se zatim vratite na ovaj.`
      break

    case 'already_claimed':
      accentClass = 'bg-festive-green'
      icon = <Lock className="h-6 w-6 text-festive-green" strokeWidth={1.75} />
      title = 'Poklon je već pronašao vlasnika'
      body = 'Ovaj poklon je već uspješno otkriven i preuzet. Skenirajte neki drugi QR kod!'
      break

    case 'invalid_slug':
      accentClass = 'bg-festive-red'
      icon = <AlertTriangle className="h-6 w-6 text-festive-red" strokeWidth={1.75} />
      title = 'Nevažeći QR kod'
      body = 'Ovaj link ne postoji u sistemu. Provjerite da li ste skenirali ispravan poklon kod.'
      break

    case 'no_words':
      accentClass = 'bg-festive-red'
      icon = <AlertTriangle className="h-6 w-6 text-festive-red" strokeWidth={1.75} />
      title = 'Nema dostupnih riječi'
      body = 'Sve riječi u bazi su trenutno iskorištene. Molimo javite se organizatoru da doda nove riječi.'
      break
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-modal-title"
    >
      <div className="w-full max-w-sm border-2 border-ink bg-paper">
        <div className={`h-1.5 w-full ${accentClass}`} />

        <div className="p-6">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-grid-border bg-snow-bg">
              {icon}
            </div>
            <h2
              id="game-modal-title"
              className="font-display text-lg leading-snug font-bold text-ink"
            >
              {title}
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-muted">{body}</p>

          {modal.type === 'needs_name' && (
            <div className="mt-5 flex flex-col gap-2">
              {modal.recipients.length === 0 ? (
                <p className="border border-festive-red bg-snow-bg px-3 py-2 text-xs text-festive-red">
                  Još uvijek nema unesenih imena u bazi podataka.
                </p>
              ) : (
                <>
                  {modal.recipients.map(({ name, claimed }) =>
                    claimed ? (
                      <button
                        key={name}
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="flex w-full cursor-not-allowed items-center justify-between border border-grid-border bg-snow-bg px-4 py-2.5 text-left text-sm font-semibold text-muted/60"
                      >
                        <span className="line-through">
                          {formatDisplayName(name)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs tracking-wider uppercase">
                          <Lock className="h-3.5 w-3.5" strokeWidth={2} />
                          Zauzeto
                        </span>
                      </button>
                    ) : (
                      <button
                        key={name}
                        type="button"
                        disabled={modal.submitting}
                        onClick={() => onSelectName?.(name)}
                        className="flex w-full items-center justify-between border border-ink bg-paper px-4 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:bg-festive-blue hover:text-white active:bg-festive-blue active:text-white disabled:opacity-50"
                      >
                        <span>{formatDisplayName(name)}</span>
                        <span className="text-xs tracking-wider uppercase opacity-70">
                          Odaberi
                        </span>
                      </button>
                    ),
                  )}

                  {modal.recipients.every((r) => r.claimed) && (
                    <p className="mt-1 border border-grid-border bg-snow-bg px-3 py-2 text-xs text-muted">
                      Sva imena su već odabrana.
                    </p>
                  )}
                </>
              )}

              {modal.error && (
                <p className="mt-1 text-xs font-medium text-festive-red">
                  {modal.error}
                </p>
              )}
            </div>
          )}

          {footerNote && (
            <div className="mt-4 border-t border-grid-border pt-3 text-xs font-medium text-muted">
              {footerNote}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
