'use client'

/**
 * One Amazon order read from its email: the products with their categories and prices, the summary, the movement
 * that paid it (or the candidates to pick from when several fit), the email text on demand, and the actions:
 * link, unlink, ignore, delete, ask the assistant.
 */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Link2, Loader2, MessageSquare, Trash2, Undo2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { amazonOrdersService } from '@/lib/services/amazon-orders.service'
import { categoryShares, orderDate, orderStatusTone, sortCandidates } from '@/lib/amazon-orders'
import { statusBadgeClass } from '@/components/finance/AmazonOrdersList'
import { formatCurrency, formatDate, formatDateShort } from '@/lib/format'
import type { AmazonOrder } from '@/lib/types/amazon-orders'
import type { Transaction } from '@/lib/types/transaction'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface AmazonOrderDetailProps {
  orderId: number | null
  onClose: () => void
  onChanged: () => void
}

export function AmazonOrderDetail({ orderId, onClose, onChanged }: AmazonOrderDetailProps) {
  const { t } = useTranslation()
  const [order, setOrder] = useState<AmazonOrder | null>(null)
  const [text, setText] = useState<string | null>(null)
  const [showText, setShowText] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setOrder(null)
    setText(null)
    setShowText(false)
    setError(null)
    if (orderId === null) return
    let cancelled = false
    amazonOrdersService
      .getById(orderId)
      .then((o) => !cancelled && setOrder(o))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : t('amazonOrders.error')))
    return () => {
      cancelled = true
    }
  }, [orderId, t])

  async function apply(change: () => Promise<AmazonOrder>, refreshTransactions = false) {
    setBusy(true)
    setError(null)
    try {
      const updated = await change()
      setOrder(updated)
      onChanged()
      if (refreshTransactions) window.dispatchEvent(new Event('transactions-updated'))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('amazonOrders.error'))
    } finally {
      setBusy(false)
    }
  }

  const link = (transactionId: number) => order && apply(() => amazonOrdersService.update(order.id, { transaction_id: transactionId }), true)
  const unlink = () => order && apply(() => amazonOrdersService.update(order.id, { transaction_id: null }))
  const ignore = () => order && apply(() => amazonOrdersService.update(order.id, { status: 'ignored' }))
  const restore = () => order && apply(() => amazonOrdersService.update(order.id, { status: 'unmatched' }))

  async function remove() {
    if (!order) return
    if (!window.confirm(t('amazonOrders.detail.confirmDelete'))) return
    setBusy(true)
    try {
      await amazonOrdersService.delete(order.id)
      onChanged()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('amazonOrders.error'))
    } finally {
      setBusy(false)
    }
  }

  async function toggleText() {
    if (!order) return
    if (text === null) {
      const full = await amazonOrdersService.getById(order.id, true)
      setText(full.text ?? '')
    }
    setShowText((v) => !v)
  }

  const shares = order ? categoryShares(order.items) : []
  const candidates: Transaction[] = order?.status === 'ambiguous' ? sortCandidates(order.candidates ?? [], order.order_date) : []
  const title = order ? (order.order_number ? t('amazonOrders.detail.title', { number: order.order_number }) : t('amazonOrders.detail.untitled')) : '…'

  const transactionRow = (tx: Transaction, action: React.ReactNode) => (
    <li key={tx.id} className="flex items-center gap-3 py-1.5">
      <span className="num w-16 shrink-0 text-xs text-muted-foreground tabular-nums">{formatDateShort(tx.date)}</span>
      <span className="min-w-0 flex-1 truncate" title={tx.description}>
        {tx.description}
      </span>
      <span className="num shrink-0 font-medium tabular-nums">{formatCurrency(tx.amount, tx.currency)}</span>
      {action}
    </li>
  )

  return (
    <Dialog open={orderId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6">{title}</DialogTitle>
        </DialogHeader>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {!order ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {t('upload.processing')}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant="outline" className={cn('gap-1', statusBadgeClass[orderStatusTone(order.status)])}>
                {order.status === 'matched' && <Link2 className="h-3 w-3" />}
                {t(`amazonOrders.status.${order.status}`)}
              </Badge>
              {order.order_date ? (
                <span>{t('amazonOrders.detail.orderedOn', { date: formatDate(order.order_date) })}</span>
              ) : orderDate(order) ? (
                <span>{t('amazonOrders.detail.receivedOn', { date: formatDate(orderDate(order)) })}</span>
              ) : null}
              {order.total !== null && <span className="num font-medium text-foreground">· {formatCurrency(order.total, order.currency || 'EUR')}</span>}
              {shares.length > 0 && <span>· {t('amazonOrders.detail.mostly', { category: shares[0].category })}</span>}
              {order.status === 'matched' && (
                <span className="ml-auto text-xs">{order.match_source === 'user' ? t('amazonOrders.detail.byUser') : t('amazonOrders.detail.byAuto')}</span>
              )}
            </div>

            {order.summary && (
              <section>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('amazonOrders.detail.summary')}</h3>
                <p className="text-sm leading-relaxed">{order.summary}</p>
              </section>
            )}

            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('amazonOrders.detail.products')}</h3>
              {order.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('amazonOrders.detail.noProducts')}</p>
              ) : (
                <ul className="divide-y divide-border/60 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 py-1.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate" title={item.name}>
                          {item.name}
                          {item.quantity > 1 && <span className="ml-1 text-xs text-muted-foreground">{t('amazonOrders.detail.quantity', { n: item.quantity })}</span>}
                        </p>
                        <div className="text-xs text-muted-foreground">
                          {item.category ? (
                            <Badge variant="secondary" className="text-[11px]">
                              {item.category}
                            </Badge>
                          ) : (
                            t('amazonOrders.detail.noCategory')
                          )}
                        </div>
                      </div>
                      <span className="num shrink-0 text-xs tabular-nums text-muted-foreground">
                        {item.line_total !== null
                          ? formatCurrency(item.line_total, order.currency || 'EUR')
                          : item.unit_price !== null
                            ? formatCurrency(item.unit_price, order.currency || 'EUR')
                            : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {order.status === 'ambiguous' ? t('amazonOrders.detail.candidates') : t('amazonOrders.detail.transaction')}
              </h3>
              {order.status === 'matched' && order.transaction ? (
                <ul className="divide-y divide-border/60 text-sm">
                  {transactionRow(
                    order.transaction,
                    <button type="button" className="shrink-0 text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={unlink} disabled={busy}>
                      {t('amazonOrders.detail.unlink')}
                    </button>,
                  )}
                </ul>
              ) : candidates.length > 0 ? (
                <ul className="divide-y divide-border/60 text-sm">
                  {candidates.map((tx) =>
                    transactionRow(
                      tx,
                      <Button size="sm" variant="outline" className="h-7 shrink-0 gap-1 px-2 text-xs" onClick={() => link(tx.id)} disabled={busy}>
                        <Link2 className="h-3 w-3" /> {t('amazonOrders.detail.link')}
                      </Button>,
                    ),
                  )}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t('amazonOrders.detail.noTransaction')}</p>
              )}
            </section>

            {order.has_text && (
              <section>
                <button type="button" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline" onClick={toggleText}>
                  {showText ? t('amazonOrders.detail.hideText') : t('amazonOrders.detail.showText')}
                </button>
                {showText && text !== null && (
                  <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-md border border-border/60 bg-muted/40 p-3 text-xs leading-relaxed">{text}</pre>
                )}
              </section>
            )}

            <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
              {order.status === 'ignored' ? (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={restore} disabled={busy}>
                  <Undo2 className="h-3.5 w-3.5" /> {t('amazonOrders.detail.restore')}
                </Button>
              ) : (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={ignore} disabled={busy}>
                  {t('amazonOrders.detail.ignore')}
                </Button>
              )}
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <Link href={`/chat?ask=${encodeURIComponent(`${t('amazonOrders.detail.askAssistant')}: ${title} (#${order.id})`)}`}>
                  <MessageSquare className="h-3.5 w-3.5" /> {t('amazonOrders.detail.askAssistant')}
                </Link>
              </Button>
              <Button variant="ghost" size="sm" className="ml-auto gap-1.5 text-destructive hover:text-destructive" onClick={remove} disabled={busy}>
                <Trash2 className="h-3.5 w-3.5" /> {t('amazonOrders.detail.delete')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
