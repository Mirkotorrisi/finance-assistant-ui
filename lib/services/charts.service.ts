/**
 * Charts service – runs a blueprint chart (saved by key, or an ad-hoc spec) through POST /api/reports/chart.
 */

import { post } from './http'
import type { ChartSpec } from '@/lib/types/blueprint'
import type { ChartResult } from '@/lib/types/charts'

export const chartsService = {
  /** Run a saved chart of the current project's blueprint. */
  runSaved(key: string): Promise<ChartResult> {
    return post<ChartResult>('/api/reports/chart', { key })
  },

  /** Run an ad-hoc spec; nothing is stored. */
  run(spec: ChartSpec): Promise<ChartResult> {
    return post<ChartResult>('/api/reports/chart', { spec })
  },
}
