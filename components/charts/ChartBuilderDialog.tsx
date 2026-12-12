'use client'

/**
 * The builder: a form over a ChartSpec with a live preview. It never saves by itself: `onSave` gives the spec back
 * to whoever owns the blueprint (the dashboard board, the blueprint editor).
 */

import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Plus, RotateCcw, X } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { ChartView } from './ChartView'
import { chartsService } from '@/lib/services/charts.service'
import { accountsService } from '@/lib/services/accounts.service'
import { availableLevels, CHART_KINDS, colorEntries, levelFromId, levelId, MAX_LEVELS, setChartColor } from '@/lib/charts'
import { chartColors, toHex } from '@/lib/chart-colors'
import { flatten } from '@/lib/blueprint-edit'
import { useTranslation } from '@/lib/i18n'
import type { Blueprint, ChartCompare, ChartFlow, ChartKind, ChartLevel, ChartMeasure, ChartRange, ChartSize, ChartSpec } from '@/lib/types/blueprint'
import type { ChartResult } from '@/lib/types/charts'
import type { Account } from '@/lib/types/account'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  blueprint: Blueprint
  initial: ChartSpec
  onSave: (spec: ChartSpec) => void
}

const RANGES: ChartRange[] = ['this_month', 'last_month', 'last_3_months', 'last_6_months', 'last_12_months', 'this_year', 'last_year', 'all', 'custom']

export function ChartBuilderDialog({ open, onOpenChange, blueprint, initial, onSave }: Props) {
  const { t } = useTranslation()
  const [spec, setSpec] = useState<ChartSpec>(initial)
  const [preview, setPreview] = useState<ChartResult | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [showFilters, setShowFilters] = useState(false)
  const [showColors, setShowColors] = useState(Boolean(initial.colors && Object.keys(initial.colors).length))

  // callers mount the dialog afresh for every chart they open, so `initial` never changes while it is open

  useEffect(() => {
    if (!open) return
    accountsService.list(true).then(setAccounts).catch(() => setAccounts([]))
  }, [open])

  const specJson = JSON.stringify(spec)
  useEffect(() => {
    if (!open) return
    let cancelled = false
    const timer = setTimeout(() => {
      chartsService
        .run(JSON.parse(specJson) as ChartSpec)
        .then((r) => {
          if (cancelled) return
          setPreview(r)
          setPreviewError(null)
        })
        .catch((err) => !cancelled && setPreviewError(err instanceof Error ? err.message : String(err)))
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [specJson, open])

  const levels = useMemo(() => availableLevels(blueprint, spec), [blueprint, spec])
  const levelLabel = (l: ChartLevel) => {
    if (l.by === 'category') return l.depth ? t('chartBuilder.levels.categoryDepth', { n: l.depth }) : t('chartBuilder.levels.category')
    if (l.by === 'dimension') return blueprint.dimensions?.find((d) => d.key === l.dimension)?.label ?? l.dimension ?? ''
    return t(`chartBuilder.levels.${l.by}`)
  }
  const categories = flatten(blueprint.categories).filter(({ depth }) => depth < 2)
  const filters = spec.filters ?? {}
  const setFilters = (next: ChartSpec['filters']) => setSpec({ ...spec, filters: next })
  const toggle = <T,>(list: T[] | undefined, value: T): T[] => (list?.includes(value) ? list.filter((v) => v !== value) : [...(list ?? []), value])

  const patchLevel = (i: number, next: ChartLevel) => setSpec({ ...spec, levels: spec.levels.map((l, j) => (j === i ? next : l)) })
  const moveLevel = (i: number, d: -1 | 1) => {
    const next = [...spec.levels]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    setSpec({ ...spec, levels: next })
  }
  const colourable = useMemo(() => (preview ? colorEntries(preview) : []), [preview])
  const colorOf = useMemo(() => chartColors(preview?.children ?? [], spec.colors), [preview, spec.colors])
  const chosenCount = Object.keys(spec.colors ?? {}).length
  const valid = spec.label.trim().length > 0 && spec.levels.length > 0 && (spec.range !== 'custom' || (spec.start && spec.end))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t('chartBuilder.title')}</DialogTitle>
          <DialogDescription>{t('chartBuilder.help')}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="eyebrow">{t('chartBuilder.label')}</Label>
              <Input value={spec.label} onChange={(e) => setSpec({ ...spec, label: e.target.value })} className="h-9" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="eyebrow">{t('chartBuilder.kind')}</Label>
                <Select value={spec.kind} onChange={(e) => setSpec({ ...spec, kind: e.target.value as ChartKind })} className="h-9 text-sm">
                  {CHART_KINDS.map((k) => <option key={k} value={k}>{t(`chartBuilder.kinds.${k}`)}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="eyebrow">{t('chartBuilder.flow')}</Label>
                <Select
                  value={spec.flow ?? 'expense'}
                  onChange={(e) => {
                    const flow = e.target.value as ChartFlow
                    setSpec({ ...spec, flow, levels: flow === 'both' ? spec.levels : spec.levels.filter((l) => l.by !== 'flow') })
                  }}
                  className="h-9 text-sm"
                >
                  <option value="expense">{t('chartBuilder.flows.expense')}</option>
                  <option value="income">{t('chartBuilder.flows.income')}</option>
                  <option value="both">{t('chartBuilder.flows.both')}</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="eyebrow">{t('chartBuilder.range')}</Label>
                <Select value={spec.range ?? 'last_12_months'} onChange={(e) => setSpec({ ...spec, range: e.target.value as ChartRange })} className="h-9 text-sm">
                  {RANGES.map((r) => <option key={r} value={r}>{t(`chartBuilder.ranges.${r}`)}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="eyebrow">{t('chartBuilder.size')}</Label>
                <Select value={spec.size ?? 'md'} onChange={(e) => setSpec({ ...spec, size: e.target.value as ChartSize })} className="h-9 text-sm">
                  <option value="sm">{t('chartBuilder.sizes.sm')}</option>
                  <option value="md">{t('chartBuilder.sizes.md')}</option>
                  <option value="lg">{t('chartBuilder.sizes.lg')}</option>
                </Select>
              </div>
              {spec.range === 'custom' && (
                <>
                  <div className="space-y-1">
                    <Label className="eyebrow">{t('common.from')}</Label>
                    <Input type="date" value={spec.start ?? ''} onChange={(e) => setSpec({ ...spec, start: e.target.value })} className="num h-9" />
                  </div>
                  <div className="space-y-1">
                    <Label className="eyebrow">{t('common.to')}</Label>
                    <Input type="date" value={spec.end ?? ''} onChange={(e) => setSpec({ ...spec, end: e.target.value })} className="num h-9" />
                  </div>
                </>
              )}
            </div>

            <div className="space-y-2">
              <Label className="eyebrow">{t('chartBuilder.levelsTitle')}</Label>
              <p className="text-xs text-muted-foreground">{t('chartBuilder.levelsHelp')}</p>
              {spec.levels.map((level, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="num w-5 text-xs text-muted-foreground">{i + 1}.</span>
                  <Select value={levelId(level)} onChange={(e) => patchLevel(i, { ...levelFromId(e.target.value), limit: level.limit })} className="h-8 min-w-0 flex-1 text-sm">
                    {levels.map((l) => <option key={levelId(l)} value={levelId(l)}>{levelLabel(l)}</option>)}
                  </Select>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    placeholder={t('chartBuilder.limit')}
                    title={t('chartBuilder.limitHelp')}
                    value={level.limit ?? ''}
                    onChange={(e) => patchLevel(i, { ...level, limit: e.target.value ? Number(e.target.value) : null })}
                    className="num h-8 w-20"
                  />
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={i === 0} onClick={() => moveLevel(i, -1)}><ChevronUp className="h-3.5 w-3.5" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={i === spec.levels.length - 1} onClick={() => moveLevel(i, 1)}><ChevronDown className="h-3.5 w-3.5" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={spec.levels.length === 1} onClick={() => setSpec({ ...spec, levels: spec.levels.filter((_, j) => j !== i) })}><X className="h-3.5 w-3.5" /></Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={spec.levels.length >= MAX_LEVELS} onClick={() => setSpec({ ...spec, levels: [...spec.levels, { by: 'category' }] })}>
                <Plus className="h-3.5 w-3.5" />
                {t('chartBuilder.addLevel')}
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="eyebrow">{t('chartBuilder.measure')}</Label>
                <Select value={spec.measure ?? 'amount'} onChange={(e) => setSpec({ ...spec, measure: e.target.value as ChartMeasure })} className="h-9 text-sm">
                  {(['amount', 'share', 'monthly_average', 'count'] as const).map((m) => <option key={m} value={m}>{t(`chartBuilder.measures.${m}`)}</option>)}
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="eyebrow">{t('chartBuilder.compare')}</Label>
                <Select value={spec.compare ?? 'none'} onChange={(e) => setSpec({ ...spec, compare: e.target.value as ChartCompare })} className="h-9 text-sm">
                  {(['none', 'budget', 'previous_period'] as const).map((c) => <option key={c} value={c}>{t(`chartBuilder.compares.${c}`)}</option>)}
                </Select>
              </div>
            </div>

            <div>
              <button type="button" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline" onClick={() => setShowFilters(!showFilters)}>
                {showFilters ? t('chartBuilder.hideFilters') : t('chartBuilder.showFilters')}
              </button>
              {showFilters && (
                <div className="mt-2 space-y-3 rounded-lg border border-border/60 p-3 text-sm">
                  {accounts.length > 0 && (
                    <div>
                      <p className="eyebrow mb-1">{t('chartBuilder.filterAccounts')}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {accounts.map((a) => (
                          <label key={a.id} className="flex items-center gap-1.5 text-xs">
                            <input type="checkbox" checked={filters.accounts?.includes(a.id) ?? false} onChange={() => setFilters({ ...filters, accounts: toggle(filters.accounts, a.id) })} />
                            {a.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <p className="eyebrow mb-1">{t('chartBuilder.filterCategories')}</p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {categories.map(({ node, depth }) => (
                        <label key={node.key} className="flex items-center gap-1.5 text-xs" style={{ marginLeft: depth ? 8 : 0 }}>
                          <input type="checkbox" checked={filters.categories?.includes(node.key) ?? false} onChange={() => setFilters({ ...filters, categories: toggle(filters.categories, node.key) })} />
                          {node.label}
                        </label>
                      ))}
                    </div>
                  </div>
                  {(blueprint.groups ?? []).length > 0 && (
                    <div>
                      <p className="eyebrow mb-1">{t('chartBuilder.filterGroups')}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {(blueprint.groups ?? []).map((g) => (
                          <label key={g.key} className="flex items-center gap-1.5 text-xs">
                            <input type="checkbox" checked={filters.groups?.includes(g.key) ?? false} onChange={() => setFilters({ ...filters, groups: toggle(filters.groups, g.key) })} />
                            {g.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  {(blueprint.dimensions ?? []).map((d) => (
                    <div key={d.key}>
                      <p className="eyebrow mb-1">{d.label}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {d.values.map((v) => (
                          <label key={v.key} className="flex items-center gap-1.5 text-xs">
                            <input
                              type="checkbox"
                              checked={filters.dimension_values?.[d.key]?.includes(v.key) ?? false}
                              onChange={() => {
                                const next = toggle(filters.dimension_values?.[d.key], v.key)
                                const dims = { ...(filters.dimension_values ?? {}) }
                                if (next.length) dims[d.key] = next
                                else delete dims[d.key]
                                setFilters({ ...filters, dimension_values: dims })
                              }}
                            />
                            {v.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <button type="button" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline" onClick={() => setShowColors(!showColors)}>
                {showColors ? t('chartBuilder.hideColors') : t('chartBuilder.showColors', { n: chosenCount })}
              </button>
              {showColors && (
                <div className="mt-2 space-y-2 rounded-lg border border-border/60 p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-muted-foreground">{t('chartBuilder.colorsHelp')}</p>
                    {chosenCount > 0 && (
                      <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 gap-1 text-xs" onClick={() => setSpec(Object.keys(spec.colors ?? {}).reduce((acc, k) => setChartColor(acc, k, null), spec))}>
                        <RotateCcw className="h-3 w-3" />
                        {t('chartBuilder.resetColors')}
                      </Button>
                    )}
                  </div>
                  {colourable.length === 0 ? (
                    <p className="text-xs text-muted-foreground">{t('charts.noPeriodData')}</p>
                  ) : (
                    <ul className="max-h-60 space-y-1 overflow-y-auto pr-1">
                      {colourable.map(({ key, label, depth, path }) => {
                        const chosen = spec.colors?.[key]
                        return (
                          <li key={key} className="flex items-center gap-2" style={{ paddingLeft: depth * 14 }}>
                            <input
                              type="color"
                              value={chosen ?? toHex(colorOf(path)) ?? '#9aa0ad'}
                              onChange={(e) => setSpec(setChartColor(spec, key, e.target.value))}
                              aria-label={label}
                              title={label}
                              className={`h-6 w-8 shrink-0 cursor-pointer rounded border bg-transparent p-0.5 ${chosen ? 'border-foreground/40' : 'border-border'}`}
                            />
                            <span className={`min-w-0 flex-1 truncate text-xs ${depth ? 'text-muted-foreground' : ''}`}>{label}</span>
                            {chosen && (
                              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" title={t('chartBuilder.resetColor')} onClick={() => setSpec(setChartColor(spec, key, null))}>
                                <X className="h-3 w-3" />
                              </Button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-border/60 bg-card p-3">
            <p className="eyebrow mb-2">{t('chartBuilder.preview')}</p>
            {previewError ? (
              <p className="text-sm text-destructive">{previewError}</p>
            ) : preview ? (
              <ChartView result={preview} kind={spec.kind} height={300} colors={spec.colors} />
            ) : (
              <div className="shimmer h-[300px] rounded-lg bg-muted" />
            )}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('common.cancel')}</Button>
          <Button type="button" disabled={!valid} onClick={() => onSave(spec)}>{t('chartBuilder.save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
