/** Types of the API's `/api/auth/*` endpoints (see docs/dev/piano-online.md). */

export type AuthMode = 'off' | 'on'

export interface AuthStatus {
  mode: AuthMode
  /** `open` until the first user registers (they become admin), `invite` afterwards. */
  registration: 'open' | 'invite'
  has_users: boolean
}

export interface AuthUser {
  id: string
  email: string
  display_name: string | null
  is_admin: boolean
  created_at: string
  last_login_at?: string | null
  disabled?: boolean
}

export interface RegisterInput {
  email: string
  password: string
  display_name?: string
  invite_code?: string
}

export interface Invite {
  code: string
  email: string | null
  created_at: string
  expires_at: string | null
  used_by: string | null
  used_at: string | null
}

export interface ApiToken {
  id: string
  name: string
  created_at: string
  expires_at: string
  last_used_at: string | null
  revoked_at: string | null
}

/** The response of `POST /api/auth/tokens`: the JWT is returned once and never again. */
export interface CreatedApiToken extends ApiToken {
  token: string
}
