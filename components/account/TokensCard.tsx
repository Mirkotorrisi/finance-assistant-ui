'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, KeyRound, Loader2, Trash2 } from 'lucide-react'
import { FormError } from '@/components/account/AuthCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTranslation } from '@/lib/i18n'
import { authService } from '@/lib/services/auth.service'
import type { ApiToken, CreatedApiToken } from '@/lib/types/auth'

function formatDay(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(locale)
}

/** Personal access tokens: for the Claude Code plugin (`FINANCE_AUTH_TOKEN`) and scripts. */
export function TokensCard() {
  const { t, locale } = useTranslation()
  const [tokens, setTokens] = useState<ApiToken[]>([])
  const [name, setName] = useState('')
  const [days, setDays] = useState('90')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedApiToken | null>(null)
  const [copied, setCopied] = useState(false)
  const localeCode = locale === 'it' ? 'it-IT' : 'en-GB'

  const refresh = useCallback(() => authService.listTokens().then(setTokens).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))), [])
  useEffect(() => {
    void refresh()
  }, [refresh])

  const create = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const token = await authService.createToken(name.trim(), Math.max(1, Number(days) || 90))
      setCreated(token)
      setCopied(false)
      setName('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.error'))
    } finally {
      setBusy(false)
    }
  }

  const revoke = async (id: string) => {
    setError(null)
    try {
      await authService.revokeToken(id)
      if (created?.id === id) setCreated(null)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.error'))
    }
  }

  const copy = async () => {
    if (!created) return
    try {
      await navigator.clipboard.writeText(created.token)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const active = tokens.filter((tk) => !tk.revoked_at)

  return (
    <Card className="lift">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} /> {t('account.tokens.title')}
        </CardTitle>
        <CardDescription>{t('account.tokens.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={create} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[12rem] flex-1 space-y-1.5">
            <Label htmlFor="tk-name">{t('account.tokens.name')}</Label>
            <Input id="tk-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('account.tokens.namePlaceholder')} required />
          </div>
          <div className="w-28 space-y-1.5">
            <Label htmlFor="tk-days">{t('account.tokens.days')}</Label>
            <Input id="tk-days" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy || !name.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t('account.tokens.create')}
          </Button>
        </form>

        {created && (
          <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
            <p className="text-sm font-medium">{t('account.tokens.createdTitle', { name: created.name })}</p>
            <p className="text-xs text-muted-foreground">{t('account.tokens.createdHint')}</p>
            <div className="flex items-center gap-2">
              <code className="num flex-1 overflow-x-auto rounded-md border border-border bg-card px-2 py-1.5 text-xs">{created.token}</code>
              <Button size="sm" variant="outline" onClick={copy} aria-label={t('account.tokens.copy')}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <pre className="overflow-x-auto rounded-md border border-border bg-card px-2 py-1.5 text-xs text-muted-foreground">
              {`export FINANCE_AUTH_TOKEN=${created.token.slice(0, 12)}…`}
            </pre>
          </div>
        )}

        <FormError message={error} />

        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('account.tokens.none')}</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {active.map((tk) => (
              <li key={tk.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="flex-1 truncate font-medium">{tk.name}</span>
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {t('account.tokens.expires', { date: formatDay(tk.expires_at, localeCode) })}
                </span>
                {tk.last_used_at ? (
                  <Badge variant="outline">{t('account.tokens.lastUsed', { date: formatDay(tk.last_used_at, localeCode) })}</Badge>
                ) : (
                  <Badge variant="outline">{t('account.tokens.neverUsed')}</Badge>
                )}
                <Button size="sm" variant="ghost" onClick={() => revoke(tk.id)} aria-label={t('account.tokens.revoke')}>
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
