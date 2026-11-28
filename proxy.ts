/**
 * Reverse proxy to the other two services, evaluated per request.
 *
 * The browser talks only to this origin: `/api/*` goes to finance-assistant-api and `/gateway/*` to the agent
 * gateway, so the session cookie is same-origin and no CORS is involved. This lives here and not in
 * `next.config.mjs` `rewrites()` because those are resolved once, at build time: the Docker image would carry the
 * build machine's URLs. Here `API_INTERNAL_URL` / `GATEWAY_INTERNAL_URL` are read when the request arrives, so the
 * same image runs anywhere (compose, a PaaS) with plain runtime environment variables.
 */

import { NextResponse, type NextRequest } from 'next/server'

function target(envName: string, fallback: string): string {
  return (process.env[envName] ?? fallback).replace(/\/$/, '')
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (pathname === '/api/health') {
    // the API's health check lives at /health, outside /api
    return NextResponse.rewrite(new URL(`${target('API_INTERNAL_URL', 'http://127.0.0.1:8080')}/health${search}`))
  }
  if (pathname.startsWith('/api/')) {
    return NextResponse.rewrite(new URL(`${target('API_INTERNAL_URL', 'http://127.0.0.1:8080')}${pathname}${search}`))
  }
  if (pathname.startsWith('/gateway/')) {
    const rest = pathname.slice('/gateway'.length)
    return NextResponse.rewrite(new URL(`${target('GATEWAY_INTERNAL_URL', 'http://127.0.0.1:8000')}${rest}${search}`))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*', '/gateway/:path*'],
}
