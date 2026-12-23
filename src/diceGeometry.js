export const TAU = Math.PI * 2
const PHI = (1 + Math.sqrt(5)) / 2
const EPS = 1e-5

export const add = (a, b) => a.map((value, index) => value + b[index])
export const sub = (a, b) => a.map((value, index) => value - b[index])
export const mul = (a, scale) => a.map((value) => value * scale)
export const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0)
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const mag = (value) => Math.hypot(...value)
export const norm = (value) => mul(value, 1 / (mag(value) || 1))

function icosahedron() {
  const vertices = []
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) vertices.push([0, a, b * PHI], [a, b * PHI, 0], [a * PHI, 0, b])
  }
  return vertices
}

function trapezohedron() {
  const height = 0.11
  const cosine = Math.cos(Math.PI / 5)
  const tip = height * (1 + cosine) / (1 - cosine)
  const vertices = [[0, 0, tip], [0, 0, -tip]]
  for (let index = 0; index < 5; index++) {
    const angle = TAU * index / 5
    const nextAngle = angle + Math.PI / 5
    vertices.push([Math.cos(angle), Math.sin(angle), height], [Math.cos(nextAngle), Math.sin(nextAngle), -height])
  }
  return vertices
}

function chamferedCube() {
  const vertices = []
  for (const point of [[1, 1, 0.58], [1, 0.58, 1], [0.58, 1, 1]]) {
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        for (const z of [-1, 1]) vertices.push([x * point[0], y * point[1], z * point[2]])
      }
    }
  }
  return vertices
}

function supportPlanes(vertices) {
  const center = vertices.reduce((sum, vertex) => add(sum, vertex), [0, 0, 0]).map((value) => value / vertices.length)
  const planes = []
  const seen = new Set()
  for (let first = 0; first < vertices.length; first++) {
    for (let second = first + 1; second < vertices.length; second++) {
      for (let third = second + 1; third < vertices.length; third++) {
        let normal = norm(cross(sub(vertices[second], vertices[first]), sub(vertices[third], vertices[first])))
        if (mag(normal) < EPS) continue
        let distance = -dot(normal, vertices[first])
        const distances = vertices.map((vertex) => dot(normal, vertex) + distance)
        if (distances.some((value) => value > EPS) && distances.some((value) => value < -EPS)) continue
        if (dot(normal, center) + distance > 0) {
          normal = mul(normal, -1)
          distance = -distance
        }
        const key = [...normal, distance].map((value) => Math.round(value * 1e4)).join(',')
        if (!seen.has(key)) {
          seen.add(key)
          planes.push({ normal, distance })
        }
      }
    }
  }
  return planes
}

function hullFaces(vertices) {
  const center = vertices.reduce((sum, vertex) => add(sum, vertex), [0, 0, 0]).map((value) => value / vertices.length)
  const faces = []
  const seen = new Set()
  for (let first = 0; first < vertices.length; first++) {
    for (let second = first + 1; second < vertices.length; second++) {
      for (let third = second + 1; third < vertices.length; third++) {
        let normal = norm(cross(sub(vertices[second], vertices[first]), sub(vertices[third], vertices[first])))
        if (mag(normal) < EPS) continue
        const distances = vertices.map((vertex) => dot(normal, sub(vertex, vertices[first])))
        if (distances.some((value) => value > EPS) && distances.some((value) => value < -EPS)) continue
        const indices = distances.map((value, index) => Math.abs(value) < EPS ? index : -1).filter((index) => index >= 0)
        if (indices.length < 3) continue
        const key = indices.slice().sort((a, b) => a - b).join(',')
        if (seen.has(key)) continue
        seen.add(key)
        const faceCenter = indices.reduce((sum, index) => add(sum, vertices[index]), [0, 0, 0]).map((value) => value / indices.length)
        if (dot(normal, sub(faceCenter, center)) < 0) normal = mul(normal, -1)
        const u = norm(sub(vertices[indices[0]], faceCenter))
        const v = cross(normal, u)
        indices.sort((a, b) => {
          const firstPoint = sub(vertices[a], faceCenter)
          const secondPoint = sub(vertices[b], faceCenter)
          return Math.atan2(dot(firstPoint, v), dot(firstPoint, u)) - Math.atan2(dot(secondPoint, v), dot(secondPoint, u))
        })
        faces.push({ ids: indices, normal, center: faceCenter })
      }
    }
  }
  return faces
}

const icosahedronVertices = icosahedron()
export const SHAPES = {
  d4: { name: 'D4 · Tetraedro', sides: 4, values: [1, 2, 3, 4], vertices: [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]] },
  d6: { name: 'D6 · Cubo chanfrado', sides: 6, values: [1, 2, 3, 4, 5, 6], vertices: chamferedCube() },
  d8: { name: 'D8 · Octaedro', sides: 8, values: [1, 2, 3, 4, 5, 6, 7, 8], vertices: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] },
  d10: { name: 'D10 · Trapezoedro', sides: 10, values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], vertices: trapezohedron() },
  d100: { name: 'D% · Percentual', sides: 10, values: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], vertices: trapezohedron() },
  d12: { name: 'D12 · Dodecaedro', sides: 12, values: Array.from({ length: 12 }, (_, index) => index + 1), vertices: supportPlanes(icosahedronVertices).map((plane) => mul(plane.normal, 1 / -plane.distance)) },
  d20: { name: 'D20 · Icosaedro', sides: 20, values: Array.from({ length: 20 }, (_, index) => index + 1), vertices: icosahedronVertices },
}

const FACE_ORDER = {
  d4: [1, 2, 3, 4],
  d6: [1, 2, 3, 4, 5, 6],
  d8: [1, 2, 3, 4, 5, 6, 7, 8],
  d10: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  d100: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
  d12: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  d20: Array.from({ length: 20 }, (_, index) => index + 1),
}

export function geometryFor(key) {
  const shape = SHAPES[key]
  if (!shape) throw new Error(`Modelo de dado desconhecido: ${key}.`)
  const scale = 1.35 / Math.max(...shape.vertices.map(mag))
  const vertices = shape.vertices.map((vertex) => mul(vertex, scale))
  const faces = hullFaces(vertices)

  if (key === 'd6') {
    const directions = [
      { vector: [0, 0, 1], value: 1 }, { vector: [0, 0, -1], value: 6 },
      { vector: [1, 0, 0], value: 2 }, { vector: [-1, 0, 0], value: 5 },
      { vector: [0, 1, 0], value: 3 }, { vector: [0, -1, 0], value: 4 },
    ]
    faces.filter((face) => face.ids.length === 8).forEach((face) => {
      face.value = directions.slice().sort((a, b) => dot(face.normal, b.vector) - dot(face.normal, a.vector))[0].value
    })
  } else {
    faces.slice()
      .sort((a, b) => a.normal[2] - b.normal[2] || a.normal[1] - b.normal[1] || a.normal[0] - b.normal[0])
      .forEach((face, index) => { face.value = FACE_ORDER[key][index] ?? null })
  }

  faces.forEach((face) => {
    face.u = norm(sub(vertices[face.ids[0]], face.center))
    face.v = norm(cross(face.u, face.normal))
    face.radius = face.ids.reduce((sum, index) => sum + mag(sub(vertices[index], face.center)), 0) / face.ids.length
  })
  return { vertices, faces }
}

export const GEOMETRIES = Object.fromEntries(Object.keys(SHAPES).map((key) => [key, geometryFor(key)]))
export const DIE_ORDER = ['d4', 'd6', 'd8', 'd10', 'd100', 'd12', 'd20']
export const DIE_NAMES = { d4: 'D4', d6: 'D6', d8: 'D8', d10: 'D10', d100: 'D%', d12: 'D12', d20: 'D20' }

export function dieKey(sides) {
  return sides === 100 ? 'd100' : `d${sides}`
}

export function dieLabel(sides, value) {
  return sides === 100 && value === 100 ? '00' : String(value)
}
