import { createFileRoute } from '@tanstack/react-router'
import { QrCode } from 'lucide-react'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  return (
    <main className="relative flex h-dvh w-full flex-col overflow-hidden bg-snow-bg">
      <div className="grid h-1 w-full shrink-0 grid-cols-4">
        <div className="bg-festive-red" />
        <div className="bg-festive-green" />
        <div className="bg-festive-yellow" />
        <div className="bg-festive-blue" />
      </div>

      <header className="flex h-12 shrink-0 items-center justify-center border-b border-grid-border bg-paper px-4">
        <h1 className="font-display text-xl font-bold tracking-[0.14em] text-ink">
          BYM RIJEČ
        </h1>
      </header>

      <section className="flex flex-1 items-center justify-center p-5">
        <div className="w-full max-w-sm border-2 border-ink bg-paper">
          <div className="h-1.5 w-full bg-festive-blue" />
          <div className="p-6 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-grid-border bg-snow-bg text-festive-blue">
              <QrCode className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h2 className="font-display text-xl font-bold text-ink">
              Skenirajte QR kod na poklonu
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Svaki poklon ima svoj jedinstveni QR kod. Skenirajte kod kamerom
              telefona, pogodite bosansku riječ od 5 slova i otkrijte da li je
              baš taj poklon vaš.
            </p>
            <div className="mt-5 grid grid-cols-4 gap-1.5 border-t border-grid-border pt-4 text-[11px] font-semibold tracking-wider uppercase">
              <span className="text-festive-red">5 slova</span>
              <span className="text-festive-green">6 pokušaja</span>
              <span className="text-festive-yellow">30 slova</span>
              <span className="text-festive-blue">1 poklon</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
