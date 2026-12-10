'use client'

/**
 * Draws the tree `POST /api/reports/chart` answers, in the shape the spec asks for. Pure presentation: the data and
 * the nesting come from the API, this file only chooses marks and colours.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { hierarchy, pack, partition, type HierarchyCircularNode, type HierarchyRectangularNode } from 'd3-hierarchy'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, Treemap, XAxis, YAxis,
} from 'recharts'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, frozenLeft, frozenRight, phoneHidden, tableBleed } from '@/components/ui/table'
import { distinctColors, OTHER_COLOR, SERIES_COLORS, SERIES_INK } from '@/lib/chart-colors'
import { flattenTree, monthLabel, monthLevelIndex, timeSeries } from '@/lib/charts'
import { formatCompact, formatCurrency, formatWholeCurrency } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'
import type { ChartKind } from '@/lib/types/blueprint'
import type { ChartNode, ChartResult } from '@/lib/types/charts'

interface Props {
  result: ChartResult
  kind?: ChartKind
  height?: number
}

const OTHER_KEYS = new Set(['_other', '_ungrouped', '_untagged', '_no_account'])

function colorMap(nodes: ChartNode[]): (node: ChartNode) => string {
  const colors = distinctColors(nodes.filter((n) => !OTHER_KEYS.has(n.key)).map((n) => n.label))
  return (node) => (OTHER_KEYS.has(node.key) ? OTHER_COLOR : colors.get(node.label) ?? OTHER_COLOR)
}

const tooltipStyle = {
  contentStyle: { background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12, color: 'var(--popover-foreground)' },
  labelStyle: { color: 'var(--muted-foreground)' },
  itemStyle: { color: 'var(--popover-foreground)' },
}

export function ChartView({ result, kind, height = 300 }: Props) {
  const { t, locale } = useTranslation()
  const localeCode = locale === 'en' ? 'en-US' : 'it-IT'
  const shape = kind ?? result.kind
  const currency = result.currency
  const money = (v: number) => formatCurrency(v, currency)
  const hasMonths = monthLevelIndex(result) >= 0

  if (result.children.length === 0) {
    return <p className="flex items-center justify-center text-sm text-muted-foreground" style={{ height: Math.min(height, 120) }}>{t('charts.noPeriodData')}</p>
  }

  if (shape === 'table') return <ChartTable result={result} />

  if ((shape === 'bar' || shape === 'stacked_bar' || shape === 'line') && hasMonths) {
    const { rows, series } = timeSeries(result)
    const data = rows.map((r) => ({ ...r, label: monthLabel(String(r.month), localeCode) }))
    const named = series[0]?.key !== 'amount'
    const seriesColor = (i: number, key: string) => (key === 'expense' ? SERIES_COLORS[1] : key === 'income' ? SERIES_COLORS[2] : SERIES_COLORS[i % SERIES_COLORS.length])
    const extras = !named && rows.some((r) => r.budget !== undefined || r.previous !== undefined)
    const Chart = shape === 'line' ? LineChart : BarChart
    return (
      <ResponsiveContainer width="100%" height={height}>
        <Chart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => formatCompact(v)} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={48} />
          <Tooltip {...tooltipStyle} formatter={(v) => money(Number(v))} />
          {(named || extras) && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {series.map((s, i) =>
            shape === 'line' ? (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.label || t('charts.total')} stroke={seriesColor(i, s.key)} strokeWidth={2} dot={false} />
            ) : (
              <Bar key={s.key} dataKey={s.key} name={s.label || t('charts.total')} fill={seriesColor(i, s.key)} stackId={shape === 'stacked_bar' ? 'a' : undefined} radius={[3, 3, 0, 0]} maxBarSize={36} />
            ),
          )}
          {extras && rows.some((r) => r.budget !== undefined) && <Line type="step" dataKey="budget" name={t('chartsBoard.budget')} stroke={SERIES_INK} strokeDasharray="4 3" dot={false} />}
          {extras && rows.some((r) => r.previous !== undefined) && (
            shape === 'line'
              ? <Line type="monotone" dataKey="previous" name={t('chartsBoard.previous')} stroke={OTHER_COLOR} dot={false} />
              : <Bar dataKey="previous" name={t('chartsBoard.previous')} fill={OTHER_COLOR} radius={[3, 3, 0, 0]} maxBarSize={36} />
          )}
        </Chart>
      </ResponsiveContainer>
    )
  }

  if (shape === 'bar' || shape === 'line') {
    const colorOf = colorMap(result.children)
    const data = result.children.map((n) => ({ ...n, name: n.label }))
    const withBudget = data.some((n) => n.budget !== undefined)
    const withPrevious = data.some((n) => n.previous !== undefined)
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} interval={0} angle={data.length > 6 ? -30 : 0} textAnchor={data.length > 6 ? 'end' : 'middle'} height={data.length > 6 ? 56 : 30} />
          <YAxis tickFormatter={(v: number) => formatCompact(v)} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={48} />
          <Tooltip {...tooltipStyle} formatter={(v) => money(Number(v))} />
          {(withBudget || withPrevious) && <Legend wrapperStyle={{ fontSize: 12 }} />}
          <Bar dataKey="amount" name={t('charts.total')} radius={[3, 3, 0, 0]} maxBarSize={48}>
            {data.map((n) => <Cell key={n.key} fill={colorOf(n)} />)}
          </Bar>
          {withBudget && <Bar dataKey="budget" name={t('chartsBoard.budget')} fill={SERIES_INK} fillOpacity={0.35} radius={[3, 3, 0, 0]} maxBarSize={48} />}
          {withPrevious && <Bar dataKey="previous" name={t('chartsBoard.previous')} fill={OTHER_COLOR} radius={[3, 3, 0, 0]} maxBarSize={48} />}
        </BarChart>
      </ResponsiveContainer>
    )
  }

  if (shape === 'stacked_bar') {
    // no month level: first level on the x axis, second level stacked
    const keys = new Map<string, string>()
    const data = result.children.map((n) => {
      const row: Record<string, string | number> = { name: n.label }
      for (const c of n.children) {
        keys.set(c.key, c.label)
        row[c.key] = c.amount
      }
      if (n.children.length === 0) row.amount = n.amount
      return row
    })
    const series = keys.size ? [...keys] : [['amount', t('charts.total')]]
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v: number) => formatCompact(v)} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={48} />
          <Tooltip {...tooltipStyle} formatter={(v) => money(Number(v))} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map(([key, label], i) => (
            <Bar key={key} dataKey={key} name={label} stackId="a" fill={key === '_other' ? OTHER_COLOR : SERIES_COLORS[i % SERIES_COLORS.length]} maxBarSize={48} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    )
  }

  if (shape === 'pie') {
    const colorOf = colorMap(result.children)
    const data = result.children.map((n) => ({ ...n, name: n.label }))
    return (
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <ResponsiveContainer width="100%" height={height} className="sm:!w-1/2">
          <PieChart>
            <Pie data={data} dataKey="amount" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={1} strokeWidth={0}>
              {data.map((n) => <Cell key={n.key} fill={colorOf(n)} />)}
            </Pie>
            <Tooltip {...tooltipStyle} formatter={(v) => money(Number(v))} />
          </PieChart>
        </ResponsiveContainer>
        <ul className="w-full space-y-1 text-xs sm:w-1/2">
          {data.map((n) => (
            <li key={n.key} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colorOf(n) }} />
              <span className="min-w-0 flex-1 truncate">{n.label}</span>
              <span className="num text-muted-foreground">{Math.round(n.share * 100)}%</span>
              <span className="num font-medium">{money(n.amount)}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (shape === 'sunburst') return <Sunburst result={result} height={height} />
  if (shape === 'treemap') return <TreemapView result={result} height={height} />
  return <Bubbles result={result} height={height} />
}

// ---------------------------------------------------------------------------- sunburst

interface RingDatum { node?: ChartNode; children?: RingDatum[] }
interface BubbleDatum { node?: ChartNode; children?: BubbleDatum[] }

function arcPath(x0: number, x1: number, r0: number, r1: number): string {
  const a0 = x0 - Math.PI / 2
  const a1 = x1 - Math.PI / 2
  const large = x1 - x0 > Math.PI ? 1 : 0
  const p = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`
  if (x1 - x0 >= Math.PI * 2 - 1e-6) {
    // a full ring: two half arcs, or the path collapses
    const mid = a0 + Math.PI
    return `M ${p(r1, a0)} A ${r1} ${r1} 0 1 1 ${p(r1, mid)} A ${r1} ${r1} 0 1 1 ${p(r1, a0)} M ${p(r0, a0)} A ${r0} ${r0} 0 1 0 ${p(r0, mid)} A ${r0} ${r0} 0 1 0 ${p(r0, a0)} Z`
  }
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`
}

/** Rings from the centre out, one per level; a slice keeps the hue of its top-level ancestor and fades with depth. */
function Sunburst({ result, height }: { result: ChartResult; height: number }) {
  const [hovered, setHovered] = useState<string | null>(null)
  const colorOf = colorMap(result.children)
  const radius = Math.max(60, height / 2 - 4)
  const depthMax = result.levels.length
  const inner = Math.max(18, radius * 0.22)
  const slices = useMemo(() => {
    const toDatum = (n: ChartNode): RingDatum => ({ node: n, children: n.children.length ? n.children.map(toDatum) : undefined })
    const root = hierarchy<RingDatum>({ children: result.children.map(toDatum) })
      .sum((d) => (d.children ? 0 : Math.abs(d.node?.amount ?? 0)))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    return partition<RingDatum>().size([Math.PI * 2, 1])(root).descendants().slice(1)
  }, [result])
  const topOf = (n: HierarchyRectangularNode<RingDatum>): ChartNode => {
    let cursor = n
    while (cursor.depth > 1 && cursor.parent) cursor = cursor.parent
    return cursor.data.node as ChartNode
  }
  const ringWidth = (radius - inner) / Math.max(1, depthMax)
  const pathId = (n: HierarchyRectangularNode<RingDatum> | HierarchyCircularNode<BubbleDatum>) => n.ancestors().map((a) => a.data.node?.key ?? '').join('/')
  const hoveredSlice = hovered ? slices.find((sl) => pathId(sl) === hovered) : undefined
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <div className="relative flex w-full items-center justify-center sm:w-1/2" style={{ height }} onMouseLeave={() => setHovered(null)}>
        <svg width={radius * 2 + 8} height={radius * 2 + 8} viewBox={`${-radius - 4} ${-radius - 4} ${radius * 2 + 8} ${radius * 2 + 8}`} className="block">
          {slices.map((sl) => {
            const node = sl.data.node as ChartNode
            const id = pathId(sl)
            const r0 = inner + (sl.depth - 1) * ringWidth
            const r1 = r0 + ringWidth - 1.5
            if (sl.x1 - sl.x0 < 0.004) return null
            const color = colorOf(topOf(sl))
            const dimmed = hovered !== null && hovered !== id
            return (
              <path
                key={id}
                d={arcPath(sl.x0, sl.x1, r0, r1)}
                fill={color}
                fillOpacity={dimmed ? 0.25 : Math.max(0.35, 1 - (sl.depth - 1) * 0.22)}
                stroke="var(--card)"
                strokeWidth={1}
                onMouseEnter={() => setHovered(id)}
              >
                <title>{`${node.label}: ${formatCurrency(node.amount, result.currency)} (${Math.round(node.share * 100)}%)`}</title>
              </path>
            )
          })}
          <text textAnchor="middle" dy="0.35em" fontSize={11} fill="var(--muted-foreground)">{formatCompact(result.total)}</text>
        </svg>
        {hoveredSlice && (
          <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-sm">
            <span className="font-medium">{(hoveredSlice.data.node as ChartNode).label}</span>
            {' · '}
            <span className="num">{formatCurrency((hoveredSlice.data.node as ChartNode).amount, result.currency)}</span>
            {' · '}
            <span className="num text-muted-foreground">{Math.round((hoveredSlice.data.node as ChartNode).share * 100)}%</span>
          </div>
        )}
      </div>
      <PathLegend result={result} colorOf={colorOf} />
    </div>
  )
}

function PathLegend({ result, colorOf }: { result: ChartResult; colorOf: (n: ChartNode) => string }) {
  return (
    <ul className="w-full space-y-1 text-xs sm:w-1/2">
      {result.children.map((n) => (
        <li key={n.key}>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colorOf(n) }} />
            <span className="min-w-0 flex-1 truncate font-medium">{n.label}</span>
            <span className="num text-muted-foreground">{Math.round(n.share * 100)}%</span>
            <span className="num font-medium">{formatCurrency(n.amount, result.currency)}</span>
          </div>
          {n.children.length > 0 && (
            <ul className="ml-4 mt-0.5 space-y-0.5 text-muted-foreground">
              {n.children.slice(0, 6).map((c) => (
                <li key={c.key} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{c.label}</span>
                  <span className="num">{formatCurrency(c.amount, result.currency)}</span>
                </li>
              ))}
              {n.children.length > 6 && <li>…</li>}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------- treemap

interface TreemapContentProps { x: number; y: number; width: number; height: number; depth: number; name?: string; value?: number; fill?: string; root?: { children?: unknown[] } }

function TreemapView({ result, height }: { result: ChartResult; height: number }) {
  const colorOf = colorMap(result.children)
  const toData = (n: ChartNode, fill: string): Record<string, unknown> =>
    n.children.length
      ? { name: n.label, fill, children: n.children.map((c) => toData(c, fill)) }
      : { name: n.label, fill, amount: n.amount }
  const data = result.children.map((n) => toData(n, colorOf(n)))
  const Content = (props: unknown) => {
    const { x, y, width, height: h, depth, name, value, fill } = props as TreemapContentProps
    const leaf = depth > 1 || result.levels.length === 1
    const showText = width > 48 && h > 24
    return (
      <g>
        <rect x={x} y={y} width={width} height={h} fill={leaf ? (fill ?? OTHER_COLOR) : 'transparent'} fillOpacity={leaf ? 0.85 : 1} stroke="var(--card)" strokeWidth={leaf ? 1 : 2} />
        {showText && depth === 1 && !leaf && (
          <text x={x + 4} y={y + 13} fontSize={11} fontWeight={600} fill="var(--foreground)">{name}</text>
        )}
        {showText && leaf && (
          <>
            <text x={x + 4} y={y + 13} fontSize={11} fill="#fff" fontWeight={500}>{String(name).slice(0, Math.max(3, Math.floor(width / 7)))}</text>
            {h > 36 && <text x={x + 4} y={y + 27} fontSize={10} fill="#fff" opacity={0.9}>{formatWholeCurrency(value ?? 0, result.currency)}</text>}
          </>
        )}
      </g>
    )
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Treemap data={data} dataKey="amount" nameKey="name" stroke="var(--card)" content={Content} animationDuration={300}>
        <Tooltip {...tooltipStyle} formatter={(v) => formatCurrency(Number(v), result.currency)} />
      </Treemap>
    </ResponsiveContainer>
  )
}

// ---------------------------------------------------------------------------- nested bubbles

function Bubbles({ result, height }: { result: ChartResult; height: number }) {
  const [width, setWidth] = useState(600)
  const [hovered, setHovered] = useState<string | null>(null)
  const colorOf = colorMap(result.children)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width || 600))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const packed = useMemo(() => {
    const toDatum = (n: ChartNode): BubbleDatum => ({ node: n, children: n.children.length ? n.children.map(toDatum) : undefined })
    const root = hierarchy<BubbleDatum>({ children: result.children.map(toDatum) }).sum((d) => (d.children ? 0 : Math.abs(d.node?.amount ?? 0)))
    return pack<BubbleDatum>().size([width, height]).padding((d) => (d.depth === 0 ? 6 : 3))(root).descendants().slice(1)
  }, [result, width, height])
  const topOf = (n: HierarchyCircularNode<BubbleDatum>): ChartNode => {
    let cursor = n
    while (cursor.depth > 1 && cursor.parent) cursor = cursor.parent
    return cursor.data.node as ChartNode
  }
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHovered(null)}>
      <svg width={width} height={height} className="block">
        {packed.map((p) => {
          const node = p.data.node as ChartNode
          const leaf = !p.children
          const color = colorOf(topOf(p))
          const r = p.r
          const id = p.ancestors().map((a) => a.data.node?.key ?? '').join('/') // the same category can sit under several parents
          const isHovered = hovered === id
          const fontSize = Math.max(8, Math.min(13, r / 3.2))
          const maxChars = Math.max(3, Math.floor((r * 2 - 6) / (fontSize * 0.58)))
          const name = node.label.length > maxChars ? node.label.slice(0, Math.max(2, maxChars - 1)) + '…' : node.label
          return (
            <g key={id} transform={`translate(${p.x},${p.y})`} onMouseEnter={() => setHovered(id)}>
              <title>{`${node.label}: ${formatCurrency(node.amount, result.currency)} (${Math.round(node.share * 100)}%)`}</title>
              <circle r={r} fill={color} fillOpacity={leaf ? (isHovered ? 1 : 0.85) : 0.12} stroke={color} strokeOpacity={leaf ? 0 : 0.5} strokeWidth={1} />
              {leaf && r > 16 && (
                <text textAnchor="middle" dy={r > 26 ? -2 : 4} fontSize={fontSize} fill="#fff" fontWeight={500} style={{ pointerEvents: 'none' }}>{name}</text>
              )}
              {leaf && r > 26 && (
                <text textAnchor="middle" dy={fontSize} fontSize={fontSize * 0.85} fill="#fff" opacity={0.9} style={{ pointerEvents: 'none' }}>{formatWholeCurrency(node.amount, result.currency)}</text>
              )}
              {!leaf && r > 40 && (
                <text textAnchor="middle" dy={-r + fontSize + 4} fontSize={Math.min(12, fontSize + 1)} fill="var(--foreground)" fontWeight={600} style={{ pointerEvents: 'none' }}>{name}</text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// ---------------------------------------------------------------------------- table

function ChartTable({ result }: { result: ChartResult }) {
  const { t } = useTranslation()
  const rows = flattenTree(result.children)
  const withBudget = rows.some((r) => r.node.budget !== undefined)
  const withPrevious = rows.some((r) => r.node.previous !== undefined)
  return (
    <div className={`${tableBleed} max-h-[28rem] overflow-auto`}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className={frozenLeft}>{result.levels.map((l) => l.label).join(' › ')}</TableHead>
            <TableHead className={`${frozenRight} text-right`}>{t('charts.total')}</TableHead>
            <TableHead className={`${phoneHidden} text-right`}>%</TableHead>
            <TableHead className={`${phoneHidden} text-right`}>{t('chartsBoard.count')}</TableHead>
            {withBudget && <TableHead className={`${phoneHidden} text-right`}>{t('chartsBoard.budget')}</TableHead>}
            {withPrevious && <TableHead className={`${phoneHidden} text-right`}>{t('chartsBoard.previous')}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ node, depth }) => (
            <TableRow key={`${depth}:${node.key}:${node.amount}`} className={depth === 0 ? 'font-medium' : 'text-muted-foreground'}>
              <TableCell className={frozenLeft} style={{ paddingLeft: `${0.75 + depth * 1.1}rem` }}>{node.label}</TableCell>
              <TableCell className={`${frozenRight} num text-right`}>{formatCurrency(node.amount, result.currency)}</TableCell>
              <TableCell className={`${phoneHidden} num text-right`}>{Math.round(node.share * 100)}%</TableCell>
              <TableCell className={`${phoneHidden} num text-right`}>{node.count}</TableCell>
              {withBudget && <TableCell className={`${phoneHidden} num text-right`}>{node.budget !== undefined ? formatCurrency(node.budget, result.currency) : ''}</TableCell>}
              {withPrevious && <TableCell className={`${phoneHidden} num text-right`}>{node.previous !== undefined ? formatCurrency(node.previous, result.currency) : ''}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
