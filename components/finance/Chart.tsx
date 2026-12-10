'use client'

/**
 * Generative component: a chart the assistant shows in the chat. `params.key` runs a chart of the blueprint,
 * `params.spec` an ad-hoc one the assistant proposes; the card's button saves the proposal into the blueprint
 * (replacing `params.replaces` when the assistant fixed an existing chart). The user clicks, never the agent.
 */

import { useState } from 'react'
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
  const spec = params?.spec
  const key = params?.key

  const save = async () => {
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

  if (!spec && !key) return <p className="text-sm text-muted-foreground">{t('chartsBoard.nothingToShow')}</p>
  const saveLabel = state === 'saved' ? t('chartsBoard.added') : state === 'saving' ? t('common.saving') : state === 'error' ? t('chartsBoard.saveFailed') : params?.replaces ? t('chartsBoard.replaceInDashboard') : t('chartsBoard.addToDashboard')
  return <ChartCard chartKey={key} spec={spec} title={title} onSave={spec && state !== 'saved' ? () => void save() : undefined} saveLabel={saveLabel} />
}
