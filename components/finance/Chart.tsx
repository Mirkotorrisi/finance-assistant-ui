'use client'

/**
 * Generative component: a chart the assistant shows in the chat. `params.key` runs a chart of the blueprint,
 * `params.spec` an ad-hoc one the assistant proposes; the card's button saves the proposal into the blueprint
 * (replacing `params.replaces` when the assistant fixed an existing chart). The user clicks, never the agent.
 */

import { useEffect, useState } from 'react'
import { ChartCard } from '@/components/charts/ChartCard'
import { workspacesService } from '@/lib/services/workspaces.service'
import { upsertChart } from '@/lib/charts'
import { useTranslation } from '@/lib/i18n'
import type { ChartSpec } from '@/lib/types/blueprint'

interface ChartProps {
  title?: string
  params?: { key?: string; spec?: ChartSpec; replaces?: string }
}

export function Chart({ title, params }: ChartProps) {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [resolved, setResolved] = useState<ChartSpec | null | undefined>(params?.spec)
  const key = params?.key

  useEffect(() => {
    if (params?.spec || !key) return
    let cancelled = false
    workspacesService
      .current()
      .then((w) => workspacesService.getBlueprint(w.id))
      .then(({ blueprint }) => !cancelled && setResolved((blueprint.charts ?? []).find((c) => c.key === key) ?? null))
      .catch(() => !cancelled && setResolved(null))
    return () => {
      cancelled = true
    }
  }, [key, params?.spec])

  const save = async () => {
    const spec = params?.spec
    if (!spec) return
    setState('saving')
    try {
      const workspace = await workspacesService.current()
      const { blueprint } = await workspacesService.getBlueprint(workspace.id)
      await workspacesService.putBlueprint(workspace.id, upsertChart(blueprint, spec, params?.replaces))
      window.dispatchEvent(new Event('blueprint-updated'))
      setState('saved')
    } catch {
      setState('error')
    }
  }

  if (resolved === undefined) return <div className="shimmer h-40 rounded-xl bg-muted" />
  if (resolved === null) return <p className="text-sm text-muted-foreground">{t('chartsBoard.nothingToShow')}</p>
  const proposal = Boolean(params?.spec)
  const saveLabel = state === 'saved' ? t('chartsBoard.added') : state === 'saving' ? t('common.saving') : state === 'error' ? t('chartsBoard.saveFailed') : params?.replaces ? t('chartsBoard.replaceInDashboard') : t('chartsBoard.addToDashboard')
  return <ChartCard spec={resolved} title={title} onSave={proposal && state !== 'saved' ? () => void save() : undefined} saveLabel={saveLabel} />
}
