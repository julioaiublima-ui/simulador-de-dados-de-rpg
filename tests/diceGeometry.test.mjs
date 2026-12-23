import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dieLabel, geometryFor, GEOMETRIES, SHAPES } from '../src/diceGeometry.js'

test('each supported model exposes one labeled face per valid result', () => {
  for (const [key, shape] of Object.entries(SHAPES)) {
    const geometry = GEOMETRIES[key]
    const labeledValues = geometry.faces.map((face) => face.value).filter((value) => value != null)

    assert.equal(labeledValues.length, shape.sides, `${key} face count`)
    assert.deepEqual([...labeledValues].sort((a, b) => a - b), [...shape.values].sort((a, b) => a - b))
    assert.ok(geometry.vertices.every((vertex) => vertex.length === 3 && vertex.every(Number.isFinite)))
  }
})

test('percentile faces use 10–100 values and render 100 as 00', () => {
  const percentile = GEOMETRIES.d100.faces.map((face) => face.value).filter((value) => value != null)

  assert.deepEqual([...percentile].sort((a, b) => a - b), [10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
  assert.equal(dieLabel(100, 100), '00')
  assert.equal(dieLabel(100, 10), '10')
})

test('unknown geometry names fail explicitly', () => {
  assert.throws(() => geometryFor('d5'), /Modelo de dado desconhecido/)
})
