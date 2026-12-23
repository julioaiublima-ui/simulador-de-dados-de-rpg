import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DEFAULT_DICE_SETTINGS,
  loadDiceSettings,
  saveDiceSettings,
  SETTINGS_STORAGE_KEY,
} from '../src/settings/diceSettings.js'

test('roll settings persist across reloads and validate saved values', () => {
  const storage = {
    value: null,
    getItem(key) {
      assert.equal(key, SETTINGS_STORAGE_KEY)
      return this.value
    },
    setItem(_key, value) { this.value = value },
  }
  const settings = { ...DEFAULT_DICE_SETTINGS, animation: false, sound: false, volume: 0.2, zoom: 1.2 }

  saveDiceSettings(storage, settings)
  assert.deepEqual(loadDiceSettings(storage), settings)
  assert.throws(() => saveDiceSettings(storage, { ...settings, volume: 2 }), /volume salvo/)
})

test('old settings with missing fields receive compatible defaults', () => {
  const storage = { getItem: () => JSON.stringify({ sound: false }) }

  assert.deepEqual(loadDiceSettings(storage), { ...DEFAULT_DICE_SETTINGS, sound: false })
})
