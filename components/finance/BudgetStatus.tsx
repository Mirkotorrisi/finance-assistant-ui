'use client'

/**
 * Generative component and dashboard card: the blueprint's budgets against the month's flows (yearly budgets against
 * the calendar year). Self-fetching from GET /api/reports/budgets; the arithmetic (status, pace) is the API's.
 */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Target } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { financialSummaryService } from '@/lib/services/financial-summary.service'
import { formatCurrency } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'
import type { BudgetItem, BudgetReport } from '@/lib/types/financial-summary'

interface BudgetStatusProps {
  title?: string
  params?: { month?: string }
  /** On the dashboard: render nothing when the blueprint has no budgets (the chat shows the empty state instead). */
  hideWhenEmpty?: boolean
}

const BAR: Record<BudgetItem['status'], string> = {
  ok: 'bg-positive',
  on_track: 'bg-positive',
  reached: 'bg-positive',
  warning: 'bg-warning',
  behind: 'bg-warning',
  over: 'bg-destructive',
}

const BADGE: Record<BudgetItem['status'], string> = {
  ok: 'border-positive/40 text-positive',
  on_track: 'border-positive/40 text-positive',
  reached: 'border-positive/40 text-positive',
  warning: 'border-warning/50 text-warning',
  behind: 'border-warning/50 text-warning',
  over: 'border-destructive/50 text-destructive',
}

function monthTitle(month: string, locale: string): string {
  const [y, m] = month.split('-').map(Number)
  const label = new Date(y, m - 1, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function BudgetStatus({ title, params, hideWhenEmpty = false }: BudgetStatusProps) {
  const { t, locale } = useTranslation()
  const localeCode = locale === 'en' ? 'en-US' : 'it-IT'
  const [report, setReport] = useState<BudgetReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const month = params?.month

  useEffect(() => {
    let cancelled = false
    const load = () =>
      financialSummaryService
        .getBudgets(month)
        .then((r) => {
          if (cancelled) return
          setReport(r)
          setError(null)
        })
        .catch((err) => !cancelled && setError(err instanceof Error ? err.message : t('budgets.error')))
        .finally(() => !cancelled && setLoaded(true))
    void load()
    const events = ['transactions-updated', 'workspace-changed', 'blueprint-saved']
    events.forEach((e) => window.addEventListener(e, load))
    return () => {
      cancelled = true
      events.forEach((e) => window.removeEventListener(e, load))
    }
  }, [month, t])

  const items = report?.items ?? []
  if (hideWhenEmpty && (!loaded || error || items.length === 0)) return null

  const heading = title ?? (report ? t('budgets.titleMonth', { month: monthTitle(report.month, localeCode) }) : t('budgets.title'))
  const currency = report?.currency ?? 'EUR'

  return (
    <Card className={hideWhenEmpty ? 'enter' : undefined} style={hideWhenEmpty ? ({ '--i': 4 } as React.CSSProperties) : undefined}>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <Target className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
          {heading}
        </CardTitle>
        <Link href="/blueprint" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t('budgets.open')}
        </Link>
      </CardHeader>
      <CardContent>
        {!loaded ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="shimmer h-12 rounded bg-muted" />
            ))}
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('budgets.empty')}</p>
        ) : (
          <ul className="space-y-4">
            {items.map((b) => {
              const fill = Math.min(100, Math.round(b.ratio * 100))
              const marker = Math.min(100, Math.round(b.elapsed * 100))
              const diff = Math.abs(b.remaining)
              const tail =
                b.flow === 'income'
                  ? b.status === 'reached'
                    ? null
                    : t('budgets.toGo', { amount: formatCurrency(diff, currency) })
                  : b.status === 'over'
                    ? t('budgets.overBy', { amount: formatCurrency(diff, currency) })
                    : t('budgets.remaining', { amount: formatCurrency(diff, currency) })
              return (
                <li key={b.key} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <div className="min-w-0">
                      <span className="text-sm font-medium">{b.label || b.target_label}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {b.label && b.label !== b.target_label ? `${b.target_label} · ` : ''}
                        {t(b.period === 'yearly' ? 'budgets.yearly' : 'budgets.monthly')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="num text-sm tabular-nums">
                        {t(b.flow === 'income' ? 'budgets.earnedOf' : 'budgets.spentOf', {
                          spent: formatCurrency(b.spent, currency),
                          amount: formatCurrency(b.amount, currency),
                        })}
                      </span>
                      <Badge variant="outline" className={`text-[11px] ${BADGE[b.status] ?? ''}`}>
                        {t(`budgets.status.${b.status}`)}
                      </Badge>
                    </div>
                  </div>
                  <div
                    className="relative h-2 w-full overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={fill}
                    title={t(`budgets.pace.${b.pace}`, { expected: formatCurrency(b.expected, currency) })}
                  >
                    <div className={`h-full rounded-full transition-[width] duration-500 ${BAR[b.status] ?? 'bg-primary'}`} style={{ width: `${fill}%` }} />
                    {marker > 0 && marker < 100 && (
                      <div aria-hidden="true" className="absolute inset-y-0 w-px bg-foreground/50" style={{ left: `${marker}%` }} />
                    )}
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                    <span>{tail}</span>
                    {b.coverage && b.coverage.total > 0 && b.coverage.reviewed_share < 0.999 && (
                      <span>{t('budgets.coverage', { percent: `${Math.round(b.coverage.reviewed_share * 100)}%` })}</span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
