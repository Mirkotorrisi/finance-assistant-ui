/** An Amazon order read from its confirmation email (the Gmail script → gateway webhook → API), as the API returns it. */

import type { Transaction } from '@/lib/types/transaction'

export type AmazonOrderStatus = 'matched' | 'unmatched' | 'ambiguous' | 'ignored'

export interface AmazonOrderItem {
  id: number
  position: number
  name: string
  quantity: number
  unit_price: number | null
  line_total: number | null
  /** The blueprint key the model (or the user) gave this product. */
  category: string | null
  confidence: number | null
  category_source: 'ai' | 'user'
}

export interface AmazonOrder {
  id: number
  workspace_id: number
  order_number: string | null
  order_date: string | null
  total: number | null
  currency: string
  status: AmazonOrderStatus
  transaction_id: number | null
  match_source: 'auto' | 'user' | null
  candidate_transaction_ids: number[]
  /** The dominant product's category: what the linked movement is suggested. */
  category: string | null
  source: string
  email_kind: string | null
  thread_id: string | null
  message_id: string | null
  subject: string | null
  sender: string | null
  received_at: string | null
  summary: string
  confidence: number | null
  has_text: boolean
  text?: string
  items: AmazonOrderItem[]
  created_at: string | null
  updated_at: string | null
  /** Only on `GET /{id}`: the linked movement and, when ambiguous, the candidates to pick from. */
  transaction?: Transaction | null
  candidates?: Transaction[]
  duplicate?: boolean
  created?: boolean
}

export interface AmazonOrderSummary {
  orders: number
  matched: number
  unmatched: number
  ambiguous: number
  ignored: number
  amount_matched: number
  amount_pending: number
}

export interface AmazonOrderFilters {
  status?: AmazonOrderStatus
  year?: number
  query?: string
  ids?: number[]
  transaction_id?: number
  include_ignored?: boolean
  limit?: number
  offset?: number
}

export interface AmazonOrderUpdate {
  transaction_id?: number | null
  status?: AmazonOrderStatus
  category?: string | null
  items?: Array<{ id: number; category: string | null }>
  apply_category?: boolean
}

export interface AmazonRematchResult {
  checked: number
  matched: number
  matched_ids: number[]
}
