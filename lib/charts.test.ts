import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  availableLevels, chartKey, colorEntries, flattenTree, levelFromId, levelId, moveChart, newChartSpec, nodesAtDepth, removeChart, setChartColor,
  timeSeries, upsertChart,
} from './charts.ts'
import type { Blueprint } from './types/blueprint.ts'
import type { ChartNode } from './types/charts.ts'

const node = (key: string, amount: number, children: ChartNode[] = [], extra: Partial<ChartNode> = {}): ChartNode => ({
  key, label: key.toUpperCase(), amount, share: 0, parent_share: null, monthly_average: amount, count: 1, value: amount, coverage: 1, children, ...extra,
})

const bp = (): Blueprint => ({
  name: 'P',
  categories: [{ key: 'a', label: 'A' }],
  dimensions: [{ key: 'necessity', label: 'Necessità', values: [{ key: 'e', label: 'E' }] }],
  charts: [{ key: 'trend', label: 'Trend', kind: 'bar', levels: [{ by: 'month' }] }, { key: 'pie', label: 'Pie', kind: 'pie', levels: [{ by: 'category' }] }],
})

test('keys are slugified and unique; upsert replaces by key or by the chart it fixes', () => {
  assert.equal(chartKey('Spese per divisione', []), 'spese_per_divisione')
  assert.equal(chartKey('Trend', ['trend', 'trend_2']), 'trend_3')
  const spec = newChartSpec('Trend', ['trend'])
  assert.equal(spec.key, 'trend_2')
  let b = upsertChart(bp(), { ...spec, key: 'nuovo' })
  assert.deepEqual(b.charts!.map((c) => c.key), ['trend', 'pie', 'nuovo'])
  b = upsertChart(bp(), { ...spec, key: 'whatever', kind: 'line' }, 'trend')
  assert.deepEqual(b.charts!.map((c) => c.key), ['trend', 'pie'])
  assert.equal(b.charts![0].kind, 'line')
  b = upsertChart(bp(), { ...spec, key: 'pie', kind: 'treemap' })
  assert.equal(b.charts![1].kind, 'treemap')
  assert.deepEqual(removeChart(bp(), 'pie').charts!.map((c) => c.key), ['trend'])
  assert.deepEqual(moveChart(bp(), 'pie', -1).charts!.map((c) => c.key), ['pie', 'trend'])
  assert.deepEqual(moveChart(bp(), 'trend', -1).charts!.map((c) => c.key), ['trend', 'pie'])
})

test('available levels follow the blueprint and the flow; ids round-trip', () => {
  const levels = availableLevels(bp(), newChartSpec('x'))
  assert.ok(levels.some((l) => l.by === 'dimension' && l.dimension === 'necessity'))
  assert.ok(!levels.some((l) => l.by === 'flow'))
  assert.ok(availableLevels(bp(), { ...newChartSpec('x'), flow: 'both' }).some((l) => l.by === 'flow'))
  for (const l of levels) assert.deepEqual(levelFromId(levelId(l)), l)
  assert.equal(levelId({ by: 'category', depth: 2 }), 'category:2')
  assert.equal(levelId({ by: 'category' }), 'category')
})

test('time series pivot the month level into rows and the next level into columns', () => {
  const result = {
    levels: [{ by: 'month' as const, label: 'Mese' }, { by: 'flow' as const, label: 'Flusso' }],
    children: [
      node('2024-03', 30, [node('expense', 20), node('income', 10)]),
      node('2024-02', 5, [node('expense', 5)]),
    ],
  }
  const { rows, series } = timeSeries(result)
  assert.deepEqual(series, [{ key: 'expense', label: 'EXPENSE' }, { key: 'income', label: 'INCOME' }])
  assert.deepEqual(rows, [{ month: '2024-02', expense: 5 }, { month: '2024-03', expense: 20, income: 10 }])
  // a month level after another level: the earlier level is summed over
  const nested = {
    levels: [{ by: 'account' as const, label: 'Conto' }, { by: 'month' as const, label: 'Mese' }],
    children: [node('1', 10, [node('2024-03', 10, [], { budget: 50 })]), node('2', 7, [node('2024-03', 7)])],
  }
  assert.deepEqual(timeSeries(nested).rows, [{ month: '2024-03', amount: 17, budget: 50 }])
  assert.deepEqual(timeSeries({ levels: [{ by: 'account', label: 'C' }], children: [] }), { rows: [], series: [] })
})

test('tree walkers give depth slices and flat rows', () => {
  const tree = [node('a', 3, [node('a1', 2), node('a2', 1)]), node('b', 1)]
  assert.deepEqual(nodesAtDepth({ children: tree }, 2).map((x) => [x.node.key, x.path.map((p) => p.key)]), [['a1', ['a']], ['a2', ['a']]])
  assert.deepEqual(flattenTree(tree).map((r) => `${r.depth}:${r.node.key}`), ['0:a', '1:a1', '1:a2', '0:b'])
})

test('chart colours are set and cleared per part; the colourable parts list every key once with its path', () => {
  const spec = newChartSpec('x')
  let s = setChartColor(spec, 'food', '#ABCDEF')
  assert.deepEqual(s.colors, { food: '#abcdef' })
  s = setChartColor(s, 'food', null)
  assert.equal('colors' in s, false)
  const result = {
    children: [
      node('a', 100, [node('leaf', 60), node('_other', 40)]),
      node('b', 50, [node('leaf', 50)]),
    ],
  }
  const entries = colorEntries(result)
  assert.deepEqual(entries.map((e) => [e.key, e.depth]), [['a', 0], ['leaf', 1], ['b', 0]])
  assert.deepEqual(entries[1].path.map((n) => n.key), ['a', 'leaf'])
  assert.equal(colorEntries(result, 2).length, 2)
  const series = timeSeries({
    levels: [{ by: 'month', label: 'Mese' }, { by: 'category', label: 'Categoria' }],
    children: [node('2024-01', 10, [node('food', 10, [], { color: '#123456' })]), node('2024-02', 5, [node('food', 5)])],
  }).series
  assert.deepEqual(series, [{ key: 'food', label: 'FOOD', color: '#123456' }])
})
