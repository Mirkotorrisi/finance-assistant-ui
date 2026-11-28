/**
 * Base URL of the agent gateway (chat, statement/Amazon jobs, bank connections).
 *
 * In the browser it is `/gateway`, a path the Next.js server proxies to the gateway (see next.config.mjs), so the
 * session cookie travels with every call. `NEXT_PUBLIC_LLM_API_BASE_URL` overrides it (static export, or a gateway
 * reached directly). On the server the internal URL is used.
 */
export const GATEWAY_BASE_URL: string =
  (typeof window === 'undefined'
    ? process.env.LLM_API_BASE_URL ?? process.env.GATEWAY_INTERNAL_URL ?? 'http://127.0.0.1:8000'
    : process.env.NEXT_PUBLIC_LLM_API_BASE_URL ?? '/gateway'
  ).replace(/\/$/, '')

/** Resolve a gateway path to an absolute URL (relative bases need the page origin for `new URL`). */
export function gatewayUrl(path: string): URL {
  const base = GATEWAY_BASE_URL.startsWith('/') && typeof window !== 'undefined' ? window.location.origin + GATEWAY_BASE_URL : GATEWAY_BASE_URL
  return new URL(`${base}${path}`)
}
