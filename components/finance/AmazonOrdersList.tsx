'use client'

/**
 * Generative component: the Amazon orders (read from the confirmation emails) matching the assistant's filters
 * (status, year, text, ids), as a compact list that links to the Amazon page. Self-fetching, like every component
 * the agent renders.
 */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Link2, Package } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { amazonOrdersService } from '@/lib/services/amazon-orders.service'
import { orderDate, orderStatusTone, productsLabel } from '@/lib/amazon-orders'
import { formatCurrency, formatDateShort } from '@/lib/format'
import type { AmazonOrder, AmazonOrderStatus } from '@/lib/types/amazon-orders'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface AmazonOrdersListProps {
  title?: string
  params?: {
    status?: AmazonOrderStatus
    year?: number
    query?: string
    ids?: number[]
    limit?: number
  }
}

export const statusBadgeClass: Record<ReturnType<typeof orderStatusTone>, string> = {
  positive: 'border-positive/30 bg-positive/10 text-positive',
  warning: 'border-warning/30 bg-warning/10 text-warning',
  muted: 'border-border/70 bg-muted text-muted-foreground',
}

export function AmazonOrdersList({ title, params }: AmazonOrdersListProps) {
  const { t } = useTranslation()
  const [orders, setOrders] = useState<AmazonOrder[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(params ?? {})
  const loading = loadedKey !== key

  useEffect(() => {
    const filters = (JSON.parse(key) ?? {}) as NonNullable<AmazonOrdersListProps['params']>
    let cancelled = false
    amazonOrdersService
      .list({ ...filters, limit: filters.limit ?? 20 })
      .then((list) => {
        if (cancelled) return
        setOrders(list)
        setError(null)
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : t('amazonOrders.error')))
      .finally(() => !cancelled && setLoadedKey(key))
    return () => {
      cancelled = true
    }
  }, [key, t])

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{title ?? t('amazonOrders.chat.defaultTitle')}</CardTitle>
        <Link href="/amazon" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t('amazonOrders.chat.open')}
        </Link>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="shimmer h-14 rounded bg-muted" />
            ))}
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('amazonOrders.chat.empty')}</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {orders.map((order) => (
              <li key={order.id}>
                <Link href={`/amazon?order=${order.id}`} className="-mx-2 flex items-start gap-3 rounded-md px-2 py-2.5 hover:bg-accent/40">
                  <Package className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={productsLabel(order)}>
                      {productsLabel(order, 3)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[formatDateShort(orderDate(order)), order.order_number].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge variant="outline" className={cn('gap-1 text-[11px]', statusBadgeClass[orderStatusTone(order.status)])}>
                      {order.status === 'matched' && <Link2 className="h-3 w-3" />}
                      {t(`amazonOrders.status.${order.status}`)}
                    </Badge>
                    {order.total !== null && <span className="num text-xs font-medium tabular-nums">{formatCurrency(order.total, order.currency || 'EUR')}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
