'use client'

/**
 * One chart of the dashboard (or of the chat): fetches its result, draws it with ChartView and offers the user's
 * three actions on a saved chart: edit, delete, ask the assistant to fix it. Nothing here decides the data.
 */

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronUp, MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ChartView } from './ChartView'
import { chartsService } from '@/lib/services/charts.service'
import { formatCurrency, formatDateShort } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'
import type { ChartSpec } from '@/lib/types/blueprint'
import type { ChartResult } from '@/lib/types/charts'

export interface ChartCardProps {
  /** A saved chart's key (runs it from the blueprint) or an ad-hoc spec. */
  chartKey?: string
  spec?: ChartSpec
  title?: string
  /** Saved charts get edit/delete/move; an unsaved one gets "add to dashboard". */
  onEdit?: () => void
  onDelete?: () => void
  onMove?: (direction: -1 | 1) => void
  onSave?: () => void
  saveLabel?: string
  className?: string
  style?: React.CSSProperties
}

export function ChartCard({ chartKey, spec, title, onEdit, onDelete, onMove, onSave, saveLabel, className, style }: ChartCardProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const [result, setResult] = useState<ChartResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const specJson = JSON.stringify(spec ?? null)

  useEffect(() => {
    let cancelled = false
    const load = () => {
      const parsed = JSON.parse(specJson) as ChartSpec | null
      const request = parsed ? chartsService.run(parsed) : chartKey ? chartsService.runSaved(chartKey) : null
      if (!request) return
      request
        .then((r) => {
          if (cancelled) return
          setResult(r)
          setError(null)
        })
        .catch((err) => !cancelled && setError(err instanceof Error ? err.message : t('chartsBoard.error')))
        .finally(() => !cancelled && setLoading(false))
    }
    load()
    const events = ['transactions-updated', 'workspace-changed']
    events.forEach((e) => window.addEventListener(e, load))
    return () => {
      cancelled = true
      events.forEach((e) => window.removeEventListener(e, load))
    }
  }, [chartKey, specJson, t])

  const size = spec?.size ?? 'md'
  const height = size === 'lg' ? 360 : size === 'sm' ? 220 : 300
  const label = title ?? result?.label ?? spec?.label ?? ''
  const key = result?.key ?? spec?.key ?? chartKey ?? ''

  const ask = () => {
    const message = t('chartsBoard.askMessage', { label, key })
    router.push(`/chat?ask=${encodeURIComponent(message)}`)
  }

  return (
    <Card className={className} style={style}>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div className="min-w-0">
          <CardTitle className="truncate">{label}</CardTitle>
          {result && (
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDateShort(result.start)} – {formatDateShort(result.end)}
              {result.flow !== 'both' && (
                <>
                  {' · '}
                  <span className="num font-medium text-foreground">{formatCurrency(result.total, result.currency)}</span>
                </>
              )}
              {result.coverage.reviewed_share < 0.999 && result.total > 0 && (
                <> · {t('chartsBoard.coverage', { percent: `${Math.round(result.coverage.reviewed_share * 100)}%` })}</>
              )}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {onMove && (
            <>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.moveUp')} onClick={() => onMove(-1)}><ChevronUp className="h-3.5 w-3.5" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.moveDown')} onClick={() => onMove(1)}><ChevronDown className="h-3.5 w-3.5" /></Button>
            </>
          )}
          {onEdit && <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.edit')} onClick={onEdit}><Pencil className="h-3.5 w-3.5" /></Button>}
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.ask')} onClick={ask}><MessageSquare className="h-3.5 w-3.5" /></Button>
          {onDelete && <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" title={t('chartsBoard.delete')} onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /></Button>}
          {onSave && (
            <Button type="button" variant="outline" size="sm" className="ml-1 h-7 gap-1 text-xs" onClick={onSave}>
              <Plus className="h-3.5 w-3.5" />
              {saveLabel ?? t('chartsBoard.addToDashboard')}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="shimmer rounded-xl bg-muted" style={{ height }} />
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : result ? (
          <>
            <ChartView result={result} height={height} />
            {result.notes.length > 0 && <p className="mt-2 text-[11px] text-muted-foreground">{result.notes.join(' ')}</p>}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
