'use client'

import Link from 'next/link'
import { Suspense, useEffect, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { AuthCard, FormError } from '@/components/account/AuthCard'
import { useAuth } from '@/components/layout/AuthGate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { inviteRequired, redirectTarget } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'
import { authService } from '@/lib/services/auth.service'
import { ApiError } from '@/lib/services/http'
import { setWorkspaceId } from '@/lib/workspace'

function LoginForm() {
  const { t } = useTranslation()
  const router = useRouter()
  const search = useSearchParams()
  const { mode, status, user, loading, refresh } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const next = redirectTarget(search?.get('next'))

  // already logged in, or an API that asks for no login: nothing to do here
  useEffect(() => {
    if (!loading && (mode === 'off' || user)) router.replace(next)
  }, [loading, mode, user, next, router])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await authService.login(email.trim(), password)
      setWorkspaceId(undefined) // land in the account's own default project, not the one of the previous visitor
      await refresh()
      router.replace(next)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setError(t('auth.login.invalid'))
      else if (err instanceof ApiError && err.status === 429) setError(t('auth.login.tooMany'))
      else setError(err instanceof Error ? err.message : t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  const registerHint = status && !inviteRequired(status) ? t('auth.login.firstUser') : t('auth.login.inviteHint')

  return (
    <AuthCard
      title={t('auth.login.title')}
      description={t('auth.login.subtitle')}
      footer={
        <>
          {registerHint}{' '}
          <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t('auth.login.register')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">{t('auth.fields.email')}</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t('auth.fields.password')}</Label>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy || !email || !password}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t('auth.login.action')}
        </Button>
      </form>
    </AuthCard>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}
