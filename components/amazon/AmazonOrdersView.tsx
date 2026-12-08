'use client'

/**
 * The "orders from emails" section of the Amazon page: tiles, status chips, year and text filters, a retry button
 * for the pending matches, and the table of orders (phone rules); a row opens the detail dialog (`?order=` in the
 * URL, like `?doc=` on the Documents page).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Link2, Loader2, Mail, RefreshCw, Search } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, frozenLeft, frozenRight, phoneHidden, tableBleed } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { AmazonOrderDetail } from '@/components/amazon/AmazonOrderDetail'
import { statusBadgeClass } from '@/components/finance/AmazonOrdersList'
import { amazonOrdersService } from '@/lib/services/amazon-orders.service'
import { orderDate, orderStatusTone, orderYears, productsLabel } from '@/lib/amazon-orders'
import { formatCurrency, formatDateShort } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { AmazonOrder, AmazonOrderStatus, AmazonOrderSummary } from '@/lib/types/amazon-orders'
import { useTranslation } from '@/lib/i18n'

const STATUS_FILTERS: Array<AmazonOrderStatus | ''> = ['', 'matched', 'unmatched', 'ambiguous']

function Tile({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'positive' | 'warning' }) {
  const toneCls = tone === 'positive' ? 'text-positive' : tone === 'warning' ? 'text-warning' : ''
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('num mt-1 text-lg font-semibold tabular-nums', toneCls)}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function AmazonOrdersView() {
  const { t } = useTranslation()
  const router = useRouter()
  const search = useSearchParams()
  const [orders, setOrders] = useState<AmazonOrder[]>([])
  const [summary, setSummary] = useState<AmazonOrderSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<AmazonOrderStatus | ''>('')
  const [year, setYear] = useState('')
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [rematching, setRematching] = useState(false)
  const [rematchNote, setRematchNote] = useState<string | null>(null)
  const openId = search.get('order')

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(handle)
  }, [query])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [list, sum] = await Promise.all([
        amazonOrdersService.list({ status: status || undefined, year: year ? Number(year) : undefined, query: debounced || undefined, limit: 500 }),
        amazonOrdersService.summary(),
      ])
      setOrders(list)
      setSummary(sum)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('amazonOrders.error'))
    } finally {
      setLoading(false)
    }
  }, [status, year, debounced, t])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const refresh = () => void load()
    window.addEventListener('workspace-changed', refresh)
    return () => window.removeEventListener('workspace-changed', refresh)
  }, [load])

  // the years come from an unfiltered view of the data, so the select does not shrink as you filter
  const [allOrders, setAllOrders] = useState<AmazonOrder[]>([])
  useEffect(() => {
    amazonOrdersService.list({ limit: 500 }).then(setAllOrders).catch(() => setAllOrders([]))
  }, [summary])
  const years = useMemo(() => orderYears(allOrders), [allOrders])

  function open(id: number | null) {
    const params = new URLSearchParams(search.toString())
    if (id === null) params.delete('order')
    else params.set('order', String(id))
    router.replace(`/amazon${params.toString() ? `?${params}` : ''}`)
  }

  async function rematch() {
    setRematching(true)
    setRematchNote(null)
    try {
      const result = await amazonOrdersService.rematch()
      setRematchNote(t('amazonOrders.rematchResult', { matched: result.matched, checked: result.checked }))
      if (result.matched > 0) window.dispatchEvent(new Event('transactions-updated'))
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('amazonOrders.error'))
    } finally {
      setRematching(false)
    }
  }

  const chip = (value: AmazonOrderStatus | '', label: string, count?: number) => (
    <button
      key={value || '__all'}
      type="button"
      onClick={() => setStatus(value)}
      className={cn(
        'press inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
        status === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border/70 bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {label}
      {count !== undefined && <span className={cn('num tabular-nums', status === value ? 'opacity-80' : 'text-muted-foreground/70')}>{count}</span>}
    </button>
  )

  const chipCount = (value: AmazonOrderStatus | ''): number | undefined => {
    if (!summary) return undefined
    return value === '' ? summary.orders : summary[value]
  }

  const nothingYet = !loading && !error && summary !== null && summary.orders === 0 && summary.ignored === 0

  return (
    <div className="space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Mail className="h-4 w-4 text-muted-foreground" />
          {t('amazonOrders.title')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('amazonOrders.subtitle')}</p>
      </div>

      {summary && !nothingYet && (
        <div className="enter grid grid-cols-3 gap-3" style={{ '--i': 0 } as React.CSSProperties}>
          <Tile label={t('amazonOrders.tiles.orders')} value={String(summary.orders)} />
          <Tile label={t('amazonOrders.tiles.matched')} value={String(summary.matched)} hint={formatCurrency(summary.amount_matched)} tone="positive" />
          <Tile
            label={t('amazonOrders.tiles.pending')}
            value={String(summary.unmatched + summary.ambiguous)}
            hint={t('amazonOrders.tiles.pendingHint', { amount: formatCurrency(summary.amount_pending) })}
            tone={summary.unmatched + summary.ambiguous > 0 ? 'warning' : undefined}
          />
        </div>
      )}

      {nothingYet ? (
        <div className="rounded-xl border border-dashed border-border/70 p-10 text-center">
          <Mail className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t('amazonOrders.empty')}</p>
        </div>
      ) : (
        <>
          <div className="enter flex flex-wrap items-center gap-2" style={{ '--i': 1 } as React.CSSProperties}>
            {STATUS_FILTERS.map((value) => chip(value, t(`amazonOrders.filters.${value || 'all'}`), chipCount(value)))}
            <div className="ml-auto flex items-center gap-2">
              <Button variant="outline" size="sm" className="gap-1.5" onClick={rematch} disabled={rematching}>
                {rematching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                {rematching ? t('amazonOrders.rematching') : t('amazonOrders.rematch')}
              </Button>
            </div>
          </div>
          {rematchNote && <p className="text-xs text-muted-foreground">{rematchNote}</p>}

          <div className="enter flex flex-col gap-2 sm:flex-row sm:items-center" style={{ '--i': 2 } as React.CSSProperties}>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('amazonOrders.search')} className="pl-9" aria-label={t('amazonOrders.search')} />
            </div>
            <Select value={year} onChange={(e) => setYear(e.target.value)} className="sm:w-40" aria-label={t('amazonOrders.allYears')}>
              <option value="">{t('amazonOrders.allYears')}</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : loading && orders.length === 0 ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="shimmer h-12 rounded-md bg-muted" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">{t('amazonOrders.noMatch')}</p>
          ) : (
            <div className={cn(tableBleed, 'enter')} style={{ '--i': 3 } as React.CSSProperties}>
              <p className="mb-2 px-2 text-xs text-muted-foreground sm:px-0">
                {orders.length === 1 ? t('amazonOrders.one') : t('amazonOrders.count', { n: orders.length })}
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className={frozenLeft}>{t('amazonOrders.col.products')}</TableHead>
                    <TableHead className={phoneHidden}>{t('amazonOrders.col.date')}</TableHead>
                    <TableHead className={phoneHidden}>{t('amazonOrders.col.status')}</TableHead>
                    <TableHead className={cn(phoneHidden, 'text-center')}>{t('amazonOrders.col.linked')}</TableHead>
                    <TableHead className={cn(frozenRight, 'text-right')}>{t('amazonOrders.col.total')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const date = orderDate(order)
                    const label = productsLabel(order)
                    return (
                      <TableRow key={order.id} className="cursor-pointer" onClick={() => open(order.id)}>
                        <TableCell className={cn(frozenLeft, 'max-w-[50vw] sm:min-w-48 sm:max-w-xs')}>
                          <p className="truncate font-medium" title={label}>
                            {label || t('amazonOrders.detail.untitled')}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            <span className="sm:hidden">{t(`amazonOrders.status.${order.status}`)} · </span>
                            {date ? formatDateShort(date) : t('amazonOrders.noDate')}
                            {order.order_number ? ` · ${order.order_number}` : ''}
                          </p>
                        </TableCell>
                        <TableCell className={cn(phoneHidden, 'whitespace-nowrap tabular-nums')}>{date ? formatDateShort(date) : '—'}</TableCell>
                        <TableCell className={phoneHidden}>
                          <Badge variant="outline" className={cn('text-[11px]', statusBadgeClass[orderStatusTone(order.status)])}>
                            {t(`amazonOrders.status.${order.status}`)}
                          </Badge>
                        </TableCell>
                        <TableCell className={cn(phoneHidden, 'text-center')}>
                          {order.transaction_id !== null && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Link2 className="h-3.5 w-3.5" /> #{order.transaction_id}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className={cn(frozenRight, 'whitespace-nowrap text-right font-medium tabular-nums')}>
                          {order.total !== null ? formatCurrency(order.total, order.currency || 'EUR') : '—'}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      <AmazonOrderDetail orderId={openId ? Number(openId) : null} onClose={() => open(null)} onChanged={() => void load()} />
    </div>
  )
}
