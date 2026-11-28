'use client'

/**
 * Who is logged in, and the gate that sends visitors to /login when the API requires a session.
 *
 * On mount `GET /api/auth/status` says whether auth is on. With auth off (the default locally, or an older API
 * without the endpoint) nothing changes: the app works with the client-side id as before. With auth on, `GET
 * /api/auth/me` identifies the user; a 401 outside the login flow redirects to `/login?next=...`. Until that is
 * settled nothing of the app is rendered, so a logged-out visitor never sees a flash of it.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { isPublicPath, loginUrl, modeFromStatus, needsLogin } from '@/lib/auth'
import { ApiError } from '@/lib/services/http'
import { authService } from '@/lib/services/auth.service'
import type { AuthMode, AuthStatus, AuthUser } from '@/lib/types/auth'
import { setWorkspaceId } from '@/lib/workspace'

interface AuthContextValue {
  /** `off` until the status is known, so callers never gate on a guess. */
  mode: AuthMode
  status: AuthStatus | null
  user: AuthUser | null
  /** `true` while status / me are being fetched for the first time. */
  loading: boolean
  /** Re-read status and user (after a login or registration). */
  refresh: () => Promise<void>
  /** Clear the session cookie and go to the login page. */
  logout: () => Promise<void>
}

const OFF: AuthContextValue = {
  mode: 'off',
  status: null,
  user: null,
  loading: false,
  refresh: async () => undefined,
  logout: async () => undefined,
}

const AuthContext = createContext<AuthContextValue>(OFF)

/** The logged-in user (null with auth off or when not logged in). Safe outside the provider: auth off. */
export function useAuth(): AuthContextValue {
  return useContext(AuthContext)
}

async function readStatus(): Promise<{ status: AuthStatus | null; mode: AuthMode }> {
  try {
    const status = await authService.status()
    return { status, mode: modeFromStatus(status) }
  } catch (err) {
    // an API without the endpoint (404) or not reachable yet: behave as before (auth off)
    return { status: null, mode: modeFromStatus(null, err instanceof ApiError ? err.status : undefined) }
  }
}

async function readUser(): Promise<AuthUser | null> {
  try {
    return await authService.me()
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 404)) return null
    throw err
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ status: AuthStatus | null; mode: AuthMode; user: AuthUser | null; loading: boolean }>({
    status: null,
    mode: 'off',
    user: null,
    loading: true,
  })
  const router = useRouter()

  const refresh = useCallback(async () => {
    const { status, mode } = await readStatus()
    let user: AuthUser | null = null
    if (mode === 'on') {
      try {
        user = await readUser()
      } catch {
        user = null
      }
    }
    setState({ status, mode, user, loading: false })
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // the cookie may already be gone; the login page is the right place either way
    }
    setWorkspaceId(undefined)
    setState((s) => ({ ...s, user: null }))
    router.replace('/login')
  }, [router])

  const value = useMemo<AuthContextValue>(
    () => ({ mode: state.mode, status: state.status, user: state.user, loading: state.loading, refresh, logout }),
    [state, refresh, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * Renders its children only when the visitor may see them. Pages of the login flow always render; with auth on a
 * visitor without a session is redirected to /login (and nothing is rendered meanwhile).
 */
export function AuthGate({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const { mode, user, loading } = useAuth()
  const pathname = usePathname() || '/'
  const search = useSearchParams()
  const router = useRouter()

  const mustLogin = !loading && needsLogin(mode, user, pathname)
  useEffect(() => {
    if (mustLogin) {
      const query = search?.toString()
      router.replace(loginUrl(pathname, query ? `?${query}` : ''))
    }
  }, [mustLogin, pathname, search, router])

  if (isPublicPath(pathname)) return <>{children}</>
  if (loading || mustLogin) return <>{fallback}</>
  return <>{children}</>
}
