import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createDefaultAppearanceSettings,
  inheritAppearanceProperty,
  loadAppearanceSettings,
  parseAppearanceSettings,
  resetIndividualAppearance,
  resolveAppearance,
  saveAppearanceSettings,
  updateAppearance,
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
  const global = updateAppearance(createDefaultAppearanceSettings(), 'global', 'd20', 'textureScale', 1.5)
  const individual = updateAppearance(global, 'individual', 'd20', 'textureOffsetX', 0.25)

  saveAppearanceSettings(storage, individual)
  const restored = loadAppearanceSettings(storage)

  assert.equal(resolveAppearance(restored, 'd6').textureScale, 1.5)
  assert.equal(resolveAppearance(restored, 'd20').textureOffsetX, 0.25)
  assert.throws(() => validateImportedImageDimensions(3000, 2000), /4 milhões de pixels/)
})
