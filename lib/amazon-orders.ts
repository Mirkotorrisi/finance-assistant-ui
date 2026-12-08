/**
 * Pure helpers of the Amazon email-orders feature: status tones, product labels, years, candidate ordering.
 * No React, no fetch (tested with `npm test`).
 */

import type { AmazonOrder, AmazonOrderItem, AmazonOrderStatus } from '@/lib/types/amazon-orders'
import type { Transaction } from '@/lib/types/transaction'

export type StatusTone = 'positive' | 'warning' | 'muted'

/** How a status reads: matched is settled, pending ones need attention, ignored is noise. */
export function orderStatusTone(status: AmazonOrderStatus): StatusTone {
  if (status === 'matched') return 'positive'
  if (status === 'unmatched' || status === 'ambiguous') return 'warning'
  return 'muted'
}

/** The products in one line: names joined, "×2" when more than one unit; the subject when there are none. */
export function productsLabel(order: Pick<AmazonOrder, 'items' | 'subject'>, max = Infinity): string {
  const names = order.items.map((item) => (item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name))
  if (names.length === 0) return order.subject ?? ''
  if (names.length <= max) return names.join(', ')
  return `${names.slice(0, max).join(', ')} +${names.length - max}`
}

/** The years present in the orders (order date, else receipt date, else creation), newest first. */
export function orderYears(orders: Array<Pick<AmazonOrder, 'order_date' | 'received_at' | 'created_at'>>): number[] {
  const years = new Set<number>()
  for (const order of orders) {
    const date = orderDate(order)
    if (date) years.add(Number(date.slice(0, 4)))
  }
  return [...years].sort((a, b) => b - a)
}

/** The date an order is filed under: its own date, else when the email arrived, else when it was stored. */
export function orderDate(order: Pick<AmazonOrder, 'order_date' | 'received_at' | 'created_at'>): string | undefined {
  return order.order_date ?? order.received_at?.slice(0, 10) ?? order.created_at?.slice(0, 10) ?? undefined
}

/** Candidates in the order a person checks them: closest to the order date first, then by id. */
export function sortCandidates(candidates: Transaction[], orderDay: string | null | undefined): Transaction[] {
  const anchor = orderDay ? Date.parse(orderDay) : NaN
  return [...candidates].sort((a, b) => {
    if (!Number.isNaN(anchor)) {
      const da = Math.abs(Date.parse(a.date) - anchor)
      const db = Math.abs(Date.parse(b.date) - anchor)
      if (da !== db) return da - db
    }
    return a.id - b.id
  })
}

/** What a product line weighs in the order (line total, else unit price × quantity). */
export function itemWeight(item: Pick<AmazonOrderItem, 'line_total' | 'unit_price' | 'quantity'>): number {
  if (item.line_total !== null && item.line_total !== undefined) return item.line_total
  return (item.unit_price ?? 0) * (item.quantity || 1)
}

/** The categories of an order with their share of the total, heaviest first (for a short "mostly X" label). */
export function categoryShares(items: AmazonOrderItem[]): Array<{ category: string; amount: number }> {
  const totals = new Map<string, number>()
  for (const item of items) {
    if (!item.category) continue
    totals.set(item.category, (totals.get(item.category) ?? 0) + itemWeight(item))
  }
  return [...totals.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category))
}
