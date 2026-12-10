'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChartBuilderDialog } from '@/components/charts/ChartBuilderDialog'
import { moveChart, newChartSpec, removeChart, upsertChart } from '@/lib/charts'
import { useTranslation } from '@/lib/i18n'
import type { Blueprint, ChartSpec } from '@/lib/types/blueprint'

interface Props {
  draft: Blueprint
  onChange: (next: Blueprint) => void
}

/** The blueprint's charts as a list: the builder dialog edits one; the dashboard draws them. */
export function ChartsEditor({ draft, onChange }: Props) {
  const { t } = useTranslation()
  const charts = draft.charts ?? []
  const [editing, setEditing] = useState<ChartSpec | null>(null)
  const describe = (c: ChartSpec) =>
    [t(`chartBuilder.kinds.${c.kind}`), t(`chartBuilder.ranges.${c.range ?? 'last_12_months'}`), c.levels.map((l) => (l.by === 'dimension' ? draft.dimensions?.find((d) => d.key === l.dimension)?.label ?? l.dimension : l.by === 'category' && l.depth ? t('chartBuilder.levels.categoryDepth', { n: l.depth }) : t(`chartBuilder.levels.${l.by}`))).join(' › ')].join(' · ')

  return (
    <div className="space-y-2">
      {charts.map((c) => (
        <div key={c.key} className="flex items-center gap-2 rounded-lg border border-border/60 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{c.label}</p>
            <p className="truncate text-xs text-muted-foreground">{describe(c)}</p>
          </div>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.moveUp')} onClick={() => onChange(moveChart(draft, c.key, -1))}><ChevronUp className="h-3.5 w-3.5" /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.moveDown')} onClick={() => onChange(moveChart(draft, c.key, 1))}><ChevronDown className="h-3.5 w-3.5" /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title={t('chartsBoard.edit')} onClick={() => setEditing(c)}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" title={t('blueprintEditor.remove')} onClick={() => onChange(removeChart(draft, c.key))}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setEditing(newChartSpec(t('chartsBoard.newChart'), charts.map((c) => c.key)))}>
        <Plus className="h-3.5 w-3.5" />
        {t('chartsBoard.add')}
      </Button>
      {editing && (
        <ChartBuilderDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          blueprint={draft}
          initial={editing}
          onSave={(spec) => {
            onChange(upsertChart(draft, spec, editing.key))
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
