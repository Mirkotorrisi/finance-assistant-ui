'use client'

/**
 * Generative component: the documents matching the assistant's filters (kind, year, tag, text, ids), as a compact
 * list that links to the Documents page. Self-fetching, like every component the agent renders.
 */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { FileText } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { documentsService } from '@/lib/services/documents.service'
import { documentDate, kindLabel } from '@/lib/documents'
import { formatCurrency, formatDateShort } from '@/lib/format'
import type { FinanceDocument } from '@/lib/types/documents'
import { useTranslation } from '@/lib/i18n'

interface DocumentsListProps {
  title?: string
  params?: {
    kind?: string
    year?: number
    tag?: string
    query?: string
    ids?: number[]
    limit?: number
  }
}

export function DocumentsList({ title, params }: DocumentsListProps) {
  const { t } = useTranslation()
  const [documents, setDocuments] = useState<FinanceDocument[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(params ?? {})
  const loading = loadedKey !== key

  useEffect(() => {
    const filters = (JSON.parse(key) ?? {}) as NonNullable<DocumentsListProps['params']>
    let cancelled = false
    documentsService
      .list({ ...filters, limit: filters.limit ?? 20 })
      .then((list) => {
        if (cancelled) return
        setDocuments(list)
        setError(null)
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : t('documents.error')))
      .finally(() => !cancelled && setLoadedKey(key))
    return () => {
      cancelled = true
    }
  }, [key, t])

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{title ?? t('documents.chat.defaultTitle')}</CardTitle>
        <Link href="/documents" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline">
          {t('documents.chat.open')}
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
        ) : documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('documents.chat.empty')}</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {documents.map((doc) => (
              <li key={doc.id}>
                <Link href={`/documents?doc=${doc.id}`} className="flex items-start gap-3 py-2.5 hover:bg-accent/40 -mx-2 px-2 rounded-md">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={doc.title}>
                      {doc.title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[formatDateShort(documentDate(doc)), doc.issuer].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge variant="secondary" className="text-[11px]">
                      {kindLabel(doc.kind)}
                    </Badge>
                    {doc.amount !== null && <span className="num text-xs font-medium tabular-nums">{formatCurrency(doc.amount, doc.currency ?? 'EUR')}</span>}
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
