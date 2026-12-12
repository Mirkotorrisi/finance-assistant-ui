'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, IndentDecrease, IndentIncrease, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { useTranslation } from '@/lib/i18n'
import { addCategory, allKeys, deleteCategory, effectiveTag, flatten, indent, MAX_DEPTH, moveWithinSiblings, outdent, renameCategory, setCategoryColor, tagCategory, uniqueKey } from '@/lib/blueprint-edit'
import { categoryColor, toHex } from '@/lib/chart-colors'
import type { Blueprint } from '@/lib/types/blueprint'

interface Props {
  draft: Blueprint
  /** Keys that exist in the saved blueprint: their key is stable, a rename leaves an alias. */
  savedKeys: Set<string>
  onChange: (next: Blueprint) => void
}

function Row({
  node, depth, isNew, draft, onChange,
}: {
  node: ReturnType<typeof flatten>[number]['node']
  depth: number
  isNew: boolean
  draft: Blueprint
  onChange: (next: Blueprint) => void
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState(node.label)
  const [lastSeen, setLastSeen] = useState(node.label)
  // follow external changes (undo, import) without clobbering what is being typed
  if (node.label !== lastSeen) {
    setLastSeen(node.label)
    setValue(node.label)
  }

  // a rename is committed once, when editing ends: committing per keystroke would leave an alias for every prefix
  const commit = () => {
    const label = value.trim()
    if (!label) return setValue(node.label)
    if (label !== node.label) onChange(renameCategory(draft, node.key, label, isNew))
  }
  const sub = () => {
    const label = t('blueprintEditor.newCategory')
    const key = uniqueKey(label, allKeys(draft.categories))
    onChange({ ...draft, categories: addCategory(draft.categories, node.key, { key, label }) })
  }
  const icon = 'h-3.5 w-3.5'
  const btn = 'h-7 w-7'

  return (
    <div className="flex flex-wrap items-center gap-1.5 py-0.5" style={{ paddingLeft: `${depth * 1.25}rem` }}>
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        placeholder={t('blueprintEditor.labelPlaceholder')}
        aria-label={t('blueprintEditor.labelPlaceholder')}
        className="h-8 w-56 min-w-0"
      />
      <span className="hidden w-28 truncate text-xs text-muted-foreground sm:inline" title={node.key}>{node.key}</span>
      <input
        type="color"
        value={node.color ?? toHex(categoryColor(node.label)) ?? '#9aa0ad'}
        onChange={(e) => onChange({ ...draft, categories: setCategoryColor(draft.categories, node.key, e.target.value) })}
        aria-label={t('blueprintEditor.color')}
        title={node.color ? t('blueprintEditor.color') : t('blueprintEditor.colorAuto')}
        className={`h-7 w-7 shrink-0 cursor-pointer rounded-full border bg-transparent p-0.5 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0 ${node.color ? 'border-foreground/40' : 'border-dashed border-border opacity-50'}`}
      />
      {node.color && (
        <Button type="button" variant="ghost" size="icon" className={btn} title={t('blueprintEditor.colorReset')} onClick={() => onChange({ ...draft, categories: setCategoryColor(draft.categories, node.key, null) })}>
          <X className={icon} />
        </Button>
      )}
      <Select
        value={node.kind ?? 'expense'}
        onChange={(e) =>
          onChange({ ...draft, categories: updateKind(draft.categories ?? [], node.key, e.target.value as CategoryKind) })
        }
        aria-label={t('blueprintEditor.kind')}
        title={t('blueprintEditor.kindHelp')}
        className="h-8 w-32 text-xs"
      >
        <option value="expense">{t('blueprintEditor.kindExpense')}</option>
        <option value="income">{t('blueprintEditor.kindIncome')}</option>
        <option value="investment">{t('blueprintEditor.kindInvestment')}</option>
      </Select>
      {(draft.dimensions ?? []).map((d) => {
        const tag = effectiveTag(draft.categories, node.key, d.key)
        const own = tag && !tag.inherited ? tag.value : ''
        return (
          <Select
            key={d.key}
            value={own}
            onChange={(e) => onChange({ ...draft, categories: tagCategory(draft.categories, node.key, d.key, e.target.value || null) })}
            aria-label={d.label}
            title={tag?.inherited ? t('blueprintEditor.tagInherited', { dimension: d.label, value: d.values.find((v) => v.key === tag.value)?.label ?? tag.value }) : d.label}
            className={`h-8 w-28 text-xs ${tag?.inherited ? 'text-muted-foreground' : ''}`}
          >
            <option value="">
              {tag?.inherited ? `↳ ${d.values.find((v) => v.key === tag.value)?.label ?? tag.value}` : `${d.label} —`}
            </option>
            {d.values.map((v) => (
              <option key={v.key} value={v.key}>{v.label}</option>
            ))}
          </Select>
        )
      })}
      <Button type="button" variant="ghost" size="icon" className={btn} title={t('blueprintEditor.moveUp')} onClick={() => onChange({ ...draft, categories: moveWithinSiblings(draft.categories, node.key, -1) })}>
        <ArrowUp className={icon} />
      </Button>
      <Button type="button" variant="ghost" size="icon" className={btn} title={t('blueprintEditor.moveDown')} onClick={() => onChange({ ...draft, categories: moveWithinSiblings(draft.categories, node.key, 1) })}>
        <ArrowDown className={icon} />
      </Button>
      <Button type="button" variant="ghost" size="icon" className={btn} title={t('blueprintEditor.indent')} onClick={() => onChange({ ...draft, categories: indent(draft.categories, node.key) })}>
        <IndentIncrease className={icon} />
      </Button>
      <Button type="button" variant="ghost" size="icon" className={btn} title={t('blueprintEditor.outdent')} onClick={() => onChange({ ...draft, categories: outdent(draft.categories, node.key) })}>
        <IndentDecrease className={icon} />
      </Button>
      {depth + 1 < MAX_DEPTH && (
        <Button type="button" variant="ghost" size="icon" className={btn} title={t('blueprintEditor.addSub')} onClick={sub}>
          <Plus className={icon} />
        </Button>
      )}
      <Button type="button" variant="ghost" size="icon" className={`${btn} text-destructive`} title={t('blueprintEditor.remove')} onClick={() => onChange(deleteCategory(draft, node.key))}>
        <Trash2 className={icon} />
      </Button>
      {(node.aliases?.length ?? 0) > 0 && (
        <span className="basis-full text-xs text-muted-foreground" style={{ paddingLeft: '0.25rem' }}>
          {t('blueprintEditor.aliasesHint', { aliases: node.aliases!.join(', ') })}
        </span>
      )}
    </div>
  )
}

type CategoryKind = 'expense' | 'income' | 'investment'

function updateKind(nodes: NonNullable<Blueprint['categories']>, key: string, kind: CategoryKind): NonNullable<Blueprint['categories']> {
  return nodes.map((n) =>
    n.key === key ? { ...n, kind } : n.children?.length ? { ...n, children: updateKind(n.children, key, kind) } : n,
  )
}

export function CategoriesEditor({ draft, savedKeys, onChange }: Props) {
  const { t } = useTranslation()
  const rows = flatten(draft.categories)

  const addRoot = () => {
    const label = t('blueprintEditor.newCategory')
    const key = uniqueKey(label, allKeys(draft.categories))
    onChange({ ...draft, categories: addCategory(draft.categories, null, { key, label }) })
  }

  return (
    <div className="space-y-2">
      {rows.map(({ node, depth }) => (
        <Row key={node.key} node={node} depth={depth} isNew={!savedKeys.has(node.key)} draft={draft} onChange={onChange} />
      ))}
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addRoot}>
        <Plus className="h-3.5 w-3.5" />
        {t('blueprintEditor.addCategory')}
      </Button>
    </div>
  )
}
