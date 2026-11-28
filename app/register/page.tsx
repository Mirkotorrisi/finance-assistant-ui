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
import { MIN_PASSWORD_LENGTH, inviteRequired, isValidEmail, passwordProblem, redirectTarget } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'
import { authService } from '@/lib/services/auth.service'
import { ApiError } from '@/lib/services/http'
import { setWorkspaceId } from '@/lib/workspace'

function RegisterForm() {
  const { t } = useTranslation()
  const router = useRouter()
  const search = useSearchParams()
  const { mode, status, user, loading, refresh } = useAuth()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [invite, setInvite] = useState(search?.get('invite') ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const next = redirectTarget(search?.get('next'))
  const needsInvite = inviteRequired(status)

  useEffect(() => {
    if (!loading && (mode === 'off' || user)) router.replace(next)
  }, [loading, mode, user, next, router])

  const problem = passwordProblem(password, confirm)
  const canSubmit = isValidEmail(email) && !problem && (!needsInvite || invite.trim().length > 0)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError(null)
    try {
      await authService.register({
        email: email.trim(),
        password,
        display_name: name.trim() || undefined,
        invite_code: needsInvite ? invite.trim() : undefined,
      })
      setWorkspaceId(undefined)
      await refresh()
      router.replace(next)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError(t('auth.register.taken'))
      else if (err instanceof ApiError && (err.status === 403 || err.status === 400)) setError(err.message || t('auth.register.badInvite'))
      else setError(err instanceof Error ? err.message : t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title={t('auth.register.title')}
      description={needsInvite ? t('auth.register.subtitleInvite') : t('auth.register.subtitleFirst')}
      footer={
        <>
          {t('auth.register.haveAccount')}{' '}
          <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t('auth.register.login')}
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
          <Label htmlFor="name">{t('auth.fields.name')}</Label>
          <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t('auth.fields.password')}</Label>
          <Input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="text-xs text-muted-foreground">{t('auth.fields.passwordHint', { n: MIN_PASSWORD_LENGTH })}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">{t('auth.fields.confirm')}</Label>
          <Input id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {confirm && problem === 'mismatch' && <p className="text-xs text-destructive">{t('auth.fields.mismatch')}</p>}
        </div>
        {needsInvite && (
          <div className="space-y-1.5">
            <Label htmlFor="invite">{t('auth.fields.invite')}</Label>
            <Input id="invite" required value={invite} onChange={(e) => setInvite(e.target.value)} className="font-mono" />
            <p className="text-xs text-muted-foreground">{t('auth.fields.inviteHint')}</p>
          </div>
        )}
        <FormError message={error} />
        <Button type="submit" className="w-full" disabled={busy || !canSubmit}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t('auth.register.action')}
        </Button>
      </form>
    </AuthCard>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  )
}
