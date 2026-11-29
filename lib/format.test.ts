import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatDateShort, setFormatLocale } from './format.ts'

test('formatDateShort drops the year inside the current year and keeps it otherwise', () => {
  setFormatLocale('it-IT')
  const today = new Date(2026, 10, 28)
  assert.equal(formatDateShort('2026-11-23', today), '23 nov')
  assert.equal(formatDateShort('2025-12-31', today), '31 dic 2025')
  assert.equal(formatDateShort(undefined, today), '')
  assert.equal(formatDateShort('not a date', today), 'not a date')
  setFormatLocale('en-US')
  assert.equal(formatDateShort('2026-11-23', today), 'Nov 23')
})
