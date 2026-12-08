/** A document the user gave the assistant for context (F24, payslip, policy, contract...), as the API returns it. */

export interface DocumentFact {
  key: string
  label: string
  value: string
}

export interface FinanceDocument {
  id: number
  workspace_id: number
  user_id: string | null
  filename: string
  content_type: string
  size: number
  sha256: string
  /** A free snake_case label chosen by the model or the user: the sections of the Documents page. */
  kind: string
  title: string
  summary: string
  issuer: string | null
  document_date: string | null
  period_start: string | null
  period_end: string | null
  due_date: string | null
  amount: number | null
  currency: string | null
  facts: DocumentFact[]
  tags: string[]
  status: 'ready' | 'failed'
  analysis_source: 'ai' | 'user' | 'none'
  confidence: number | null
  linked_transaction_ids: number[]
  has_text: boolean
  text?: string
  created_at: string | null
  updated_at: string | null
  duplicate?: boolean
}

export interface DocumentKind {
  kind: string
  count: number
  latest: string | null
  amount: number | null
}

export interface DocumentUpdate {
  kind?: string
  title?: string
  summary?: string
  issuer?: string | null
  document_date?: string | null
  period_start?: string | null
  period_end?: string | null
  due_date?: string | null
  amount?: number | null
  currency?: string | null
  facts?: DocumentFact[]
  tags?: string[]
  linked_transaction_ids?: number[]
}

export interface DocumentFilters {
  kind?: string
  year?: number
  tag?: string
  query?: string
  ids?: number[]
  limit?: number
  offset?: number
}

/** The gateway's upload job (`POST /uploads` → `GET /uploads/jobs/{id}`). */
export type UploadMode = 'statement' | 'document' | null

export interface StatementResult {
  transactions_processed: number
  transactions_added: number
  transactions_skipped: number
  message: string
  batch_id?: number | null
  transfers_detected?: number
  duplicate_file?: boolean
  needs_review?: number
  status?: 'partial'
  failed_chunks?: string[]
}

export interface DocumentResult {
  document: FinanceDocument
  duplicate: boolean
  pages: number
  linked_transactions: number
  analysis_error?: string
}

export interface UploadJob {
  status: 'processing' | 'complete' | 'error' | 'needs_account'
  mode: UploadMode
  filename?: string
  step?: 'queued' | 'inspecting' | 'extracting' | 'reading' | 'saving' | 'parsing' | 'categorizing'
  completed_chunks?: number
  total_chunks?: number
  result?: StatementResult | DocumentResult
  detected?: { reason?: string; format?: string; title?: string; issuer?: string | null }
  error?: string
}
