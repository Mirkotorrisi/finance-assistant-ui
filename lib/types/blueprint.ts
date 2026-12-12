/** Mirrors finance-assistant-api/src/blueprint/schema.py (the API validates; the UI only displays and edits a few fields). */

export interface BlueprintCategory {
  key: string
  label: string
  description?: string
  examples?: string[]
  aliases?: string[]
  kind?: 'expense' | 'income' | 'investment'
  attributes?: Record<string, unknown>
  /** Where the category sits on each dimension: dimension key -> value key; children inherit. */
  dimensions?: Record<string, string>
  /** The category's colour in every chart (hex); children inherit. Absent = the palette decides. */
  color?: string | null
  children?: BlueprintCategory[]
}

export interface BlueprintGroup {
  key: string
  label: string
  description?: string
  members: string[]
}

export interface BlueprintDimension {
  key: string
  label: string
  description?: string
  values: { key: string; label: string }[]
}

export type BudgetPeriod = 'monthly' | 'yearly'
export type BudgetFlow = 'expense' | 'income'

/** A target per period on a category, a group, a dimension value, or (none set) the whole flow. */
export interface BlueprintBudget {
  key: string
  label?: string
  category?: string | null
  group?: string | null
  dimension?: string | null
  value?: string | null
  amount: number
  period?: BudgetPeriod
  flow?: BudgetFlow
  note?: string
}

export type ChartKind = 'pie' | 'bar' | 'stacked_bar' | 'line' | 'bubble' | 'treemap' | 'sunburst' | 'table'
export type ChartFlow = 'expense' | 'income' | 'both'
export type ChartRange =
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'last_12_months'
  | 'this_year'
  | 'last_year'
  | 'all'
  | 'custom'
export type ChartLevelBy = 'category' | 'group' | 'dimension' | 'account' | 'month' | 'merchant' | 'flow'
export type ChartMeasure = 'amount' | 'share' | 'monthly_average' | 'count'
export type ChartCompare = 'none' | 'budget' | 'previous_period'
export type ChartSize = 'sm' | 'md' | 'lg'

/** One nesting level of a chart. */
export interface ChartLevel {
  by: ChartLevelBy
  dimension?: string | null
  /** category: 1 = top of the tree; omitted = the category as recorded. */
  depth?: number | null
  /** keep the largest N, fold the rest into "other" */
  limit?: number | null
}

export interface ChartFilters {
  accounts?: number[]
  categories?: string[]
  groups?: string[]
  dimension_values?: Record<string, string[]>
}

/** A chart as a document (mirrors ChartSpec in the API): the dashboard is made of these. */
export interface ChartSpec {
  key: string
  label: string
  description?: string
  kind: ChartKind
  flow?: ChartFlow
  range?: ChartRange
  start?: string | null
  end?: string | null
  filters?: ChartFilters
  levels: ChartLevel[]
  measure?: ChartMeasure
  compare?: ChartCompare
  size?: ChartSize
  /** The user's colours for parts of this chart: node key -> hex. They win over the categories' own colours. */
  colors?: Record<string, string>
}

export interface Blueprint {
  schema_version?: number
  name: string
  description?: string
  currency?: string
  instructions?: string
  categories?: BlueprintCategory[]
  groups?: BlueprintGroup[]
  dimensions?: BlueprintDimension[]
  reports?: { key: string; label: string; group?: string | null; categories?: string[] }[]
  budgets?: BlueprintBudget[]
  charts?: ChartSpec[]
  rules?: { pattern: string; category: string }[]
  settings?: { detect_transfers?: boolean }
}

export interface Workspace {
  id: number
  name: string
  description: string | null
  owner_user_id: string | null
  blueprint_version: number
}

export interface BlueprintPreview {
  workspace_id: number
  current_version: number
  diff: {
    is_empty: boolean
    name_changed: boolean
    instructions_changed: boolean
    categories: {
      added: { key: string; label: string }[]
      removed: { key: string; label: string }[]
      renamed: { key: string; from: string; to: string }[]
      moved: { key: string; from: string | null; to: string | null }[]
      dimensions_changed?: string[]
      color_changed?: string[]
    }
    groups: { added: string[]; removed: string[]; changed: string[] }
    dimensions?: { added: string[]; removed: string[] }
    budgets?: { added: string[]; removed: string[]; changed: string[] }
    charts?: { added: string[]; removed: string[]; changed: string[] }
  }
  impact: {
    affected_transactions: number
    by_category: { key: string; label: string; transactions: number; texts: string[] }[]
  }
}

export interface TemplateInfo {
  key: string
  name: string
  description: string
}

export interface CategoryUsage {
  category: string
  /** The blueprint category it maps to, or null when the blueprint does not know the name. */
  key: string | null
  transactions: number
  net_amount: number
}
