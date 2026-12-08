'use client'

/**
 * One document: the model's reading (summary, facts, dates, amount, tags), the transactions that paid it, the
 * extracted text on demand, the original file, and a form to correct the reading (which counts as confirmed).
 */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Download, Loader2, MessageSquare, Pencil, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { documentsService } from '@/lib/services/documents.service'
import { documentDate, kindLabel } from '@/lib/documents'
import { formatCurrency, formatDate, formatDateShort } from '@/lib/format'
import type { DocumentKind, DocumentUpdate, FinanceDocument } from '@/lib/types/documents'
import type { Transaction } from '@/lib/types/transaction'
import { useTranslation } from '@/lib/i18n'

interface DocumentDetailProps {
  documentId: number | null
  kinds: DocumentKind[]
  onClose: () => void
  onChanged: () => void
}

interface Draft {
  kind: string
  title: string
  issuer: string
  document_date: string
  due_date: string
  period_start: string
  period_end: string
  amount: string
  tags: string
  summary: string
}

function toDraft(doc: FinanceDocument): Draft {
  return {
    kind: doc.kind,
    title: doc.title,
    issuer: doc.issuer ?? '',
    document_date: doc.document_date ?? '',
    due_date: doc.due_date ?? '',
    period_start: doc.period_start ?? '',
    period_end: doc.period_end ?? '',
    amount: doc.amount === null ? '' : String(doc.amount),
    tags: doc.tags.join(', '),
    summary: doc.summary,
  }
}

function toUpdate(draft: Draft): DocumentUpdate {
  const date = (v: string) => (v.trim() ? v.trim() : null)
  const amount = draft.amount.trim().replace(',', '.')
  return {
    kind: draft.kind.trim() || 'other',
    title: draft.title.trim(),
    issuer: draft.issuer.trim() || null,
    document_date: date(draft.document_date),
    due_date: date(draft.due_date),
    period_start: date(draft.period_start),
    period_end: date(draft.period_end),
    amount: amount ? Number(amount) : null,
    tags: draft.tags.split(',').map((s) => s.trim()).filter(Boolean),
    summary: draft.summary,
  }
}

export function DocumentDetail({ documentId, kinds, onClose, onChanged }: DocumentDetailProps) {
  const { t } = useTranslation()
  const [doc, setDoc] = useState<FinanceDocument | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [text, setText] = useState<string | null>(null)
  const [showText, setShowText] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDoc(null)
    setTransactions([])
    setText(null)
    setShowText(false)
    setEditing(false)
    setError(null)
    if (documentId === null) return
    let cancelled = false
    Promise.all([documentsService.getById(documentId), documentsService.linkedTransactions(documentId).catch(() => [])])
      .then(([d, tx]) => {
        if (cancelled) return
        setDoc(d)
        setTransactions(tx)
        setDraft(toDraft(d))
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : t('documents.error')))
    return () => {
      cancelled = true
    }
  }, [documentId, t])

  async function toggleText() {
    if (!doc) return
    if (text === null) {
      const full = await documentsService.getById(doc.id, true)
      setText(full.text ?? '')
    }
    setShowText((v) => !v)
  }

  async function save() {
    if (!doc || !draft) return
    setSaving(true)
    setError(null)
    try {
      const updated = await documentsService.update(doc.id, toUpdate(draft))
      setDoc(updated)
      setDraft(toDraft(updated))
      setEditing(false)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('documents.error'))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!doc) return
    if (!window.confirm(t('documents.detail.confirmDelete'))) return
    try {
      await documentsService.delete(doc.id)
      onChanged()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('documents.error'))
    }
  }

  async function unlink(transactionId: number) {
    if (!doc) return
    const updated = await documentsService.unlink(doc.id, [transactionId])
    setDoc(updated)
    setTransactions((prev) => prev.filter((tx) => tx.id !== transactionId))
    onChanged()
  }

  const field = (key: keyof Draft, label: string, type: 'text' | 'date' | 'number' = 'text') => (
    <div className="space-y-1">
      <Label htmlFor={`doc-${key}`}>{label}</Label>
      <Input
        id={`doc-${key}`}
        type={type}
        value={draft?.[key] ?? ''}
        onChange={(e) => setDraft((d) => (d ? { ...d, [key]: e.target.value } : d))}
        step={type === 'number' ? '0.01' : undefined}
      />
    </div>
  )

  return (
    <Dialog open={documentId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6">{doc?.title ?? '…'}</DialogTitle>
        </DialogHeader>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {!doc ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {t('upload.processing')}
          </div>
        ) : editing && draft ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="doc-kind">{t('documents.detail.kind')}</Label>
              <Input id="doc-kind" list="doc-kinds" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })} />
              <datalist id="doc-kinds">
                {kinds.map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {kindLabel(k.kind)}
                  </option>
                ))}
              </datalist>
              <p className="text-xs text-muted-foreground">{t('documents.detail.kindHelp')}</p>
            </div>
            {field('title', t('documents.detail.titleField'))}
            {field('issuer', t('documents.detail.issuer'))}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {field('document_date', t('documents.detail.date'), 'date')}
              {field('due_date', t('documents.detail.dueDate'), 'date')}
              {field('period_start', t('documents.detail.periodStart'), 'date')}
              {field('period_end', t('documents.detail.periodEnd'), 'date')}
              {field('amount', t('documents.detail.amount'), 'number')}
              {field('tags', t('documents.detail.tags'))}
            </div>
            <div className="space-y-1">
              <Label htmlFor="doc-summary">{t('documents.detail.summary')}</Label>
              <Textarea id="doc-summary" rows={4} value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => { setEditing(false); setDraft(toDraft(doc)) }} disabled={saving}>
                {t('documents.detail.cancel')}
              </Button>
              <Button className="flex-1" onClick={save} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t('documents.detail.save')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant="secondary">{kindLabel(doc.kind)}</Badge>
              {doc.issuer && <span>{t('documents.detail.issuedBy', { issuer: doc.issuer })}</span>}
              {documentDate(doc) && <span>· {formatDate(documentDate(doc))}</span>}
              {doc.amount !== null && <span className="num font-medium text-foreground">· {formatCurrency(doc.amount, doc.currency ?? 'EUR')}</span>}
              <span className="ml-auto text-xs">{doc.analysis_source === 'user' ? t('documents.byUser') : doc.analysis_source === 'ai' ? t('documents.byAi') : t('documents.unread')}</span>
            </div>

            {(doc.period_start || doc.period_end || doc.due_date) && (
              <p className="text-xs text-muted-foreground">
                {doc.period_start && doc.period_end && t('documents.detail.period', { start: formatDateShort(doc.period_start), end: formatDateShort(doc.period_end) })}
                {doc.due_date && <span className="ml-2">{t('documents.detail.due', { date: formatDate(doc.due_date) })}</span>}
              </p>
            )}

            {doc.summary && (
              <section>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('documents.detail.summary')}</h3>
                <p className="text-sm leading-relaxed">{doc.summary}</p>
              </section>
            )}

            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('documents.detail.facts')}</h3>
              {doc.facts.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('documents.detail.noFacts')}</p>
              ) : (
                <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                  {doc.facts.map((f) => (
                    <div key={f.key} className="flex justify-between gap-3 border-b border-border/50 py-1">
                      <dt className="text-muted-foreground">{f.label || f.key}</dt>
                      <dd className="text-right font-medium">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            {doc.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {doc.tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('documents.detail.transactions')}</h3>
              {transactions.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('documents.detail.noTransactions')}</p>
              ) : (
                <ul className="divide-y divide-border/60 text-sm">
                  {transactions.map((tx) => (
                    <li key={tx.id} className="flex items-center gap-3 py-1.5">
                      <span className="num w-16 shrink-0 text-xs text-muted-foreground tabular-nums">{formatDateShort(tx.date)}</span>
                      <span className="min-w-0 flex-1 truncate">{tx.description}</span>
                      <span className="num shrink-0 font-medium tabular-nums">{formatCurrency(tx.amount, tx.currency)}</span>
                      <button type="button" className="shrink-0 text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => unlink(tx.id)}>
                        {t('documents.detail.unlink')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {doc.has_text && (
              <section>
                <button type="button" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline" onClick={toggleText}>
                  {showText ? t('documents.detail.hideText') : t('documents.detail.showText')}
                </button>
                {showText && text !== null && (
                  <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-md border border-border/60 bg-muted/40 p-3 text-xs leading-relaxed">{text}</pre>
                )}
              </section>
            )}

            <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEditing(true)}>
                <Pencil className="h-3.5 w-3.5" /> {t('documents.detail.edit')}
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={documentsService.fileUrl(doc.id)} target="_blank" rel="noreferrer">
                  <Download className="h-3.5 w-3.5" /> {t('documents.detail.download')}
                </a>
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <Link href={`/chat?ask=${encodeURIComponent(`${t('documents.detail.askAssistant')}: "${doc.title}" (#${doc.id})`)}`}>
                  <MessageSquare className="h-3.5 w-3.5" /> {t('documents.detail.askAssistant')}
                </Link>
              </Button>
              <Button variant="ghost" size="sm" className="ml-auto gap-1.5 text-destructive hover:text-destructive" onClick={remove}>
                <Trash2 className="h-3.5 w-3.5" /> {t('documents.detail.delete')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
