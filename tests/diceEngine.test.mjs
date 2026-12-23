import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const enginePath = fileURLToPath(new URL('../src/core/diceEngine.ts', import.meta.url))
const engineSource = await readFile(enginePath, 'utf8')
const { outputText } = ts.transpileModule(engineSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const engineUrl = `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
const { DiceFormulaError, formatDiceFormula, rollDiceFormula } = await import(engineUrl)

function sequence(...values) {
  let index = 0
  return (maxExclusive) => {
    assert.ok(index < values.length, 'unexpected extra die roll')
    const value = values[index++]
    assert.ok(value >= 0 && value < maxExclusive, 'test roll is outside die bounds')
    return value
  }
}

test('1d20 returns a result from 1 to 20', () => {
  const lowest = rollDiceFormula('1d20', { randomInt: () => 0 })
  const highest = rollDiceFormula('1d20', { randomInt: (max) => max - 1 })

  assert.equal(lowest.values[0], 1)
  assert.equal(highest.values[0], 20)
})

test('all supported models return only their legal face values', () => {
  const models = new Map([
    [4, [1, 2, 3, 4]],
    [6, [1, 2, 3, 4, 5, 6]],
    [8, [1, 2, 3, 4, 5, 6, 7, 8]],
    [10, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    [12, Array.from({ length: 12 }, (_, index) => index + 1)],
    [20, Array.from({ length: 20 }, (_, index) => index + 1)],
    [100, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]],
  ])

  for (const [sides, expected] of models) {
    const options = { d100Mode: 'percentile' }
    const min = rollDiceFormula(`1d${sides}`, { ...options, randomInt: () => 0 })
    const max = rollDiceFormula(`1d${sides}`, { ...options, randomInt: (range) => range - 1 })
    assert.equal(min.values[0], expected[0])
    assert.equal(max.values[0], expected.at(-1))
  }
})

test('2d6 sums both dice', () => {
  const result = rollDiceFormula('2d6', { randomInt: sequence(1, 4) })

  assert.deepEqual(result.values, [2, 5])
  assert.equal(result.naturalTotal, 7)
  assert.equal(result.total, 7)
})

test('1d20 + 5 keeps the natural value separate from the bonus', () => {
  const result = rollDiceFormula('1d20+5', { randomInt: () => 13 })

  assert.equal(result.naturalTotal, 14)
  assert.equal(result.modifier, 5)
  assert.equal(result.total, 19)
  assert.equal(result.detail, '14 + 5 = 19')
})

test('1d20 - 3 applies a negative modifier', () => {
  const result = rollDiceFormula('1d20-3', { randomInt: () => 6 })

  assert.equal(result.naturalTotal, 7)
  assert.equal(result.modifier, -3)
  assert.equal(result.total, 4)
})

test('advantage rolls at least two dice and keeps the highest', () => {
  const result = rollDiceFormula('d20', { randomInt: sequence(2, 17), rule: 'advantage' })

  assert.equal(result.values.length, 2)
  assert.deepEqual(result.keptValues, [18])
  assert.equal(result.total, 18)
})

test('disadvantage rolls at least two dice and keeps the lowest', () => {
  const result = rollDiceFormula('d20', { randomInt: sequence(17, 2), rule: 'disadvantage' })

  assert.equal(result.values.length, 2)
  assert.deepEqual(result.keptValues, [3])
  assert.equal(result.total, 3)
})

test('highest rule keeps one maximum across mixed dice and applies modifiers after it', () => {
  const result = rollDiceFormula('4d12 + 1d20 + 5', {
    randomInt: sequence(6, 9, 1, 4, 13),
    rule: 'highest',
  })

  assert.equal(result.formula, '4d12+1d20+5')
  assert.deepEqual(result.values, [7, 10, 2, 5, 14])
  assert.deepEqual(result.keptValues, [14])
  assert.equal(result.naturalTotal, 14)
  assert.equal(result.modifier, 5)
  assert.equal(result.total, 19)
  assert.deepEqual(result.groups.map((group) => group.kind === 'dice' ? group.keptValues : group.signedValue), [[], [14], 5])
  assert.deepEqual(result.visual.map((die) => die.kept), [false, false, false, false, true])
  assert.equal(result.detail, 'Maior entre [7, 10, 2, 5, 14] → 14 + 5 = 19')
})

test('highest rule rejects a formula without dice', () => {
  assert.throws(() => rollDiceFormula('5', { rule: 'highest' }), /pelo menos um dado/)
})

test('10d6 + 5 sums all ten dice and the modifier', () => {
  const result = rollDiceFormula('10d6+5', { randomInt: sequence(0, 1, 2, 3, 4, 5, 0, 1, 2, 3) })

  assert.equal(result.values.length, 10)
  assert.equal(result.naturalTotal, 31)
  assert.equal(result.total, 36)
})

test('mixed dice groups and signed modifiers share one roll result', () => {
  const result = rollDiceFormula('2d6 + 1d4 - 3', { randomInt: sequence(1, 4, 0) })

  assert.equal(result.formula, '2d6+1d4-3')
  assert.deepEqual(result.values, [2, 5, 1])
  assert.equal(result.naturalTotal, 8)
  assert.equal(result.modifier, -3)
  assert.equal(result.total, 5)
  assert.equal(result.detail, '2 + 5 + 1 − 3 = 5')
  assert.equal(result.groups.length, 3)
})

test('mixed-dice calculation detail shows every rolled value and the verified total', () => {
  const result = rollDiceFormula('4d12 + 1d20', { randomInt: sequence(6, 9, 1, 4, 13) })

  assert.deepEqual(result.groups.map((group) => group.kind === 'dice' ? group.subtotal : group.signedValue), [24, 14])
  assert.equal(result.total, 38)
  assert.equal(result.detail, '7 + 10 + 2 + 5 + 14 = 38')
})

test('keep and discard modifiers preserve kept dice indexes', () => {
  const kept = rollDiceFormula('4d6kh3', { randomInt: sequence(0, 1, 2, 3) })
  const dropped = rollDiceFormula('4d6dh1', { randomInt: sequence(0, 1, 2, 3) })

  assert.deepEqual(kept.keptValues, [4, 3, 2])
  assert.deepEqual(kept.groups[0].keptIndices, [3, 2, 1])
  assert.deepEqual(dropped.keptValues, [1, 2, 3])
  assert.deepEqual(dropped.groups[0].keptIndices, [0, 1, 2])
})

test('formatting applies additional modifiers and advantage to the executed plan', () => {
  assert.equal(formatDiceFormula('d20 + 5', { additionalModifier: 2, rule: 'advantage' }), '2d20kh1+7')
  assert.equal(
    rollDiceFormula('d20 + 5', { additionalModifier: 2, rule: 'advantage', randomInt: sequence(0, 19) }).total,
    27,
  )
})

test('percentile dice mode uses the ten labeled d100 faces', () => {
  const result = rollDiceFormula('2d100', { d100Mode: 'percentile', randomInt: sequence(0, 9) })

  assert.deepEqual(result.values, [10, 100])
  assert.equal(result.total, 110)
})

test('invalid formulas report a formula error without rolling', () => {
  let rollCount = 0

  assert.throws(
    () => rollDiceFormula('not-a-dice-formula', { randomInt: () => { rollCount += 1; return 0 } }),
    DiceFormulaError,
  )
  assert.equal(rollCount, 0)
})

test('out-of-range quantities and keep counts are rejected before rolling', () => {
  let rollCount = 0
  const randomInt = () => { rollCount += 1; return 0 }

  assert.throws(() => rollDiceFormula('101d6', { randomInt }), DiceFormulaError)
  assert.throws(() => rollDiceFormula('2d6kh3', { randomInt }), DiceFormulaError)
  assert.equal(rollCount, 0)
})

test('unsupported dice models fail before a visual roll can start', () => {
  let rollCount = 0
  const randomInt = () => { rollCount += 1; return 0 }

  for (const formula of ['1d3', '1d5', '1d1000']) {
    assert.throws(() => rollDiceFormula(formula, { randomInt }), /modelo d.*não está disponível/)
  }
  assert.equal(rollCount, 0)
})
