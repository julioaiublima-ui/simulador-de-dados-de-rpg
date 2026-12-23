import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createDicePhysicsSimulation,
  PHYSICS_FIXED_STEP,
} from '../src/physics/dicePhysics.js'
import { DIE_ORDER } from '../src/diceGeometry.js'

test('all supported dice collide with the table and remain inside the simulation', () => {
  const dice = DIE_ORDER.map((key) => ({
    key,
    unit: 32,
    rotation: [0, 0, 0, 1],
    end: [0, 0, 0, 1],
  }))
  const layouts = dice.map((_, index) => ({
    x: 160 + index % 3 * 48,
    y: 150 + Math.floor(index / 3) * 38,
    unit: 32,
  }))
  const simulation = createDicePhysicsSimulation(
    dice,
    layouts,
    { width: 480, height: 360 },
    () => 0.63,
  )

  for (let frame = 0; frame < 180; frame++) simulation.step(PHYSICS_FIXED_STEP)

  assert.ok(simulation.collisionCount > 0)
  for (const { body } of simulation.states) {
    assert.ok(Number.isFinite(body.position.x))
    assert.ok(Number.isFinite(body.position.y))
    assert.ok(Number.isFinite(body.position.z))
    assert.ok(body.position.z >= -0.05)
  }
})

test('dice collide with each other and settle', () => {
  const dice = ['d20', 'd20'].map((key) => ({
    key,
    unit: 32,
    rotation: [0, 0, 0, 1],
    end: [0, 0, 0, 1],
  }))
  const simulation = createDicePhysicsSimulation(
    dice,
    [{ x: 200, y: 180 }, { x: 232, y: 180 }],
    { width: 480, height: 360 },
    () => 0.63,
  )
  const bodies = simulation.states.map(({ body }) => body)
  let diceCollisionCount = 0
  for (const body of bodies) {
    body.addEventListener('collide', (event) => {
      if (bodies.includes(event.body)) diceCollisionCount += 1
    })
  }

  let status
  for (let frame = 0; frame < 180; frame++) status = simulation.step(PHYSICS_FIXED_STEP)

  assert.ok(diceCollisionCount > 0)
  assert.equal(status.settled, true)
})

test('physics setup rejects missing die layouts', () => {
  assert.throws(
    () => createDicePhysicsSimulation([{ key: 'd20' }], [], { width: 480, height: 360 }),
    /posição para cada dado/,
  )
})
