'use client'

/**
 * The dashboard's charts: the blueprint's `charts`, drawn in a grid, each one editable, removable, movable or sent
 * to the assistant. A project without charts shows the base set and offers to save it. Every change is a PUT of
 * the blueprint: charts are documents, not state of this page.
 */

import { useCallback, useEffect, useState } from 'react'
import { Check, Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChartCard } from './ChartCard'
import { ChartBuilderDialog } from './ChartBuilderDialog'
import { workspacesService } from '@/lib/services/workspaces.service'
import { defaultCharts, moveChart, newChartSpec, removeChart, upsertChart } from '@/lib/charts'
import { useTranslation } from '@/lib/i18n'
import type { Blueprint, ChartSpec } from '@/lib/types/blueprint'

interface Props {
  /** A category node was clicked on a chart: the dashboard opens the transactions of that category and period. */
  onCategoryClick?: (category: string, start: string, end: string) => void
}

export function ChartsBoard({ onCategoryClick }: Props = {}) {
  const { t } = useTranslation()
  const [workspaceId, setWorkspaceId] = useState<number | null>(null)
  const [blueprint, setBlueprint] = useState<Blueprint | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<ChartSpec | null>(null)
  const [saving, setSaving] = useState(false)
  // the dashboard reads clean: the actions on the cards and the add/save buttons appear only in edit mode
  const [editMode, setEditMode] = useState(false)

  const load = useCallback(async () => {
    try {
      const workspace = await workspacesService.current()
      const { blueprint } = await workspacesService.getBlueprint(workspace.id)
      setWorkspaceId(workspace.id)
      setBlueprint(blueprint)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('chartsBoard.error'))
    }
  }, [t])

  useEffect(() => {
    void load()
    const reload = () => void load()
    const events = ['workspace-changed', 'blueprint-saved', 'blueprint-updated']
    events.forEach((e) => window.addEventListener(e, reload))
    return () => events.forEach((e) => window.removeEventListener(e, reload))
  }, [load])

  const persist = async (next: Blueprint) => {
    if (workspaceId === null) return
    setSaving(true)
    try {
      const result = await workspacesService.putBlueprint(workspaceId, next)
      setBlueprint(result.blueprint)
      window.dispatchEvent(new Event('blueprint-saved'))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('chartsBoard.error'))
    } finally {
      setSaving(false)
    }
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!blueprint) {
    return (
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 sm:gap-5">
        {[0, 1].map((i) => <div key={i} className="shimmer h-80 rounded-xl bg-muted" />)}
      </div>
    )
  }

  const saved = blueprint.charts ?? []
  const usingDefaults = saved.length === 0
  const charts = usingDefaults
    ? defaultCharts({ trend: t('chartsBoard.defaults.trend'), byCategory: t('chartsBoard.defaults.byCategory'), categoryTree: t('chartsBoard.defaults.categoryTree'), byAccount: t('chartsBoard.defaults.byAccount') })
    : saved
  const taken = charts.map((c) => c.key)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {editMode ? (usingDefaults ? t('chartsBoard.defaultsNotice') : t('chartsBoard.savedNotice', { n: saved.length })) : ''}
        </p>
        <div className="flex gap-2">
          {editMode && usingDefaults && (
            <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void persist({ ...blueprint, charts })}>
              {t('chartsBoard.saveDefaults')}
            </Button>
          )}
          {editMode && (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setEditing(newChartSpec(t('chartsBoard.newChart'), taken))}>
              <Plus className="h-3.5 w-3.5" />
              {t('chartsBoard.add')}
            </Button>
          )}
          <Button type="button" variant={editMode ? 'default' : 'ghost'} size="sm" className="gap-1.5" onClick={() => setEditMode(!editMode)}>
            {editMode ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
            {editMode ? t('chartsBoard.done') : t('chartsBoard.editMode')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 sm:gap-5">
        {charts.map((spec, i) => (
          <ChartCard
            key={spec.key}
            spec={spec}
            editable={editMode}
            className={`enter ${spec.size === 'lg' ? 'xl:col-span-2' : ''}`}
            style={{ '--i': Math.min(i, 6) } as React.CSSProperties}
            onEdit={() => setEditing(spec)}
            onDelete={usingDefaults ? undefined : () => void persist(removeChart(blueprint, spec.key))}
            onMove={usingDefaults ? undefined : (d) => void persist(moveChart(blueprint, spec.key, d))}
            onNodeClick={onCategoryClick ? (node, start, end) => node.category !== undefined && onCategoryClick(node.label, start, end) : undefined}
          />
        ))}
      </div>

      {editing && (
        <ChartBuilderDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          blueprint={blueprint}
          initial={editing}
          onSave={(spec) => {
            // editing a default (unsaved) chart saves the whole base set with the change, so the dashboard stays whole
            const base = usingDefaults ? { ...blueprint, charts } : blueprint
            void persist(upsertChart(base, spec, editing.key))
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
