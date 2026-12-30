import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover',
      },
      { title: 'BYM Riječ — Novogodišnja potraga za poklonima' },
      { name: 'theme-color', content: '#eef3f8' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootDocument,
})

function RootDocument() {
  return (
    <html lang="bs">
      <head>
        <HeadContent />
      </head>
      <body className="bg-snow-bg text-ink antialiased">
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
