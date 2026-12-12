import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chartColors, oklchToHex, OTHER_COLOR, toHex } from './chart-colors.ts'

test('oklch palette colours convert to hex for the colour input; hex passes through lowercased', () => {
  assert.equal(oklchToHex('oklch(1 0 0)'), '#ffffff')
  assert.equal(oklchToHex('oklch(0 0 0)'), '#000000')
  assert.match(oklchToHex('oklch(0.546 0.241 264)')!, /^#[0-9a-f]{6}$/)
  assert.equal(toHex('#ABCDEF'), '#abcdef')
  assert.equal(toHex('rgb(1, 2, 3)'), undefined)
})

test('a part keeps its own colour, then its ancestor\'s, then the palette; "other" stays neutral', () => {
  const top = [
    { key: 'transport', label: 'Trasporti', color: '#112233' },
    { key: 'food', label: 'Cibo', color: null },
    { key: '_other', label: 'Altro' },
  ]
  const colorOf = chartColors(top)
  assert.equal(colorOf([top[0]]), '#112233')
  assert.equal(colorOf([top[0], { key: 'fuel', label: 'Carburante' }]), '#112233') // inherited
  assert.equal(colorOf([top[0], { key: 'tolls', label: 'Pedaggi', color: '#ff0000' }]), '#ff0000') // its own
  assert.match(colorOf([top[1]]), /^oklch|^#/) // the palette
  assert.equal(colorOf([top[2]]), OTHER_COLOR)
  const draft = chartColors(top, { food: '#00ff00', fuel: '#0000ff' })
  assert.equal(draft([top[1]]), '#00ff00') // the builder's draft wins before the API echoes it
  assert.equal(draft([top[0], { key: 'fuel', label: 'Carburante' }]), '#0000ff')
})
