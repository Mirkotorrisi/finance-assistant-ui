import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { categoryShares, itemWeight, orderDate, orderStatusTone, orderYears, productsLabel, sortCandidates } from './amazon-orders.ts'
import type { AmazonOrderItem } from './types/amazon-orders.ts'
import type { Transaction } from './types/transaction.ts'

function item(over: Partial<AmazonOrderItem>): AmazonOrderItem {
  return { id: 1, position: 0, name: 'x', quantity: 1, unit_price: null, line_total: null, category: null, confidence: null, category_source: 'ai', ...over }
}

function tx(id: number, date: string): Transaction {
  return { id, date, amount: -20, category: 'shopping', description: 'AMAZON', currency: 'EUR', account_id: 1 }
}

describe('orderStatusTone', () => {
  it('maps statuses to tones', () => {
    assert.equal(orderStatusTone('matched'), 'positive')
    assert.equal(orderStatusTone('unmatched'), 'warning')
    assert.equal(orderStatusTone('ambiguous'), 'warning')
    assert.equal(orderStatusTone('ignored'), 'muted')
  })
})

describe('productsLabel', () => {
  it('joins the names, marks quantities and falls back to the subject', () => {
    const items = [item({ name: 'Pannolini', quantity: 2 }), item({ id: 2, name: 'Lampadina' })]
    assert.equal(productsLabel({ items, subject: 's' }), 'Pannolini ×2, Lampadina')
    assert.equal(productsLabel({ items, subject: 's' }, 1), 'Pannolini ×2 +1')
    assert.equal(productsLabel({ items: [], subject: 'Il tuo ordine' }), 'Il tuo ordine')
    assert.equal(productsLabel({ items: [], subject: null }), '')
  })
})

describe('dates', () => {
  it('files an order under its date, else the receipt, else the creation, and lists the years newest first', () => {
    assert.equal(orderDate({ order_date: '2026-11-20', received_at: '2026-11-21T10:00:00', created_at: null }), '2026-11-20')
    assert.equal(orderDate({ order_date: null, received_at: '2026-11-21T10:00:00', created_at: null }), '2026-11-21')
    assert.equal(orderDate({ order_date: null, received_at: null, created_at: '2026-12-01T10:00:00' }), '2026-12-01')
    assert.equal(orderDate({ order_date: null, received_at: null, created_at: null }), undefined)
    assert.deepEqual(
      orderYears([
        { order_date: '2025-03-01', received_at: null, created_at: null },
        { order_date: '2026-11-20', received_at: null, created_at: null },
        { order_date: null, received_at: '2026-01-02T00:00:00', created_at: null },
      ]),
      [2026, 2025],
    )
  })
})

describe('sortCandidates', () => {
  it('puts the movement closest to the order date first, ties by id', () => {
    const sorted = sortCandidates([tx(3, '2026-11-30'), tx(2, '2026-11-22'), tx(1, '2026-11-22')], '2026-11-20')
    assert.deepEqual(sorted.map((t) => t.id), [1, 2, 3])
    assert.deepEqual(sortCandidates([tx(3, '2026-11-30'), tx(1, '2026-11-22')], null).map((t) => t.id), [1, 3])
  })
})

describe('weights and shares', () => {
  it('weighs a line by its total, else unit price × quantity, and sums per category', () => {
    assert.equal(itemWeight(item({ line_total: 39.9, unit_price: 1, quantity: 5 })), 39.9)
    assert.equal(itemWeight(item({ unit_price: 2, quantity: 3 })), 6)
    assert.equal(itemWeight(item({})), 0)
    const shares = categoryShares([
      item({ category: 'casa', line_total: 15 }),
      item({ id: 2, category: 'bambini', line_total: 39.9 }),
      item({ id: 3, category: 'casa', unit_price: 10, quantity: 2 }),
      item({ id: 4, category: null, line_total: 100 }),
    ])
    assert.deepEqual(shares, [
      { category: 'bambini', amount: 39.9 },
      { category: 'casa', amount: 35 },
    ])
  })
})
