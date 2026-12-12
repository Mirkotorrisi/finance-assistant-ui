/**
 * Pure, immutable operations on a blueprint draft, used by the editor.
 * No imports on purpose: it is unit-tested with `node --test` (see blueprint-edit.test.ts).
 */

export interface Cat {
  key: string
  label: string
  description?: string
  examples?: string[]
  aliases?: string[]
  kind?: 'expense' | 'income' | 'investment'
  attributes?: Record<string, unknown>
  dimensions?: Record<string, string>
  color?: string | null
  children?: Cat[]
}

export interface Budget {
  key: string
  label?: string
  category?: string | null
  group?: string | null
  dimension?: string | null
  value?: string | null
  amount: number
  period?: 'monthly' | 'yearly'
  flow?: 'expense' | 'income'
  note?: string
}

export interface Group {
  key: string
  label: string
  description?: string
  members: string[]
}

export interface Draft {
  name: string
  categories?: Cat[]
  groups?: Group[]
  reports?: { key: string; label: string; group?: string | null; categories?: string[] }[]
  rules?: { pattern: string; category: string }[]
  dimensions?: { key: string; label: string; values: { key: string; label: string }[] }[]
  budgets?: Budget[]
}

export const MAX_DEPTH = 4

/** Lowercase ascii key, same idea as the API's slugify: "Spese d'ufficio" -> "spese_d_ufficio". */
export function slugify(text: string): string {
  const ascii = text.normalize('NFKD').replace(/[̀-ͯ]/g, '')
  const slug = ascii.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64)
  return slug || 'x'
}

export function allKeys(nodes: Cat[] = [], into = new Set<string>()): Set<string> {
  for (const n of nodes) {
    into.add(n.key)
    allKeys(n.children, into)
  }
  return into
}

/** A key derived from ``label`` that is not in ``taken``. */
export function uniqueKey(label: string, taken: Set<string>): string {
  const base = slugify(label)
  if (!taken.has(base)) return base
  let i = 2
  while (taken.has(`${base.slice(0, 60)}_${i}`)) i++
  return `${base.slice(0, 60)}_${i}`
}

export function flatten(nodes: Cat[] = [], depth = 0, out: { node: Cat; depth: number }[] = []) {
  for (const n of nodes) {
    out.push({ node: n, depth })
    flatten(n.children, depth + 1, out)
  }
  return out
}

export function find(nodes: Cat[] = [], key: string): Cat | undefined {
  for (const n of nodes) {
    if (n.key === key) return n
    const inner = find(n.children, key)
    if (inner) return inner
  }
  return undefined
}

/** The key and every key below it. */
export function subtreeKeys(nodes: Cat[] = [], key: string): string[] {
  const node = find(nodes, key)
  return node ? [...allKeys([node])] : []
}

function height(node: Cat): number {
  return 1 + Math.max(0, ...(node.children ?? []).map(height))
}

function depthOf(nodes: Cat[], key: string, depth = 1): number {
  for (const n of nodes) {
    if (n.key === key) return depth
    const inner = depthOf(n.children ?? [], key, depth + 1)
    if (inner) return inner
  }
  return 0
}

export function updateNode(nodes: Cat[] = [], key: string, fn: (n: Cat) => Cat): Cat[] {
  return nodes.map((n) =>
    n.key === key ? fn(n) : n.children && n.children.length ? { ...n, children: updateNode(n.children, key, fn) } : n,
  )
}

/** Change a label. The old label becomes an alias, so transactions that used it keep resolving. */
export function renameLabel(nodes: Cat[] = [], key: string, label: string): Cat[] {
  return updateNode(nodes, key, (n) => {
    const trimmed = label
    if (trimmed === n.label) return n
    const aliases = new Set(n.aliases ?? [])
    if (n.label.trim() && slugify(n.label) !== slugify(trimmed)) aliases.add(n.label)
    aliases.delete(trimmed) // never an alias of itself
    return { ...n, label: trimmed, aliases: [...aliases] }
  })
}

/** Add under ``parentKey`` (null: top level). Refuses to go deeper than MAX_DEPTH. */
/** Give a category its colour in every chart, or take it away (null): children without one follow it. */
export function setCategoryColor(nodes: Cat[] = [], key: string, color: string | null): Cat[] {
  return updateNode(nodes, key, (n) => {
    const rest: Cat = { ...n }
    delete rest.color
    return color ? { ...rest, color } : rest
  })
}

export function addCategory(nodes: Cat[] = [], parentKey: string | null, node: Cat): Cat[] {
  if (parentKey === null) return [...nodes, node]
  if (depthOf(nodes, parentKey) + height(node) > MAX_DEPTH) return nodes
  return updateNode(nodes, parentKey, (p) => ({ ...p, children: [...(p.children ?? []), node] }))
}

export function removeCategory(nodes: Cat[] = [], key: string): Cat[] {
  return nodes
    .filter((n) => n.key !== key)
    .map((n) => (n.children && n.children.length ? { ...n, children: removeCategory(n.children, key) } : n))
}

/** Drop every reference to the removed categories from groups, rules and reports. */
export function dropReferences<T extends Draft>(draft: T, removed: string[]): T {
  const gone = new Set(removed)
  const groups = (draft.groups ?? []).map((g) => ({ ...g, members: g.members.filter((m) => !gone.has(m)) }))
  const groupKeys = new Set(groups.map((g) => g.key))
  return {
    ...draft,
    groups,
    rules: (draft.rules ?? []).filter((r) => !gone.has(r.category)),
    reports: (draft.reports ?? [])
      .map((r) => ({ ...r, categories: (r.categories ?? []).filter((c) => !gone.has(c)) }))
      .filter((r) => (r.group ? groupKeys.has(r.group) : (r.categories ?? []).length > 0)),
    budgets: (draft.budgets ?? []).filter((b) => !(b.category && gone.has(b.category))),
  }
}

/** Remove a group, with the reports and budgets that pointed at it. */
export function deleteGroup<T extends Draft>(draft: T, key: string): T {
  return {
    ...draft,
    groups: (draft.groups ?? []).filter((g) => g.key !== key),
    reports: (draft.reports ?? []).filter((r) => r.group !== key),
    budgets: (draft.budgets ?? []).filter((b) => b.group !== key),
  }
}

/** Remove a dimension: the categories lose their tag on it and the budgets on its values go. */
export function deleteDimension<T extends Draft>(draft: T, key: string): T {
  const untag = (nodes: Cat[] = []): Cat[] =>
    nodes.map((n) => {
      const { [key]: _dropped, ...rest } = n.dimensions ?? {}
      const next: Cat = { ...n, children: untag(n.children) }
      if (n.dimensions) next.dimensions = rest
      return next
    })
  return {
    ...draft,
    categories: untag(draft.categories),
    dimensions: (draft.dimensions ?? []).filter((d) => d.key !== key),
    budgets: (draft.budgets ?? []).filter((b) => b.dimension !== key),
  }
}

/** Remove one value of a dimension (a dimension keeps at least one): tags and budgets on it go. */
export function deleteDimensionValue<T extends Draft>(draft: T, dimensionKey: string, valueKey: string): T {
  const untag = (nodes: Cat[] = []): Cat[] =>
    nodes.map((n) => {
      const next: Cat = { ...n, children: untag(n.children) }
      if (n.dimensions?.[dimensionKey] === valueKey) {
        const { [dimensionKey]: _dropped, ...rest } = n.dimensions
        next.dimensions = rest
      }
      return next
    })
  return {
    ...draft,
    categories: untag(draft.categories),
    dimensions: (draft.dimensions ?? []).map((d) =>
      d.key === dimensionKey && d.values.length > 1 ? { ...d, values: d.values.filter((v) => v.key !== valueKey) } : d,
    ),
    budgets: (draft.budgets ?? []).filter((b) => !(b.dimension === dimensionKey && b.value === valueKey)),
  }
}

/** Set (or clear, with null) a category's value on a dimension. */
export function tagCategory(nodes: Cat[] = [], key: string, dimensionKey: string, valueKey: string | null): Cat[] {
  return updateNode(nodes, key, (n) => {
    const { [dimensionKey]: _old, ...rest } = n.dimensions ?? {}
    const dimensions = valueKey ? { ...rest, [dimensionKey]: valueKey } : rest
    return { ...n, dimensions }
  })
}

/** The value a category has on a dimension, its own or the nearest ancestor's (``inherited: true``). */
export function effectiveTag(nodes: Cat[] = [], key: string, dimensionKey: string): { value: string; inherited: boolean } | null {
  const path = (items: Cat[], trail: Cat[]): Cat[] | null => {
    for (const n of items) {
      if (n.key === key) return [...trail, n]
      const found = path(n.children ?? [], [...trail, n])
      if (found) return found
    }
    return null
  }
  const chain = path(nodes, [])
  if (!chain) return null
  for (let i = chain.length - 1; i >= 0; i--) {
    const value = chain[i].dimensions?.[dimensionKey]
    if (value) return { value, inherited: i < chain.length - 1 }
  }
  return null
}

/** A key for a new budget from what it targets, unique among the draft's budgets. */
export function budgetKey(budget: Omit<Budget, 'key'>, taken: string[]): string {
  const target = budget.category ?? budget.group ?? (budget.dimension ? `${budget.dimension}_${budget.value ?? ''}` : 'total')
  const base = slugify(`${budget.flow === 'income' ? 'income_' : ''}${target}_${budget.period ?? 'monthly'}`)
  let key = base
  for (let i = 2; taken.includes(key); i++) key = `${base}_${i}`
  return key
}

/** Remove a category and its subtree from the draft, with every reference to them. */
export function deleteCategory<T extends Draft>(draft: T, key: string): T {
  const removed = subtreeKeys(draft.categories, key)
  return dropReferences({ ...draft, categories: removeCategory(draft.categories, key) }, removed)
}

function siblingsOf(nodes: Cat[], key: string): Cat[] | null {
  if (nodes.some((n) => n.key === key)) return nodes
  for (const n of nodes) {
    const inner = siblingsOf(n.children ?? [], key)
    if (inner) return inner
  }
  return null
}

function replaceSiblings(nodes: Cat[], key: string, fn: (siblings: Cat[]) => Cat[]): Cat[] {
  if (nodes.some((n) => n.key === key)) return fn(nodes)
  return nodes.map((n) => (n.children && n.children.length ? { ...n, children: replaceSiblings(n.children, key, fn) } : n))
}

/** Move up (-1) or down (+1) among siblings. */
export function moveWithinSiblings(nodes: Cat[] = [], key: string, delta: -1 | 1): Cat[] {
  return replaceSiblings(nodes, key, (siblings) => {
    const i = siblings.findIndex((n) => n.key === key)
    const j = i + delta
    if (i < 0 || j < 0 || j >= siblings.length) return siblings
    const copy = [...siblings]
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    return copy
  })
}

/** Make the category the last child of the sibling above it. */
export function indent(nodes: Cat[] = [], key: string): Cat[] {
  const siblings = siblingsOf(nodes, key)
  if (!siblings) return nodes
  const i = siblings.findIndex((n) => n.key === key)
  if (i <= 0) return nodes
  const node = siblings[i]
  const target = siblings[i - 1]
  if (depthOf(nodes, target.key) + height(node) > MAX_DEPTH) return nodes
  const without = removeCategory(nodes, key)
  return updateNode(without, target.key, (t) => ({ ...t, children: [...(t.children ?? []), node] }))
}

/** Make the category the next sibling of its parent. */
export function outdent(nodes: Cat[] = [], key: string): Cat[] {
  const walk = (level: Cat[]): Cat[] | null => {
    for (let i = 0; i < level.length; i++) {
      const parent = level[i]
      const child = (parent.children ?? []).find((c) => c.key === key)
      if (child) {
        const updated = { ...parent, children: (parent.children ?? []).filter((c) => c.key !== key) }
        return [...level.slice(0, i), updated, child, ...level.slice(i + 1)]
      }
      const inner = walk(parent.children ?? [])
      if (inner) return [...level.slice(0, i), { ...parent, children: inner }, ...level.slice(i + 1)]
    }
    return null
  }
  return walk(nodes) ?? nodes
}

export function isDirty(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) !== JSON.stringify(b)
}

/** Change a category's key everywhere it is referenced. Only for categories that were never saved. */
export function rekey<T extends Draft>(draft: T, from: string, to: string): T {
  if (from === to) return draft
  const swap = (k: string) => (k === from ? to : k)
  return {
    ...draft,
    categories: updateNode(draft.categories, from, (n) => ({ ...n, key: to })),
    groups: (draft.groups ?? []).map((g) => ({ ...g, members: g.members.map(swap) })),
    rules: (draft.rules ?? []).map((r) => ({ ...r, category: swap(r.category) })),
    reports: (draft.reports ?? []).map((r) => ({ ...r, categories: (r.categories ?? []).map(swap) })),
    budgets: (draft.budgets ?? []).map((b) => (b.category ? { ...b, category: swap(b.category) } : b)),
  }
}

/**
 * Rename from the editor. A category already in the saved blueprint keeps its key and remembers the old label as an
 * alias; a new one (``isNew``) simply gets a key matching its new name.
 */
export function renameCategory<T extends Draft>(draft: T, key: string, label: string, isNew: boolean): T {
  if (!isNew) return { ...draft, categories: renameLabel(draft.categories, key, label) }
  const renamed = { ...draft, categories: updateNode(draft.categories, key, (n) => ({ ...n, label })) }
  const taken = allKeys(draft.categories)
  taken.delete(key)
  return rekey(renamed, key, uniqueKey(label, taken))
}

function freshKey(label: string, others: string[]): string {
  return uniqueKey(label, new Set(others))
}

/** Rename a group. A never-saved group gets a key matching its name (and the reports that use it follow). */
export function renameGroup<T extends Draft>(draft: T, key: string, label: string, isNew: boolean): T {
  const groups = draft.groups ?? []
  if (!isNew) return { ...draft, groups: groups.map((g) => (g.key === key ? { ...g, label } : g)) }
  const next = freshKey(label, groups.filter((g) => g.key !== key).map((g) => g.key))
  return {
    ...draft,
    groups: groups.map((g) => (g.key === key ? { ...g, label, key: next } : g)),
    reports: (draft.reports ?? []).map((r) => (r.group === key ? { ...r, group: next } : r)),
    budgets: (draft.budgets ?? []).map((b) => (b.group === key ? { ...b, group: next } : b)),
  }
}

/** Rename a dimension; a never-saved one gets a key matching its name. */
export function renameDimension<T extends Draft>(draft: T, key: string, label: string, isNew: boolean): T {
  const dims = draft.dimensions ?? []
  const next = isNew ? freshKey(label, dims.filter((d) => d.key !== key).map((d) => d.key)) : key
  const retag = (nodes: Cat[] = []): Cat[] =>
    nodes.map((n) => {
      const out: Cat = { ...n, children: retag(n.children) }
      if (n.dimensions && key in n.dimensions && next !== key) {
        const { [key]: value, ...rest } = n.dimensions
        out.dimensions = { ...rest, [next]: value }
      }
      return out
    })
  return {
    ...draft,
    categories: next === key ? draft.categories : retag(draft.categories),
    dimensions: dims.map((d) => (d.key === key ? { ...d, label, key: next } : d)),
    budgets: (draft.budgets ?? []).map((b) => (b.dimension === key ? { ...b, dimension: next } : b)),
  }
}

/** Rename a value of a dimension; a never-saved value gets a key matching its name. */
export function renameDimensionValue<T extends Draft>(
  draft: T, dimensionKey: string, valueKey: string, label: string, isNew: boolean,
): T {
  const dim = (draft.dimensions ?? []).find((d) => d.key === dimensionKey)
  const next = isNew && dim ? freshKey(label, dim.values.filter((v) => v.key !== valueKey).map((v) => v.key)) : valueKey
  const retag = (nodes: Cat[] = []): Cat[] =>
    nodes.map((n) => {
      const out: Cat = { ...n, children: retag(n.children) }
      if (n.dimensions?.[dimensionKey] === valueKey) out.dimensions = { ...n.dimensions, [dimensionKey]: next }
      return out
    })
  return {
    ...draft,
    categories: next === valueKey ? draft.categories : retag(draft.categories),
    dimensions: (draft.dimensions ?? []).map((d) =>
      d.key !== dimensionKey ? d : { ...d, values: d.values.map((v) => (v.key === valueKey ? { key: next, label } : v)) },
    ),
    budgets:
      next === valueKey
        ? draft.budgets
        : (draft.budgets ?? []).map((b) => (b.dimension === dimensionKey && b.value === valueKey ? { ...b, value: next } : b)),
  }
}
