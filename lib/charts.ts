/**
 * Pure helpers for charts as documents (ChartSpec): defaults, keys, the shapes the views need. No React, no fetch:
 * tested with `npm test`.
 */

import { slugify } from './blueprint-edit.ts'
import type { Blueprint, ChartKind, ChartLevel, ChartLevelBy, ChartSpec } from './types/blueprint'
import type { ChartNode, ChartResult } from './types/charts'

export const CHART_KINDS: ChartKind[] = ['bar', 'stacked_bar', 'line', 'pie', 'sunburst', 'treemap', 'bubble', 'table']
export const LEVEL_KINDS: ChartLevelBy[] = ['category', 'group', 'dimension', 'account', 'month', 'merchant', 'flow']
export const MAX_LEVELS = 10

/** A new chart to start the builder from: this month's expenses by top-level category, as a bar chart. */
export function newChartSpec(label: string, taken: string[] = []): ChartSpec {
  return {
    key: chartKey(label, taken),
    label,
    kind: 'bar',
    flow: 'expense',
    range: 'this_month',
    levels: [{ by: 'category', depth: 1 }],
    measure: 'amount',
    compare: 'none',
    size: 'md',
  }
}

export function chartKey(label: string, taken: string[]): string {
  const base = slugify(label || 'chart')
  let key = base
  for (let i = 2; taken.includes(key); i++) key = `${base}_${i}`
  return key
}

/** Insert or replace a chart in a blueprint (by `replaces` key, else by its own key, else appended). Returns a new blueprint. */
export function upsertChart(blueprint: Blueprint, spec: ChartSpec, replaces?: string | null): Blueprint {
  const charts = [...(blueprint.charts ?? [])]
  const taken = charts.map((c) => c.key)
  const target = replaces && taken.includes(replaces) ? replaces : spec.key
  const index = charts.findIndex((c) => c.key === target)
  const stored: ChartSpec = { ...spec, key: index >= 0 ? target : chartKey(spec.key || spec.label, taken) }
  if (index >= 0) charts[index] = stored
  else charts.push(stored)
  return { ...blueprint, charts }
}

export function removeChart(blueprint: Blueprint, key: string): Blueprint {
  return { ...blueprint, charts: (blueprint.charts ?? []).filter((c) => c.key !== key) }
}

export function moveChart(blueprint: Blueprint, key: string, direction: -1 | 1): Blueprint {
  const charts = [...(blueprint.charts ?? [])]
  const i = charts.findIndex((c) => c.key === key)
  const j = i + direction
  if (i < 0 || j < 0 || j >= charts.length) return blueprint
  ;[charts[i], charts[j]] = [charts[j], charts[i]]
  return { ...blueprint, charts }
}

/** The levels a blueprint can offer: a dimension level per dimension it has; `flow` only with flow 'both'. */
export function availableLevels(blueprint: Blueprint, spec: ChartSpec): ChartLevel[] {
  const base: ChartLevel[] = [
    { by: 'category', depth: 1 },
    { by: 'category', depth: 2 },
    { by: 'category' },
    { by: 'group' },
    ...(blueprint.dimensions ?? []).map((d): ChartLevel => ({ by: 'dimension', dimension: d.key })),
    { by: 'account' },
    { by: 'month' },
    { by: 'merchant' },
  ]
  if (spec.flow === 'both') base.push({ by: 'flow' })
  return base
}

/** One string per level, for selects: "category:1", "category", "dimension:necessity", "month"... */
export function levelId(level: ChartLevel): string {
  if (level.by === 'category') return level.depth ? `category:${level.depth}` : 'category'
  if (level.by === 'dimension') return `dimension:${level.dimension ?? ''}`
  return level.by
}

export function levelFromId(id: string): ChartLevel {
  const [by, rest] = id.split(':', 2) as [ChartLevelBy, string | undefined]
  if (by === 'category') return rest ? { by, depth: Number(rest) } : { by }
  if (by === 'dimension') return { by, dimension: rest ?? '' }
  return { by }
}

/** Does the spec have a month level, and at which position? (time charts put the months on the x axis) */
export function monthLevelIndex(spec: Pick<ChartSpec, 'levels'>): number {
  return spec.levels.findIndex((l) => l.by === 'month')
}

/** The nodes at a given depth of the result tree (depth 1 = the root's children), with their ancestry labels. */
export function nodesAtDepth(result: Pick<ChartResult, 'children'>, depth: number): { node: ChartNode; path: ChartNode[] }[] {
  const out: { node: ChartNode; path: ChartNode[] }[] = []
  const walk = (nodes: ChartNode[], path: ChartNode[], level: number) => {
    for (const n of nodes) {
      if (level === depth) out.push({ node: n, path })
      else walk(n.children, [...path, n], level + 1)
    }
  }
  walk(result.children, [], 1)
  return out
}

/**
 * Rows for a time chart: one row per month (the month level, wherever it sits), one column per series node of the
 * level right after the month level (or the amount alone when the month level is the last). Levels before the month
 * level are summed over.
 */
export function timeSeries(result: Pick<ChartResult, 'children' | 'levels'>): { rows: Record<string, number | string>[]; series: { key: string; label: string; color?: string }[] } {
  const mIndex = result.levels.findIndex((l) => l.by === 'month')
  if (mIndex < 0) return { rows: [], series: [] }
  const months = new Map<string, Record<string, number | string>>()
  const series = new Map<string, { label: string; color?: string }>()
  const hasSeries = mIndex + 1 < result.levels.length
  for (const { node: month } of nodesAtDepth(result, mIndex + 1)) {
    const row = months.get(month.key) ?? { month: month.key }
    if (hasSeries) {
      for (const s of month.children) {
        const color = s.color ?? series.get(s.key)?.color
        series.set(s.key, color ? { label: s.label, color } : { label: s.label })
        row[s.key] = (Number(row[s.key]) || 0) + s.amount
      }
    } else {
      row.amount = (Number(row.amount) || 0) + month.amount
      if (month.budget !== undefined) row.budget = month.budget
      if (month.previous !== undefined) row.previous = month.previous
    }
    months.set(month.key, row)
  }
  const rows = [...months.values()].sort((a, b) => String(a.month).localeCompare(String(b.month)))
  return { rows, series: hasSeries ? [...series].map(([key, v]) => ({ key, ...v })) : [{ key: 'amount', label: '' }] }
}

/** Set (hex) or clear (null) the colour of one part of a chart; an empty map is dropped from the spec. */
export function setChartColor(spec: ChartSpec, key: string, color: string | null): ChartSpec {
  const colors = { ...(spec.colors ?? {}) }
  if (color) colors[key] = color.toLowerCase()
  else delete colors[key]
  const rest: ChartSpec = { ...spec }
  delete rest.colors
  return Object.keys(colors).length ? { ...rest, colors } : rest
}

/**
 * The parts of a chart a user may colour, from its result: every distinct node key, depth first, the first `max`,
 * each with the path from its top-level ancestor (what decides its colour when it has none). The same key under
 * several parents (a category in two accounts) is listed once; "other" buckets are left out.
 */
export function colorEntries(result: Pick<ChartResult, 'children'>, max = 60): { key: string; label: string; depth: number; path: ChartNode[] }[] {
  const seen = new Set<string>()
  const out: { key: string; label: string; depth: number; path: ChartNode[] }[] = []
  const walk = (nodes: ChartNode[], path: ChartNode[]) => {
    for (const n of nodes) {
      if (out.length >= max) return
      const here = [...path, n]
      if (!seen.has(n.key) && !n.key.startsWith('_')) {
        seen.add(n.key)
        out.push({ key: n.key, label: n.label, depth: path.length, path: here })
      }
      walk(n.children, here)
    }
  }
  walk(result.children, [])
  return out
}

/** Flatten the tree for a table: depth-first rows with their depth. */
export function flattenTree(nodes: ChartNode[], depth = 0): { node: ChartNode; depth: number }[] {
  const out: { node: ChartNode; depth: number }[] = []
  for (const n of nodes) {
    out.push({ node: n, depth })
    out.push(...flattenTree(n.children, depth + 1))
  }
  return out
}

/** "2024-03" → a short month label in the given locale. */
export function monthLabel(month: string, locale: string): string {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return month
  return new Date(y, m - 1, 1).toLocaleDateString(locale, { month: 'short', year: '2-digit' })
}

/** The charts a project without any starts from (the same set the API templates ship): labels come from the caller. */
export function defaultCharts(labels: { trend: string; byCategory: string; categoryTree: string; byAccount: string }): ChartSpec[] {
  return [
    { key: 'trend', label: labels.trend, kind: 'bar', flow: 'both', range: 'last_12_months', levels: [{ by: 'month' }, { by: 'flow' }], size: 'lg' },
    { key: 'by_category', label: labels.byCategory, kind: 'pie', flow: 'expense', range: 'this_month', levels: [{ by: 'category', depth: 1, limit: 8 }] },
    { key: 'category_tree', label: labels.categoryTree, kind: 'bubble', flow: 'expense', range: 'last_3_months', levels: [{ by: 'category', depth: 1 }, { by: 'category' }], size: 'lg' },
    { key: 'by_account', label: labels.byAccount, kind: 'bar', flow: 'expense', range: 'last_3_months', levels: [{ by: 'account' }] },
  ]
}
