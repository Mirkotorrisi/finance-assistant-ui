import type { MetadataRoute } from 'next'

/**
 * Web app manifest: lets a phone install the UI as a home-screen app (iOS Safari "Add to Home Screen", Android
 * Chrome "Install"). The app still needs the services to be reachable (the Mac over Tailscale, or the hosted stack):
 * there is no service worker, so nothing works offline. Served at /manifest.webmanifest and linked by Next.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Finance Assistant',
    short_name: 'Finance',
    description: 'Conti, spese, patrimonio e portafoglio, con un assistente che risponde in chat.',
    lang: 'it',
    start_url: '/chat',
    scope: '/',
    display: 'standalone',
    background_color: '#f7f7f8',
    theme_color: '#f7f7f8',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
