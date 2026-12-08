/**
 * Pure helpers of the documents feature: labels for the free kinds, upload progress and the chat message that
 * tells the assistant about a file just uploaded. No React, no fetch (tested with `npm test`).
 */

import type { DocumentKind, DocumentResult, FinanceDocument, StatementResult, UploadJob } from '@/lib/types/documents'

/** Human label of a snake_case kind: `busta_paga` → "Busta paga"; acronyms stay upper-case (`f24` → "F24", `cu` → "CU"). */
export function kindLabel(kind: string): string {
  const words = (kind || 'other').split('_').filter(Boolean)
  return words
    .map((w, i) => {
      if (/^[a-z]\d+$/.test(w) || (w.length <= 3 && i === 0 && /^[a-z]+$/.test(w) && words.length === 1)) return w.toUpperCase()
      return i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w
    })
    .join(' ')
}

/** The kinds as section chips: most used first, then by name. */
export function sortKinds(kinds: DocumentKind[]): DocumentKind[] {
  return [...kinds].sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind))
}

/** Documents grouped by kind, in the order of `sortKinds`. */
export function groupByKind(docs: FinanceDocument[]): Array<{ kind: string; documents: FinanceDocument[] }> {
  const groups = new Map<string, FinanceDocument[]>()
  for (const doc of docs) {
    const list = groups.get(doc.kind) ?? []
    list.push(doc)
    groups.set(doc.kind, list)
  }
  return [...groups.entries()]
    .map(([kind, documents]) => ({ kind, documents }))
    .sort((a, b) => b.documents.length - a.documents.length || a.kind.localeCompare(b.kind))
}

/** The years present in the documents (document date, else upload date), newest first. */
export function documentYears(docs: FinanceDocument[]): number[] {
  const years = new Set<number>()
  for (const doc of docs) {
    const date = doc.document_date ?? doc.created_at
    if (date) years.add(Number(date.slice(0, 4)))
  }
  return [...years].sort((a, b) => b - a)
}

/** The date a document is filed under: its own date, else the end of its period, else the upload day. */
export function documentDate(doc: Pick<FinanceDocument, 'document_date' | 'period_end' | 'created_at'>): string | undefined {
  return doc.document_date ?? doc.period_end ?? doc.created_at?.slice(0, 10) ?? undefined
}

export function isDocumentResult(result: UploadJob['result']): result is DocumentResult {
  return Boolean(result && typeof result === 'object' && 'document' in result)
}

export function isStatementResult(result: UploadJob['result']): result is StatementResult {
  return Boolean(result && typeof result === 'object' && 'transactions_added' in result)
}

/** Where the progress bar stands for a job (0-100). */
export function uploadProgress(job: UploadJob | null, uploading: boolean): number {
  if (uploading) return 8
  if (!job) return 0
  const { step, completed_chunks = 0, total_chunks = 0 } = job
  switch (step) {
    case 'queued':
      return 5
    case 'inspecting':
      return 12
    case 'extracting':
      return 20
    case 'reading':
      return 55
    case 'parsing':
      return total_chunks === 0 ? 25 : 25 + Math.round((completed_chunks / total_chunks) * 60)
    case 'categorizing':
      return 87
    case 'saving':
      return 92
    default:
      return 0
  }
}

/**
 * The message the chat sends on the user's behalf after an upload, so the assistant knows what arrived and
 * can go on from there (it reads the document with its tools; it cannot see the file).
 */
export function uploadChatMessage(job: UploadJob, locale: 'it' | 'en' = 'it'): string | null {
  if (job.status !== 'complete' || !job.result) return null
  if (isDocumentResult(job.result)) {
    const doc = job.result.document
    const label = kindLabel(doc.kind)
    if (locale === 'en') {
      return job.result.duplicate
        ? `I uploaded "${doc.title}" again (document #${doc.id}, ${label}): it was already stored. Remind me what it says.`
        : `I uploaded the document "${doc.title}" (#${doc.id}, ${label}). Read it with get_document and tell me in a few lines what it contains and whether it is linked to any transaction.`
    }
    return job.result.duplicate
      ? `Ho ricaricato "${doc.title}" (documento #${doc.id}, ${label}): era già salvato. Ricordami cosa dice.`
      : `Ho caricato il documento "${doc.title}" (#${doc.id}, ${label}). Leggilo con get_document e dimmi in poche righe cosa contiene e se è collegato a qualche transazione.`
  }
  if (isStatementResult(job.result)) {
    const r = job.result
    if (locale === 'en') {
      return `I just imported a statement (${job.filename ?? 'file'}): ${r.transactions_added} new transactions, ${r.transactions_skipped} duplicates skipped${r.needs_review ? `, ${r.needs_review} categories to confirm` : ''}. Give me a short summary of what came in.`
    }
    return `Ho appena importato un estratto conto (${job.filename ?? 'file'}): ${r.transactions_added} transazioni nuove, ${r.transactions_skipped} duplicati ignorati${r.needs_review ? `, ${r.needs_review} categorie da confermare` : ''}. Fammi un breve riepilogo di cosa è entrato.`
  }
  return null
}
