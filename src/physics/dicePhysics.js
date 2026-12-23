import {
  Body,
  Box,
  ContactMaterial,
  ConvexPolyhedron,
  Material,
  Plane,
  Quaternion,
  Vec3,
  World,
} from 'cannon-es'
import { GEOMETRIES } from '../diceGeometry.js'

export const PHYSICS_PIXELS_PER_UNIT = 50
export const PHYSICS_FIXED_STEP = 1 / 60

function randomOffset(random, range) {
  return (random() - 0.5) * range
}

function supportHeight(vertices, quaternion, scale) {
  let lowestPoint = Infinity
  for (const vertex of vertices) {
    lowestPoint = Math.min(lowestPoint, quaternion.vmult(new Vec3(...vertex)).z)
  }
  return -lowestPoint * scale
}

function addStaticBox(world, halfExtents, position, material) {
  const body = new Body({ mass: 0, material })
  body.addShape(new Box(halfExtents))
  body.position.copy(position)
  world.addBody(body)
}

export function createDicePhysicsSimulation(dice, layouts, viewport, random = Math.random) {
  if (!dice.length || dice.length !== layouts.length) {
    throw new Error('A simulação física precisa de uma posição para cada dado.')
  }

  const world = new World({ gravity: new Vec3(0, 0, -9.82), allowSleep: true })
  world.solver.iterations = 12
  world.solver.tolerance = 0.001

  const tableMaterial = new Material('dice-table')
  const dieMaterial = new Material('rpg-die')
  world.addContactMaterial(new ContactMaterial(tableMaterial, dieMaterial, {
    friction: 0.42,
    restitution: 0.28,
    contactEquationStiffness: 1e7,
    contactEquationRelaxation: 3,
  }))

  const table = new Body({ mass: 0, material: tableMaterial })
  table.addShape(new Plane())
  world.addBody(table)

  const halfWidth = viewport.width / PHYSICS_PIXELS_PER_UNIT / 2
  const halfHeight = viewport.height / PHYSICS_PIXELS_PER_UNIT / 2
  const wallThickness = 0.18
  const wallDepth = Math.max(4, ...dice.map((die) => die.unit / PHYSICS_PIXELS_PER_UNIT * 3))
  addStaticBox(world, new Vec3(wallThickness, halfHeight, wallDepth), new Vec3(-halfWidth, 0, wallDepth - 1), tableMaterial)
  addStaticBox(world, new Vec3(wallThickness, halfHeight, wallDepth), new Vec3(halfWidth, 0, wallDepth - 1), tableMaterial)
  addStaticBox(world, new Vec3(halfWidth, wallThickness, wallDepth), new Vec3(0, -halfHeight, wallDepth - 1), tableMaterial)
  addStaticBox(world, new Vec3(halfWidth, wallThickness, wallDepth), new Vec3(0, halfHeight, wallDepth - 1), tableMaterial)

  let collisionCount = 0
  const states = dice.map((die, index) => {
    const geometry = GEOMETRIES[die.key]
    if (!geometry || !Number.isFinite(die.unit) || die.unit <= 0) {
      throw new Error(`Não foi possível criar o modelo físico para ${die.key}.`)
    }

    const scale = die.unit / PHYSICS_PIXELS_PER_UNIT
    const vertices = geometry.vertices.map((vertex) => new Vec3(...vertex.map((value) => value * scale)))
    const faces = geometry.faces.map((face) => face.ids)
    const shape = new ConvexPolyhedron({ vertices, faces })
    const body = new Body({
      mass: 1,
      material: dieMaterial,
      allowSleep: true,
      sleepSpeedLimit: 0.18,
      sleepTimeLimit: 0.42,
      linearDamping: 0.16,
      angularDamping: 0.22,
    })
    body.addShape(shape)

    const orientation = new Quaternion(...die.rotation)
    const target = new Quaternion(...die.end)
    const restHeight = supportHeight(geometry.vertices, target, scale)
    const layout = layouts[index]
    body.position.set(
      (layout.x - viewport.width / 2) / PHYSICS_PIXELS_PER_UNIT,
      (viewport.height / 2 - layout.y) / PHYSICS_PIXELS_PER_UNIT,
      restHeight + scale * 1.7,
    )
    body.quaternion.copy(orientation)
    body.velocity.set(
      randomOffset(random, scale * 5),
      randomOffset(random, scale * 5),
      scale * (0.8 + random() * 1.4),
    )
    body.angularVelocity.set(
      randomOffset(random, 13),
      randomOffset(random, 13),
      randomOffset(random, 9),
    )
    body.applyImpulse(
      new Vec3(randomOffset(random, scale * 2), randomOffset(random, scale * 2), scale * 0.3),
      new Vec3(randomOffset(random, scale), randomOffset(random, scale), randomOffset(random, scale)),
    )
    body.addEventListener('collide', () => { collisionCount += 1 })
    world.addBody(body)

    return { body, die, scale, restHeight, renderUnit: die.unit }
  })

  return {
    states,
    step(deltaSeconds) {
      const elapsed = Math.min(Math.max(deltaSeconds, 0), 1 / 15)
      if (elapsed > 0) world.step(PHYSICS_FIXED_STEP, elapsed, 6)
      return {
        settled: states.every(({ body }) => body.sleepState === Body.SLEEPING),
        collisionCount,
      }
    },
    freeze() {
      for (const { body } of states) {
        body.velocity.setZero()
        body.angularVelocity.setZero()
        body.force.setZero()
        body.torque.setZero()
        body.sleep()
      }
    },
    get collisionCount() {
      return collisionCount
    },
  }
}
