export interface TopCategory {
  category: string
  amount: number
  count: number
}

export interface MonthlySummary {
  month: string
  income: number
  expenses: number
  net: number
  top_categories: TopCategory[]
}

export interface DistributionItem {
  name: string
  amount: number
  percent: number
  count: number
}

export interface SpendingDistribution {
  start_date: string
  end_date: string
  group_by: string
  total_amount: number
  distribution: DistributionItem[]
}

export interface TypeBreakdownItem {
  amount: number
  percent: number
}

export interface AccountBreakdownItem {
  account_id: number
  name: string
  type: string
  category: string
  balance: number
  percent: number
  currency: string
}

export interface AccountBreakdown {
  total_balance: number
  by_type: Record<string, TypeBreakdownItem>
  accounts: AccountBreakdownItem[]
}

export interface SpendingDistributionParams {
  start_date: string
  end_date: string
  group_by?: string
}

// ---- Budgets (GET /api/reports/budgets) ----

export type BudgetStatusKind = 'ok' | 'warning' | 'over' | 'behind' | 'on_track' | 'reached'
export type BudgetPace = 'on_track' | 'ahead' | 'behind'

export interface BudgetItem {
  key: string
  label: string
  scope: 'category' | 'group' | 'dimension' | 'total'
  target: { category: string | null; group: string | null; dimension: string | null; value: string | null }
  target_label: string
  flow: 'expense' | 'income'
  period: 'monthly' | 'yearly'
  period_start: string
  period_end: string
  amount: number
  spent: number
  remaining: number
  ratio: number
  /** Share of the period elapsed as of `as_of`, 0..1. */
  elapsed: number
  /** The spend expected so far at a constant pace. */
  expected: number
  status: BudgetStatusKind
  pace: BudgetPace
  transaction_count: number
  coverage: {
    total: number
    reviewed_amount: number
    unreviewed_amount: number
    reviewed_share: number
    reviewed_transactions: number
    unreviewed_transactions: number
  } | null
  note: string
}

export interface BudgetReport {
  workspace_id: number
  month: string
  as_of: string
  currency: string
  items: BudgetItem[]
  summary: { count: number; over: number; warning: number; behind: number }
}
