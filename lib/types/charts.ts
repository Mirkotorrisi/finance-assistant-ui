import type { ChartCompare, ChartFlow, ChartKind, ChartLevelBy, ChartMeasure, ChartRange } from './blueprint'

/** One node of the tree `POST /api/reports/chart` answers. */
export interface ChartNode {
  key: string
  label: string
  amount: number
  /** share of the chart's total */
  share: number
  /** share of the parent node (null on the root's children only before the API fills it) */
  parent_share: number | null
  monthly_average: number
  count: number
  /** the value of the spec's measure */
  value: number
  /** confirmed share of the amount, 0..1 */
  coverage: number
  /** the chart's or the category's colour (hex), null when the palette decides */
  color?: string | null
  children: ChartNode[]
  // level metadata
  category?: string | null
  mapped?: boolean
  group?: string | null
  dimension?: string
  value_key?: string
  account_id?: number | null
  month?: string
  merchant?: string
  flow?: 'expense' | 'income'
  folded?: number
  // comparisons
  budget?: number
  budget_key?: string
  previous?: number
}

export interface ChartLevelInfo {
  by: ChartLevelBy
  dimension?: string | null
  depth?: number | null
  limit?: number | null
  label: string
}

export interface ChartResult {
  workspace_id: number
  key: string
  label: string
  kind: ChartKind
  flow: ChartFlow
  measure: ChartMeasure
  compare: ChartCompare
  range: ChartRange
  start: string
  end: string
  months: number
  currency: string
  levels: ChartLevelInfo[]
  total: number
  count: number
  coverage: { total: number; reviewed_share: number }
  children: ChartNode[]
  notes: string[]
  budget?: number
  budget_key?: string
  previous?: number
}
