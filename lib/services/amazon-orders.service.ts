/**
 * Amazon orders service: the API's /api/amazon-orders endpoints (orders read from the confirmation emails).
 */

import { del, get, patch, post } from './http'
import type { AmazonOrder, AmazonOrderFilters, AmazonOrderSummary, AmazonOrderUpdate, AmazonRematchResult } from '@/lib/types/amazon-orders'

export const amazonOrdersService = {
  /** GET /api/amazon-orders */
  list(filters: AmazonOrderFilters = {}): Promise<AmazonOrder[]> {
    const { ids, ...rest } = filters
    return get<AmazonOrder[]>('/api/amazon-orders', { ...rest, ids: ids && ids.length ? ids.join(',') : undefined })
  },

  /** GET /api/amazon-orders/summary */
  summary(): Promise<AmazonOrderSummary> {
    return get<AmazonOrderSummary>('/api/amazon-orders/summary')
  },

  /** GET /api/amazon-orders/:id (with the linked movement and the candidates) */
  getById(id: number, includeText = false): Promise<AmazonOrder> {
    return get<AmazonOrder>(`/api/amazon-orders/${id}`, { include_text: includeText })
  },

  /** PATCH /api/amazon-orders/:id */
  update(id: number, data: AmazonOrderUpdate): Promise<AmazonOrder> {
    return patch<AmazonOrder>(`/api/amazon-orders/${id}`, data)
  },

  /** POST /api/amazon-orders/rematch */
  rematch(orderIds?: number[]): Promise<AmazonRematchResult> {
    return post<AmazonRematchResult>('/api/amazon-orders/rematch', orderIds && orderIds.length ? { order_ids: orderIds } : {})
  },

  /** DELETE /api/amazon-orders/:id */
  delete(id: number): Promise<{ deleted: number }> {
    return del<{ deleted: number }>(`/api/amazon-orders/${id}`)
  },
}
