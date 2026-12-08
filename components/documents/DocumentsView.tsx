'use client'

/**
 * The Documents page: the files the user gave the assistant, grouped by the kinds the data contains (chips with
 * counts), filtered by year or text, in a table that follows the phone rules; a row opens the detail dialog.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { FileText, Link2, Search } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, frozenLeft, frozenRight, phoneHidden, tableBleed } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { UploadDialog } from '@/components/finance/UploadDialog'
import { DocumentDetail } from '@/components/documents/DocumentDetail'
import { documentsService } from '@/lib/services/documents.service'
import { documentDate, documentYears, kindLabel, sortKinds } from '@/lib/documents'
import { formatCurrency, formatDateShort } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { DocumentKind, FinanceDocument } from '@/lib/types/documents'
import { useTranslation } from '@/lib/i18n'

export function DocumentsView() {
  const { t } = useTranslation()
  const router = useRouter()
  const search = useSearchParams()
  const [documents, setDocuments] = useState<FinanceDocument[]>([])
  const [kinds, setKinds] = useState<DocumentKind[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<string>('')
  const [year, setYear] = useState<string>('')
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const openId = search.get('doc')

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(handle)
  }, [query])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [list, kindList] = await Promise.all([
        documentsService.list({ kind: kind || undefined, year: year ? Number(year) : undefined, query: debounced || undefined, limit: 500 }),
        documentsService.kinds(),
      ])
      setDocuments(list)
      setKinds(sortKinds(kindList))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('documents.error'))
    } finally {
      setLoading(false)
    }
  }, [kind, year, debounced, t])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const refresh = () => void load()
    window.addEventListener('documents-updated', refresh)
    window.addEventListener('workspace-changed', refresh)
    return () => {
      window.removeEventListener('documents-updated', refresh)
      window.removeEventListener('workspace-changed', refresh)
    }
  }, [load])

  // the years come from an unfiltered view of the data, so the select does not shrink as you filter
  const [allDocs, setAllDocs] = useState<FinanceDocument[]>([])
  useEffect(() => {
    documentsService.list({ limit: 500 }).then(setAllDocs).catch(() => setAllDocs([]))
  }, [kinds])
  const years = useMemo(() => documentYears(allDocs), [allDocs])
  const total = kinds.reduce((sum, k) => sum + k.count, 0)

  function open(id: number | null) {
    const params = new URLSearchParams(search.toString())
    if (id === null) params.delete('doc')
    else params.set('doc', String(id))
    router.replace(`/documents${params.toString() ? `?${params}` : ''}`)
  }

  const kindChip = (value: string, label: string, count?: number) => (
    <button
      key={value || '__all'}
      type="button"
      onClick={() => setKind(value)}
      className={cn(
        'press inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
        kind === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border/70 bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {label}
      {count !== undefined && <span className={cn('num tabular-nums', kind === value ? 'opacity-80' : 'text-muted-foreground/70')}>{count}</span>}
    </button>
  )

  return (
    <div className="space-y-5">
      {/* Kinds: the sections, made from the data */}
      <div className="enter flex flex-wrap items-center gap-2" style={{ '--i': 0 } as React.CSSProperties}>
        {kindChip('', t('documents.all'), total)}
        {kinds.map((k) => kindChip(k.kind, kindLabel(k.kind), k.count))}
        <div className="ml-auto flex items-center gap-2">
          <UploadDialog />
        </div>
      </div>

      <div className="enter flex flex-col gap-2 sm:flex-row sm:items-center" style={{ '--i': 1 } as React.CSSProperties}>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('documents.search')} className="pl-9" aria-label={t('documents.search')} />
        </div>
        <Select value={year} onChange={(e) => setYear(e.target.value)} className="sm:w-40" aria-label={t('documents.allYears')}>
          <option value="">{t('documents.allYears')}</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : loading && documents.length === 0 ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="shimmer h-12 rounded-md bg-muted" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/70 p-10 text-center">
          <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t('documents.empty')}</p>
        </div>
      ) : (
        <div className={cn(tableBleed, 'enter')} style={{ '--i': 2 } as React.CSSProperties}>
          <p className="mb-2 px-2 text-xs text-muted-foreground sm:px-0">
            {documents.length === 1 ? t('documents.one') : t('documents.count', { n: documents.length })}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={frozenLeft}>{t('documents.col.title')}</TableHead>
                <TableHead className={phoneHidden}>{t('documents.col.kind')}</TableHead>
                <TableHead className={phoneHidden}>{t('documents.col.date')}</TableHead>
                <TableHead className={phoneHidden}>{t('documents.col.tags')}</TableHead>
                <TableHead className={cn(phoneHidden, 'text-center')}>{t('documents.col.linked')}</TableHead>
                <TableHead className={cn(frozenRight, 'text-right')}>{t('documents.col.amount')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((doc) => {
                const date = documentDate(doc)
                return (
                  <TableRow key={doc.id} className="cursor-pointer" onClick={() => open(doc.id)}>
                    <TableCell className={cn(frozenLeft, 'max-w-[50vw] sm:min-w-64 sm:max-w-none')}>
                      <p className="truncate font-medium" title={doc.title}>
                        {doc.title}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        <span className="sm:hidden">{kindLabel(doc.kind)} · </span>
                        {date ? formatDateShort(date) : t('documents.noDate')}
                        {doc.issuer ? ` · ${doc.issuer}` : ''}
                        {doc.status === 'failed' && <span className="text-warning"> · {t('documents.unread')}</span>}
                      </p>
                    </TableCell>
                    <TableCell className={phoneHidden}>
                      <Badge variant="secondary">{kindLabel(doc.kind)}</Badge>
                    </TableCell>
                    <TableCell className={cn(phoneHidden, 'whitespace-nowrap tabular-nums')}>{date ? formatDateShort(date) : '—'}</TableCell>
                    <TableCell className={cn(phoneHidden, 'max-w-48')}>
                      <p className="truncate text-xs text-muted-foreground">{doc.tags.join(', ')}</p>
                    </TableCell>
                    <TableCell className={cn(phoneHidden, 'text-center')}>
                      {doc.linked_transaction_ids.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Link2 className="h-3.5 w-3.5" /> {doc.linked_transaction_ids.length}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className={cn(frozenRight, 'whitespace-nowrap text-right font-medium tabular-nums')}>
                      {doc.amount !== null ? formatCurrency(doc.amount, doc.currency ?? 'EUR') : '—'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <DocumentDetail
        documentId={openId ? Number(openId) : null}
        kinds={kinds}
        onClose={() => open(null)}
        onChanged={() => void load()}
      />
    </div>
  )
}
