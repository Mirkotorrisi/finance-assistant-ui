'use client'

import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { useTranslation } from '@/lib/i18n'
import { budgetKey, flatten } from '@/lib/blueprint-edit'
import type { Blueprint, BlueprintBudget } from '@/lib/types/blueprint'

interface Props {
  draft: Blueprint
  onChange: (next: Blueprint) => void
}

type Scope = 'total' | 'category' | 'group' | 'dimension'

function scopeOf(b: BlueprintBudget): Scope {
  if (b.category) return 'category'
  if (b.group) return 'group'
  if (b.dimension) return 'dimension'
  return 'total'
}

/** The target as one select value: "category:rent", "group:minchiate", "dimension:necessity=discretionary", "total". */
function targetValue(b: BlueprintBudget): string {
  const scope = scopeOf(b)
  if (scope === 'category') return `category:${b.category}`
  if (scope === 'group') return `group:${b.group}`
  if (scope === 'dimension') return `dimension:${b.dimension}=${b.value}`
  return 'total'
}

function withTarget(b: BlueprintBudget, value: string): BlueprintBudget {
  const base: BlueprintBudget = { ...b, category: null, group: null, dimension: null, value: null }
  if (value === 'total') return base
  const [scope, rest] = value.split(':', 2) as [Scope, string]
  if (scope === 'category') return { ...base, category: rest }
  if (scope === 'group') return { ...base, group: rest }
  const [dimension, dimValue] = rest.split('=', 2)
  return { ...base, dimension, value: dimValue }
}

/**
 * The blueprint's budgets: a target amount per month or year on a category (with everything below it), a group, a
 * value of a dimension, or the whole spending; income targets too. Measured on the dashboard and in chat
 * (BudgetStatus); the amounts are the user's own, the editor never suggests one.
 */
export function BudgetsEditor({ draft, onChange }: Props) {
  const { t } = useTranslation()
  const budgets = draft.budgets ?? []
  const categories = flatten(draft.categories)
  const groups = draft.groups ?? []
  const dimensions = draft.dimensions ?? []

  const patch = (key: string, fn: (b: BlueprintBudget) => BlueprintBudget) =>
    onChange({ ...draft, budgets: budgets.map((b) => (b.key === key ? fn(b) : b)) })

  const add = () => {
    const first = categories[0]?.node.key
    const seed: Omit<BlueprintBudget, 'key'> = { category: first ?? null, amount: 100, period: 'monthly', flow: 'expense' }
    onChange({ ...draft, budgets: [...budgets, { key: budgetKey(seed, budgets.map((b) => b.key)), ...seed }] })
  }

  const remove = (key: string) => onChange({ ...draft, budgets: budgets.filter((b) => b.key !== key) })

  return (
    <div className="space-y-3">
      {budgets.map((b) => (
        <div key={b.key} className="rounded-lg border border-border/60 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={targetValue(b)}
              onChange={(e) => patch(b.key, (x) => withTarget(x, e.target.value))}
              aria-label={t('blueprintEditor.budgetTarget')}
              className="h-8 w-full text-sm sm:w-60"
            >
              <option value="total">{t('blueprintEditor.budgetTotal')}</option>
              {categories.length > 0 && (
                <optgroup label={t('blueprintEditor.categories')}>
                  {categories.map(({ node, depth }) => (
                    <option key={node.key} value={`category:${node.key}`}>
                      {' '.repeat(depth * 2)}{node.label}
                    </option>
                  ))}
                </optgroup>
              )}
              {groups.length > 0 && (
                <optgroup label={t('blueprintEditor.groups')}>
                  {groups.map((g) => (
                    <option key={g.key} value={`group:${g.key}`}>{g.label}</option>
                  ))}
                </optgroup>
              )}
              {dimensions.map((d) => (
                <optgroup key={d.key} label={d.label}>
                  {d.values.map((v) => (
                    <option key={v.key} value={`dimension:${d.key}=${v.key}`}>{d.label}: {v.label}</option>
                  ))}
                </optgroup>
              ))}
            </Select>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                inputMode="decimal"
                min={0.01}
                step="0.01"
                value={Number.isFinite(b.amount) ? b.amount : ''}
                onChange={(e) => patch(b.key, (x) => ({ ...x, amount: Number(e.target.value) }))}
                aria-label={t('blueprintEditor.budgetAmount')}
                className="num h-8 w-28 text-right"
              />
              <span className="text-xs text-muted-foreground">{draft.currency ?? 'EUR'}</span>
            </div>
            <Select
              value={b.period ?? 'monthly'}
              onChange={(e) => patch(b.key, (x) => ({ ...x, period: e.target.value as BlueprintBudget['period'] }))}
              aria-label={t('blueprintEditor.budgetPeriod')}
              className="h-8 w-28 text-sm"
            >
              <option value="monthly">{t('blueprintEditor.budgetMonthly')}</option>
              <option value="yearly">{t('blueprintEditor.budgetYearly')}</option>
            </Select>
            <Select
              value={b.flow ?? 'expense'}
              onChange={(e) => patch(b.key, (x) => ({ ...x, flow: e.target.value as BlueprintBudget['flow'] }))}
              aria-label={t('blueprintEditor.budgetFlow')}
              className="h-8 w-32 text-sm"
            >
              <option value="expense">{t('blueprintEditor.budgetExpense')}</option>
              <option value="income">{t('blueprintEditor.budgetIncome')}</option>
            </Select>
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" title={t('blueprintEditor.remove')} onClick={() => remove(b.key)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Input
              value={b.label ?? ''}
              onChange={(e) => patch(b.key, (x) => ({ ...x, label: e.target.value }))}
              placeholder={t('blueprintEditor.budgetLabel')}
              aria-label={t('blueprintEditor.budgetLabel')}
              className="h-8 w-full sm:w-60"
            />
            <Input
              value={b.note ?? ''}
              onChange={(e) => patch(b.key, (x) => ({ ...x, note: e.target.value }))}
              placeholder={t('blueprintEditor.budgetNote')}
              aria-label={t('blueprintEditor.budgetNote')}
              className="h-8 min-w-0 flex-1"
            />
            {(!Number.isFinite(b.amount) || b.amount <= 0) && (
              <span className="basis-full text-xs text-destructive">{t('blueprintEditor.budgetAmountInvalid')}</span>
            )}
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={add} disabled={categories.length === 0 && groups.length === 0}>
        <Plus className="h-3.5 w-3.5" />
        {t('blueprintEditor.addBudget')}
      </Button>
    </div>
  )
}
