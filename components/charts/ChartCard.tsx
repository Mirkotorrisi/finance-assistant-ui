'use client'

/**
 * One chart of the dashboard (or of the chat): fetches its result, draws it with ChartView and offers the user's
 * actions on it: a period override (presets and two dates, never saved), edit, delete, move, ask the assistant.
 * Nothing here decides the data.
 */

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronUp, MessageSquare, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ChartView } from './ChartView'
import { chartsService } from '@/lib/services/charts.service'
import { formatCurrency, formatDateShort } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'
import type { ChartRange, ChartSpec } from '@/lib/types/blueprint'
import type { ChartNode, ChartResult } from '@/lib/types/charts'

export interface ChartCardProps {
  spec: ChartSpec
  title?: string
  /** The dashboard's edit mode: only then do move/edit/ask/delete show. An unsaved chat proposal shows "add" always. */
  editable?: boolean
  onEdit?: () => void
  onDelete?: () => void
  onMove?: (direction: -1 | 1) => void
  onSave?: () => void
  saveLabel?: string
  /** A first-level node was clicked, with the period the chart was showing. */
  onNodeClick?: (node: ChartNode, start: string, end: string) => void
  /** Hide the period presets and dates (chat cards keep them too by default). */
  hidePeriod?: boolean
  className?: string
  style?: React.CSSProperties
}

const PRESETS: { label: string; range: ChartRange }[] = [
  { label: '1M', range: 'this_month' },
  { label: '3M', range: 'last_3_months' },
  { label: '6M', range: 'last_6_months' },
  { label: '1Y', range: 'last_12_months' },
]

type Period = { range: ChartRange; start?: string | null; end?: string | null }

export function ChartCard({ spec, title, editable = false, onEdit, onDelete, onMove, onSave, saveLabel, onNodeClick, hidePeriod, className, style }: ChartCardProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const [result, setResult] = useState<ChartResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // the user's period on this card: a view, never written back to the blueprint
  const [period, setPeriod] = useState<Period | null>(null)
  const effective = useMemo<ChartSpec>(() => (period ? { ...spec, range: period.range, start: period.start ?? null, end: period.end ?? null } : spec), [spec, period])
  const specJson = JSON.stringify(effective)

  useEffect(() => {
    let cancelled = false
    const load = () => {
      chartsService
        .run(JSON.parse(specJson) as ChartSpec)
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
  }, [specJson, t])

  const size = spec.size ?? 'md'
  const height = size === 'lg' ? 360 : size === 'sm' ? 220 : 300
  const label = title ?? spec.label
  const activeRange = effective.range ?? 'last_12_months'
  const customDates = activeRange === 'custom'

  const ask = () => router.push(`/chat?ask=${encodeURIComponent(t('chartsBoard.askMessage', { label, key: spec.key }))}`)
  const setDates = (start: string, end: string) => setPeriod({ range: 'custom', start: start || effective.start || result?.start, end: end || effective.end || result?.end })

  return (
    <Card className={`${className ?? ''} ${editable ? 'ring-1 ring-primary/30' : ''} transition-shadow`} style={style}>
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
              {' · '}
              <span className="num">{t('charts.txCount', { n: result.count })}</span>
              {result.coverage.reviewed_share < 0.999 && result.total > 0 && <> · {t('chartsBoard.coverage', { percent: `${Math.round(result.coverage.reviewed_share * 100)}%` })}</>}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {editable && onMove && (
            <>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.moveUp')} onClick={() => onMove(-1)}><ChevronUp className="h-3.5 w-3.5" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.moveDown')} onClick={() => onMove(1)}><ChevronDown className="h-3.5 w-3.5" /></Button>
            </>
          )}
          {editable && onEdit && <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.edit')} onClick={onEdit}><Pencil className="h-3.5 w-3.5" /></Button>}
          {editable && <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.ask')} onClick={ask}><MessageSquare className="h-3.5 w-3.5" /></Button>}
          {editable && onDelete && <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" title={t('chartsBoard.delete')} onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /></Button>}
          {onSave && (
            <Button type="button" variant="outline" size="sm" className="ml-1 h-7 gap-1 text-xs" onClick={onSave}>
              <Plus className="h-3.5 w-3.5" />
              {saveLabel ?? t('chartsBoard.addToDashboard')}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hidePeriod && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex gap-1">
              {PRESETS.map((p) => (
                <Button key={p.range} type="button" size="sm" variant={activeRange === p.range ? 'default' : 'outline'} className="h-8 px-3 text-xs" onClick={() => setPeriod({ range: p.range })}>
                  {p.label}
                </Button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">{t('common.from')}</Label>
                <Input type="date" value={customDates ? effective.start ?? '' : result?.start ?? ''} onChange={(e) => setDates(e.target.value, customDates ? effective.end ?? '' : result?.end ?? '')} className="num h-8 w-36 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">{t('common.to')}</Label>
                <Input type="date" value={customDates ? effective.end ?? '' : result?.end ?? ''} onChange={(e) => setDates(customDates ? effective.start ?? '' : result?.start ?? '', e.target.value)} className="num h-8 w-36 text-xs" />
              </div>
              {period && (
                <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-muted-foreground" title={t('chartsBoard.resetPeriod')} onClick={() => setPeriod(null)}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t(`chartBuilder.ranges.${spec.range ?? 'last_12_months'}`)}
                </Button>
              )}
            </div>
          </div>
        )}
        {loading ? (
          <div className="shimmer rounded-xl bg-muted" style={{ height }} />
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : result ? (
          <>
            <ChartView result={result} height={height} onNodeClick={onNodeClick ? (node) => onNodeClick(node, result.start, result.end) : undefined} />
            {result.notes.length > 0 && <p className="text-[11px] text-muted-foreground">{result.notes.join(' ')}</p>}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
