import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { documentDate, documentYears, groupByKind, kindLabel, sortKinds, uploadChatMessage, uploadProgress } from './documents.ts'
import type { FinanceDocument, UploadJob } from './types/documents.ts'

function doc(over: Partial<FinanceDocument>): FinanceDocument {
  return {
    id: 1, workspace_id: 1, user_id: null, filename: 'x.pdf', content_type: 'application/pdf', size: 10, sha256: 'a',
    kind: 'f24', title: 'F24', summary: '', issuer: null, document_date: null, period_start: null, period_end: null,
    due_date: null, amount: null, currency: null, facts: [], tags: [], status: 'ready', analysis_source: 'ai',
    confidence: null, linked_transaction_ids: [], has_text: true, created_at: '2026-12-08T10:00:00', updated_at: null,
    ...over,
  }
}

describe('kindLabel', () => {
  it('humanises snake_case and keeps acronyms', () => {
    assert.equal(kindLabel('busta_paga'), 'Busta paga')
    assert.equal(kindLabel('f24'), 'F24')
    assert.equal(kindLabel('cu'), 'CU')
    assert.equal(kindLabel('contratto_affitto'), 'Contratto affitto')
    assert.equal(kindLabel(''), 'Other')
  })
})

describe('grouping', () => {
  it('sorts kinds by count then name and groups documents the same way', () => {
    const kinds = sortKinds([{ kind: 'polizza', count: 1, latest: null, amount: null }, { kind: 'f24', count: 3, latest: null, amount: null }, { kind: 'cu', count: 1, latest: null, amount: null }])
    assert.deepEqual(kinds.map((k) => k.kind), ['f24', 'cu', 'polizza'])
    const groups = groupByKind([doc({ id: 1, kind: 'polizza' }), doc({ id: 2 }), doc({ id: 3 })])
    assert.deepEqual(groups.map((g) => [g.kind, g.documents.length]), [['f24', 2], ['polizza', 1]])
  })

  it('files a document under its own date, else the period end, else the upload day', () => {
    assert.equal(documentDate(doc({ document_date: '2026-06-16' })), '2026-06-16')
    assert.equal(documentDate(doc({ period_end: '2026-06-30' })), '2026-06-30')
    assert.equal(documentDate(doc({})), '2026-12-08')
    assert.deepEqual(documentYears([doc({ document_date: '2025-05-31' }), doc({})]), [2026, 2025])
  })
})

describe('upload job', () => {
  it('maps steps to a growing progress', () => {
    assert.equal(uploadProgress(null, true), 8)
    const steps: UploadJob['step'][] = ['queued', 'inspecting', 'extracting', 'reading', 'saving']
    const values = steps.map((step) => uploadProgress({ status: 'processing', mode: 'document', step }, false))
    assert.deepEqual(values, [...values].sort((a, b) => a - b))
    assert.equal(uploadProgress({ status: 'processing', mode: 'statement', step: 'parsing', completed_chunks: 1, total_chunks: 2 }, false), 55)
  })

  it('writes the chat message for a document, a duplicate and a statement', () => {
    const document: UploadJob = {
      status: 'complete', mode: 'document',
      result: { document: doc({ id: 12, kind: 'f24', title: 'F24 IVA' }), duplicate: false, pages: 1, linked_transactions: 1 },
    }
    assert.match(uploadChatMessage(document)!, /"F24 IVA" \(#12, F24\)/)
    assert.match(uploadChatMessage(document, 'en')!, /get_document/)
    const dup: UploadJob = { ...document, result: { ...(document.result as object), duplicate: true } as UploadJob['result'] }
    assert.match(uploadChatMessage(dup)!, /già salvato/)
    const statement: UploadJob = {
      status: 'complete', mode: 'statement', filename: 'mov.csv',
      result: { transactions_processed: 3, transactions_added: 2, transactions_skipped: 1, message: '', needs_review: 2 },
    }
    assert.match(uploadChatMessage(statement)!, /mov\.csv.*2 transazioni nuove.*1 duplicati.*2 categorie/)
    assert.equal(uploadChatMessage({ status: 'processing', mode: null }), null)
  })
})
