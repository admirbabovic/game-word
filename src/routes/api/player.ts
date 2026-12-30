import { createFileRoute } from '@tanstack/react-router'
import { setCookie } from '@tanstack/react-start/server'
import {
  BYM_COOKIE_NAME,
  GameError,
  getRecipientOptions,
  registerPlayer,
} from '@/server/game-service'

const NO_STORE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
}

export const Route = createFileRoute('/api/player')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json().catch(() => ({}))) as {
            name?: unknown
          }
          const rawName = typeof body.name === 'string' ? body.name : ''
          const normalizedName = await registerPlayer(rawName)

          const forwardedProto = request.headers.get('x-forwarded-proto')
          const isHttps =
            forwardedProto === 'https' || request.url.startsWith('https://')

          setCookie(BYM_COOKIE_NAME, normalizedName, {
            path: '/',
            httpOnly: true,
            sameSite: 'lax',
            secure: isHttps,
            maxAge: 60 * 60 * 24 * 365,
          })

          return new Response(
            JSON.stringify({ ok: true, name: normalizedName }),
            {
              status: 200,
              headers: NO_STORE_HEADERS,
            },
          )
        } catch (err) {
          if (err instanceof GameError) {
            const payload: Record<string, unknown> = {
              error: err.message,
              code: err.code,
            }
            if (err.code === 'NAME_ALREADY_CLAIMED') {
              payload.recipients = await getRecipientOptions().catch(() => undefined)
            }
            return new Response(JSON.stringify(payload), {
              status: err.status,
              headers: NO_STORE_HEADERS,
            })
          }
          console.error('[POST /api/player]', err)
          return new Response(
            JSON.stringify({ error: 'Greška na serveru. Pokušajte ponovo.' }),
            {
              status: 500,
              headers: NO_STORE_HEADERS,
            },
          )
        }
      },
    },
  },
})
