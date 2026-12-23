import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectDieType } from '../src/core/diceSelection.js'

test('switching to an unused die type transfers one die and changes the active formula pool', () => {
  const counts = { d4: 0, d6: 0, d8: 0, d10: 0, d12: 0, d20: 1, d100: 0 }

  assert.deepEqual(selectDieType(counts, 'd20', 'd8'), {
    d4: 0, d6: 0, d8: 1, d10: 0, d12: 0, d20: 0, d100: 0,
  })
  assert.equal(counts.d20, 1)
  assert.equal(counts.d8, 0)
})

test('switching from a die type with multiple dice preserves the remaining mixed pool', () => {
  const counts = { d4: 0, d6: 0, d8: 0, d10: 0, d12: 0, d20: 2, d100: 0 }

  assert.deepEqual(selectDieType(counts, 'd20', 'd8'), {
    d4: 0, d6: 0, d8: 1, d10: 0, d12: 0, d20: 1, d100: 0,
  })
})

test('selecting an already active type keeps its count and starts with one die when the pool is empty', () => {
  const counts = { d4: 0, d6: 2, d8: 0, d10: 0, d12: 0, d20: 0, d100: 0 }

  assert.deepEqual(selectDieType(counts, 'd20', 'd6'), counts)
  assert.equal(selectDieType({ ...counts, d6: 0 }, 'd20', 'd8').d8, 1)
})
