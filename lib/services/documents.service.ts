/**
 * Documents service: the API's /api/documents endpoints (the files live in the API's database).
 */

import { del, get, patch, post } from './http'
import type { DocumentFilters, DocumentKind, DocumentUpdate, FinanceDocument } from '@/lib/types/documents'
import type { Transaction } from '@/lib/types/transaction'

const API_BASE_URL =
  (typeof window === 'undefined' ? process.env.API_BASE_URL : process.env.NEXT_PUBLIC_API_BASE_URL) ?? ''

export const documentsService = {
  /** GET /api/documents */
  list(filters: DocumentFilters = {}): Promise<FinanceDocument[]> {
    const { ids, ...rest } = filters
    return get<FinanceDocument[]>('/api/documents', { ...rest, ids: ids && ids.length ? ids.join(',') : undefined })
  },

  /** GET /api/documents/kinds */
  kinds(): Promise<DocumentKind[]> {
    return get<DocumentKind[]>('/api/documents/kinds')
  },

  /** GET /api/documents/:id */
  getById(id: number, includeText = false): Promise<FinanceDocument> {
    return get<FinanceDocument>(`/api/documents/${id}`, { include_text: includeText })
  },

  /** GET /api/documents/:id/transactions */
  linkedTransactions(id: number): Promise<Transaction[]> {
    return get<Transaction[]>(`/api/documents/${id}/transactions`)
  },

  /** PATCH /api/documents/:id */
  update(id: number, data: DocumentUpdate): Promise<FinanceDocument> {
    return patch<FinanceDocument>(`/api/documents/${id}`, data)
  },

  /** POST /api/documents/:id/unlink */
  unlink(id: number, transactionIds: number[]): Promise<FinanceDocument> {
    return post<FinanceDocument>(`/api/documents/${id}/unlink`, { transaction_ids: transactionIds })
  },

  /** DELETE /api/documents/:id */
  delete(id: number): Promise<{ deleted: number }> {
    return del<{ deleted: number }>(`/api/documents/${id}`)
  },

  /** The URL of the original file (same origin, the session cookie travels with it). */
  fileUrl(id: number): string {
    return `${API_BASE_URL}/api/documents/${id}/file`
  },
}
