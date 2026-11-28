'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, Loader2, Trash2, UsersRound, Ticket } from 'lucide-react'
import { FormError } from '@/components/account/AuthCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTranslation } from '@/lib/i18n'
import { authService } from '@/lib/services/auth.service'
import type { AuthUser, Invite } from '@/lib/types/auth'

function formatDay(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(locale)
}

function registrationLink(code: string): string {
  if (typeof window === 'undefined') return `/register?invite=${encodeURIComponent(code)}`
  return `${window.location.origin}/register?invite=${encodeURIComponent(code)}`
}

/** Invites (admin): who may register. */
export function InvitesCard() {
  const { t, locale } = useTranslation()
  const localeCode = locale === 'it' ? 'it-IT' : 'en-GB'
  const [invites, setInvites] = useState<Invite[]>([])
  const [email, setEmail] = useState('')
  const [days, setDays] = useState('14')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const refresh = useCallback(() => authService.listInvites().then(setInvites).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))), [])
  useEffect(() => {
    void refresh()
  }, [refresh])

  const create = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await authService.createInvite(email.trim() || undefined, Number(days) || undefined)
      setEmail('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (code: string) => {
    setError(null)
    try {
      await authService.deleteInvite(code)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.error'))
    }
  }

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(registrationLink(code))
      setCopied(code)
      setTimeout(() => setCopied(null), 1500)
    } catch {
      setCopied(null)
    }
  }

  return (
    <Card className="lift">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} /> {t('account.invites.title')}
        </CardTitle>
        <CardDescription>{t('account.invites.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={create} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[12rem] flex-1 space-y-1.5">
            <Label htmlFor="inv-email">{t('account.invites.email')}</Label>
            <Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('account.invites.emailPlaceholder')} />
          </div>
          <div className="w-28 space-y-1.5">
            <Label htmlFor="inv-days">{t('account.invites.days')}</Label>
            <Input id="inv-days" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t('account.invites.create')}
          </Button>
        </form>
        <FormError message={error} />
        {invites.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('account.invites.none')}</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {invites.map((inv) => (
              <li key={inv.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <code className="num text-xs">{inv.code}</code>
                <span className="flex-1 truncate text-muted-foreground">{inv.email || t('account.invites.anyEmail')}</span>
                {inv.used_at ? (
                  <Badge variant="outline">{t('account.invites.used', { date: formatDay(inv.used_at, localeCode) })}</Badge>
                ) : (
                  <Badge variant="outline">{inv.expires_at ? t('account.invites.expires', { date: formatDay(inv.expires_at, localeCode) }) : t('account.invites.noExpiry')}</Badge>
                )}
                {!inv.used_at && (
                  <Button size="sm" variant="outline" onClick={() => copy(inv.code)} aria-label={t('account.invites.copyLink')}>
                    {copied === inv.code ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => remove(inv.code)} aria-label={t('account.invites.delete')}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** Users (admin): who has an account. */
export function UsersCard() {
  const { t, locale } = useTranslation()
  const localeCode = locale === 'it' ? 'it-IT' : 'en-GB'
  const [users, setUsers] = useState<AuthUser[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    authService
      .listUsers()
      .then(setUsers)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  return (
    <Card className="lift">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UsersRound className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} /> {t('account.users.title')}
        </CardTitle>
        <CardDescription>{t('account.users.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <FormError message={error} />
        <ul className="divide-y divide-border rounded-md border border-border">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
              <span className="font-medium">{u.display_name || u.email}</span>
              {u.display_name && <span className="truncate text-muted-foreground">{u.email}</span>}
              <span className="ml-auto text-xs text-muted-foreground">{t('account.users.since', { date: formatDay(u.created_at, localeCode) })}</span>
              {u.is_admin && <Badge>{t('auth.menu.admin')}</Badge>}
              {u.disabled && <Badge variant="outline">{t('account.users.disabled')}</Badge>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
