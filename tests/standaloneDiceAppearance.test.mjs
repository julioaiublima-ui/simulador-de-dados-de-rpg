import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createDefaultAppearanceSettings,
  getAppearanceImageReferences,
  inheritAppearanceProperty,
  loadAppearanceSettings,
  parseAppearanceSettings,
  removeFaceTexture,
  resetIndividualAppearance,
  resolveAppearance,
  saveAppearanceSettings,
  updateFaceTexture,
  updateAppearance,
  validateImportedImage,
  validateImportedImageDimensions,
} from '../diceAppearance.js'

test('standalone dice inherit global values and keep per-die overrides across global edits', () => {
  const global = updateAppearance(createDefaultAppearanceSettings(), 'global', 'd20', 'bodyColor', '#e7d4a9')
  const individual = updateAppearance(global, 'individual', 'd20', 'numberColor', '#17131c')
  const withMaterial = updateAppearance(individual, 'individual', 'd20', 'material', 'glass')
  const changedGlobal = updateAppearance(withMaterial, 'global', 'd20', 'bodyColor', '#c4b099')

  assert.equal(resolveAppearance(changedGlobal, 'd20').bodyColor, '#c4b099')
  assert.equal(resolveAppearance(changedGlobal, 'd20').numberColor, '#17131c')
  assert.equal(resolveAppearance(changedGlobal, 'd20').material, 'glass')
  assert.equal(resolveAppearance(changedGlobal, 'd20').palette, 'pearl')
  assert.equal(resolveAppearance(changedGlobal, 'd6').bodyColor, '#c4b099')
})

test('removing a property override restores inheritance and resetting one die preserves others', () => {
  const settings = updateAppearance(
    updateAppearance(createDefaultAppearanceSettings(), 'individual', 'd20', 'bodyColor', '#e7d4a9'),
    'individual',
    'd6',
    'numberColor',
    '#101010',
  )

  const inherited = inheritAppearanceProperty(settings, 'd20', 'bodyColor')
  assert.equal(resolveAppearance(inherited, 'd20').bodyColor, inherited.global.bodyColor)
  assert.deepEqual(resetIndividualAppearance(inherited, 'd6').individual, {})
})

test('standalone appearance settings persist and validate supported image data', () => {
  const storage = {
    value: null,
    getItem() { return this.value },
    setItem(_key, value) { this.value = value },
  }
  const settings = updateAppearance(
    createDefaultAppearanceSettings(),
    'global',
    'd20',
    'texture',
    'data:image/png;base64,AAAA',
  )

  saveAppearanceSettings(storage, settings)
  assert.deepEqual(loadAppearanceSettings(storage), settings)
  const legacy = parseAppearanceSettings(JSON.stringify({ global: { material: 'gold' } }))
  assert.equal(legacy.global.palette, 'gold')
  assert.equal(legacy.global.material, 'resin')
  assert.throws(
    () => updateAppearance(settings, 'global', 'd20', 'texture', 'data:image/svg+xml;base64,AAAA'),
    /PNG, JPEG ou WebP/,
  )
})

test('standalone texture framing settings inherit and persist', () => {
  const storage = {
    value: null,
    getItem() { return this.value },
    setItem(_key, value) { this.value = value },
  }
  const global = updateAppearance(updateAppearance(createDefaultAppearanceSettings(), 'global', 'd20', 'textureScale', 1.5), 'global', 'd20', 'textureRotation', 90)
  const individual = updateAppearance(global, 'individual', 'd20', 'textureOffsetX', 0.25)

  saveAppearanceSettings(storage, individual)
  const restored = loadAppearanceSettings(storage)

  assert.equal(resolveAppearance(restored, 'd6').textureScale, 1.5)
  assert.equal(resolveAppearance(restored, 'd6').textureRotation, 90)
  assert.equal(resolveAppearance(restored, 'd20').textureOffsetX, 0.25)
  assert.throws(() => validateImportedImageDimensions(5000, 4000), /16 milhões de pixels/)
  assert.throws(() => updateAppearance(global, 'global', 'd20', 'textureRotation', 181), /rotação/)
})

test('face images are isolated by die and use the percentile face labels', () => {
  let settings = createDefaultAppearanceSettings()
  settings = updateFaceTexture(settings, 'd20', 20, { imageId: 'idb:d20-face-20' })
  settings = updateFaceTexture(settings, 'd100', 100, { imageId: 'idb:d100-face-100', rotation: 45, fit: 'contain' })

  assert.equal(resolveAppearance(settings, 'd20').faceTextures['20'].imageId, 'idb:d20-face-20')
  assert.equal(resolveAppearance(settings, 'd100').faceTextures['100'].imageId, 'idb:d100-face-100')
  assert.equal(resolveAppearance(settings, 'd100').faceTextures['100'].rotation, 45)
  assert.deepEqual([...getAppearanceImageReferences(settings)].sort(), ['idb:d100-face-100', 'idb:d20-face-20'])

  const withoutD20 = removeFaceTexture(settings, 'd20', 20)
  assert.equal(resolveAppearance(withoutD20, 'd20').faceTextures['20'], undefined)
  assert.equal(resolveAppearance(withoutD20, 'd100').faceTextures['100'].imageId, 'idb:d100-face-100')
})

test('invalid face assignments and out-of-range image framing are rejected', () => {
  const settings = createDefaultAppearanceSettings()
  assert.throws(() => updateFaceTexture(settings, 'd100', 1, { imageId: 'idb:img-1' }), /não pertence/)
  assert.throws(() => updateFaceTexture(settings, 'd20', 20, { imageId: 'data:image/png;base64,AA==' }), /IndexedDB/)
  assert.throws(() => updateFaceTexture(settings, 'd20', 20, { imageId: 'idb:image-123', scale: 4 }), /escala/)
})

test('legacy appearance version and base64 textures remain readable for migration', () => {
  const legacyTexture = 'data:image/png;base64,AA=='
  const parsed = parseAppearanceSettings(JSON.stringify({
    version: 1,
    global: { texture: legacyTexture },
    individual: { d20: { texture: legacyTexture } },
  }))

  assert.equal(parsed.version, 2)
  assert.equal(parsed.global.texture, legacyTexture)
  assert.equal(parsed.individual.d20.texture, legacyTexture)
})

test('image validation rejects unsupported, empty, and oversized files', () => {
  assert.throws(() => validateImportedImage({ type: 'image/svg+xml', size: 100 }), /PNG, JPEG ou WebP/)
  assert.throws(() => validateImportedImage({ type: 'image/png', size: 0 }), /vazio/)
  assert.throws(() => validateImportedImage({ type: 'image/png', size: 5 * 1024 * 1024 + 1 }), /5 MB/)
  assert.throws(() => validateImportedImageDimensions(0, 20), /dimensões/)
})
