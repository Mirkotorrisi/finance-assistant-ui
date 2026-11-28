/**
 * Auth service – the API's /api/auth endpoints. The session is an httpOnly cookie set by the API and sent
 * automatically because every call is same-origin (proxied by the Next.js server).
 */

import { del, get, post } from './http'
import type { ApiToken, AuthStatus, AuthUser, CreatedApiToken, Invite, RegisterInput } from '@/lib/types/auth'

export const authService = {
  /** GET /api/auth/status – whether auth is on and whether registration is open */
  status(): Promise<AuthStatus> {
    return get<AuthStatus>('/api/auth/status')
  },

  /** GET /api/auth/me – 401 when not logged in */
  me(): Promise<AuthUser> {
    return get<AuthUser>('/api/auth/me')
  },

  /** POST /api/auth/login – sets the session cookie */
  login(email: string, password: string): Promise<AuthUser> {
    return post<AuthUser>('/api/auth/login', { email, password })
  },

  /** POST /api/auth/register – the first user needs no invite and becomes admin */
  register(input: RegisterInput): Promise<AuthUser> {
    return post<AuthUser>('/api/auth/register', input)
  },

  /** POST /api/auth/logout – clears the cookie */
  logout(): Promise<unknown> {
    return post('/api/auth/logout', {})
  },

  /** POST /api/auth/logout-all – invalidates every session and token of the user */
  logoutAll(): Promise<unknown> {
    return post('/api/auth/logout-all', {})
  },

  /** POST /api/auth/password */
  changePassword(currentPassword: string, newPassword: string): Promise<unknown> {
    return post('/api/auth/password', { current_password: currentPassword, new_password: newPassword })
  },

  /** GET /api/auth/invites (admin) */
  listInvites(): Promise<Invite[]> {
    return get<Invite[]>('/api/auth/invites')
  },

  /** POST /api/auth/invites (admin) */
  createInvite(email?: string, expiresDays?: number): Promise<Invite> {
    return post<Invite>('/api/auth/invites', { email: email || undefined, expires_days: expiresDays })
  },

  /** DELETE /api/auth/invites/:code (admin) */
  deleteInvite(code: string): Promise<unknown> {
    return del(`/api/auth/invites/${encodeURIComponent(code)}`)
  },

  /** GET /api/auth/tokens – the caller's personal access tokens */
  listTokens(): Promise<ApiToken[]> {
    return get<ApiToken[]>('/api/auth/tokens')
  },

  /** POST /api/auth/tokens – the JWT comes back once */
  createToken(name: string, days: number): Promise<CreatedApiToken> {
    return post<CreatedApiToken>('/api/auth/tokens', { name, days })
  },

  /** DELETE /api/auth/tokens/:id */
  revokeToken(id: string): Promise<unknown> {
    return del(`/api/auth/tokens/${encodeURIComponent(id)}`)
  },

  /** GET /api/auth/users (admin) */
  listUsers(): Promise<AuthUser[]> {
    return get<AuthUser[]>('/api/auth/users')
  },
}
