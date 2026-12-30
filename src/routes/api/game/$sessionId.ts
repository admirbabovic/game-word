import { createFileRoute } from '@tanstack/react-router'
import { getCookie } from '@tanstack/react-start/server'
import {
  BYM_COOKIE_NAME,
  GameError,
  finalizeGameSession,
  submitGuess,
} from '@/server/game-service'

const NO_STORE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const Route = createFileRoute('/api/game/$sessionId')({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        try {
          if (!UUID_REGEX.test(params.sessionId)) {
            return new Response(
              JSON.stringify({ error: 'Nevažeći ID igre.' }),
              { status: 400, headers: NO_STORE_HEADERS },
            )
          }

          const body = (await request.json().catch(() => ({}))) as {
            guess?: unknown
          }
          const rawGuess = typeof body.guess === 'string' ? body.guess : ''
          const cookieName = getCookie(BYM_COOKIE_NAME)

          const result = await submitGuess(
            params.sessionId,
            cookieName,
            rawGuess,
          )

          return new Response(JSON.stringify(result), {
            status: 200,
            headers: NO_STORE_HEADERS,
          })
        } catch (err) {
          if (err instanceof GameError) {
            return new Response(
              JSON.stringify({ error: err.message, code: err.code }),
              { status: err.status, headers: NO_STORE_HEADERS },
            )
          }
          console.error('[POST /api/game/$sessionId]', err)
          return new Response(
            JSON.stringify({ error: 'Greška pri provjeri riječi.' }),
            { status: 500, headers: NO_STORE_HEADERS },
          )
        }
      },

      PATCH: async ({ params }) => {
        try {
          if (!UUID_REGEX.test(params.sessionId)) {
            return new Response(
              JSON.stringify({ error: 'Nevažeći ID igre.' }),
              { status: 400, headers: NO_STORE_HEADERS },
            )
          }

          const cookieName = getCookie(BYM_COOKIE_NAME)
          const result = await finalizeGameSession(params.sessionId, cookieName)

          return new Response(JSON.stringify(result), {
            status: 200,
            headers: NO_STORE_HEADERS,
          })
        } catch (err) {
          if (err instanceof GameError) {
            return new Response(
              JSON.stringify({ error: err.message, code: err.code }),
              { status: err.status, headers: NO_STORE_HEADERS },
            )
          }
          console.error('[PATCH /api/game/$sessionId]', err)
          return new Response(
            JSON.stringify({ error: 'Greška pri završavanju igre.' }),
            { status: 500, headers: NO_STORE_HEADERS },
          )
        }
      },
    },
  },
})
