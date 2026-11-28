'use client'

import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { FormError } from '@/components/account/AuthCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MIN_PASSWORD_LENGTH, passwordProblem } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'
import { authService } from '@/lib/services/auth.service'
import { ApiError } from '@/lib/services/http'

export function PasswordForm() {
  const { t } = useTranslation()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const problem = passwordProblem(password, confirm)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (problem || !current) return
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      await authService.changePassword(current, password)
      setCurrent('')
      setPassword('')
      setConfirm('')
      setDone(true)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) setError(t('account.password.wrong'))
      else setError(err instanceof Error ? err.message : t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="lift">
      <CardHeader>
        <CardTitle>{t('account.password.title')}</CardTitle>
        <CardDescription>{t('account.password.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="pw-current">{t('account.password.current')}</Label>
            <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pw-new">{t('account.password.new')}</Label>
              <Input id="pw-new" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-confirm">{t('auth.fields.confirm')}</Label>
              <Input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t('auth.fields.passwordHint', { n: MIN_PASSWORD_LENGTH })}</p>
          {confirm && problem === 'mismatch' && <p className="text-xs text-destructive">{t('auth.fields.mismatch')}</p>}
          <FormError message={error} />
          {done && <p className="text-sm text-positive">{t('account.password.done')}</p>}
          <Button type="submit" disabled={busy || !current || Boolean(problem)}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t('account.password.action')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
