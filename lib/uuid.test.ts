import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { randomUUID } from './uuid.ts'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('randomUUID', () => {
  const original = globalThis.crypto

  afterEach(() => {
    Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true })
  })

  it('uses the native randomUUID when the context is secure', () => {
    assert.match(randomUUID(), UUID_V4)
  })

  it('still produces a v4 UUID when randomUUID is missing (plain http from another device)', () => {
    const insecure = { getRandomValues: original.getRandomValues.bind(original) } as Crypto
    Object.defineProperty(globalThis, 'crypto', { value: insecure, configurable: true })
    const a = randomUUID()
    const b = randomUUID()
    assert.match(a, UUID_V4)
    assert.match(b, UUID_V4)
    assert.notEqual(a, b)
  })

  it('falls back to Math.random without any crypto object', () => {
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true })
    assert.match(randomUUID(), UUID_V4)
  })
})
