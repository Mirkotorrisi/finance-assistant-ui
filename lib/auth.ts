/**
 * Pure helpers of the login flow (no React, no fetch), tested with `npm test`.
 */

import type { AuthMode, AuthStatus, AuthUser } from '@/lib/types/auth'

/** Pages that are reachable without a session (the login flow itself). */
export const PUBLIC_PATHS = ['/login', '/register']

export const MIN_PASSWORD_LENGTH = 10

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

/**
 * What `GET /api/auth/status` tells us. An API without the endpoint (404, older version) or one that cannot be
 * reached is treated as auth off: the app then works exactly as before, with the client-side id.
 */
export function modeFromStatus(status: AuthStatus | null | undefined, errorStatus?: number): AuthMode {
  if (status && status.mode === 'on') return 'on'
  if (errorStatus === 404) return 'off'
  return 'off'
}

/** Whether the current visitor must be sent to the login page. */
export function needsLogin(mode: AuthMode, user: AuthUser | null, pathname: string): boolean {
  if (mode !== 'on') return false
  if (isPublicPath(pathname)) return false
  return user === null
}

/** The login URL that brings the visitor back to where they were. */
export function loginUrl(pathname: string, search = ''): string {
  const target = pathname + (search || '')
  if (!target || target === '/' || isPublicPath(pathname)) return '/login'
  return `/login?next=${encodeURIComponent(target)}`
}

/** Where to go after a login: the `next` parameter, but only a same-site path (never an external URL). */
export function redirectTarget(next: string | null | undefined, fallback = '/chat'): string {
  if (!next) return fallback
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('://')) return fallback
  if (isPublicPath(next)) return fallback
  return next
}

/** Whether registration needs an invite code (everyone but the very first user). */
export function inviteRequired(status: AuthStatus | null): boolean {
  if (!status) return true
  return status.registration !== 'open'
}

export type PasswordProblem = 'too_short' | 'mismatch' | null

export function passwordProblem(password: string, confirm?: string): PasswordProblem {
  if (password.length < MIN_PASSWORD_LENGTH) return 'too_short'
  if (confirm !== undefined && confirm !== password) return 'mismatch'
  return null
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

/** One or two letters for the avatar, from the name else the email. */
export function initials(user: Pick<AuthUser, 'display_name' | 'email'>): string {
  const name = (user.display_name || '').trim()
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean)
    return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2)).toUpperCase()
  }
  return user.email.slice(0, 2).toUpperCase()
}
