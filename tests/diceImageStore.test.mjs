import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IDBFactory } from 'fake-indexeddb'
import {
  deleteDiceImage,
  migrateLegacyAppearanceImages,
  readDiceImage,
  storeDiceImage,
} from '../src/appearance/diceImageStore.js'

test('IndexedDB image records survive reads and can be removed', async () => {
  const indexedDB = new IDBFactory()
  const blob = new Blob(['image bytes'], { type: 'image/png' })
  const reference = await storeDiceImage(blob, 'sigilo.png', indexedDB)

  const record = await readDiceImage(reference, indexedDB)
  assert.equal(record.name, 'sigilo.png')
  assert.equal(record.type, 'image/png')
  assert.equal(await record.blob.text(), 'image bytes')

  await deleteDiceImage(reference, indexedDB)
  await assert.rejects(readDiceImage(reference, indexedDB), /imagem salva não foi encontrada/)
})

test('legacy data URLs migrate once and keep global and individual references', async () => {
  const legacyImage = 'data:image/png;base64,AA=='
  const settings = {
    version: 1,
    global: { texture: legacyImage },
    individual: { d20: { texture: legacyImage } },
  }
  const saved = []
  const result = await migrateLegacyAppearanceImages(settings, async (blob, name) => {
    saved.push({ blob, name })
    return 'idb:legacy-image-1'
  })

  assert.equal(result.migratedCount, 1)
  assert.equal(saved.length, 1)
  assert.equal(saved[0].name, 'Imagem importada anteriormente')
  assert.equal(saved[0].blob.type, 'image/png')
  assert.equal(result.settings.global.texture, 'idb:legacy-image-1')
  assert.equal(result.settings.individual.d20.texture, 'idb:legacy-image-1')
  assert.equal(settings.global.texture, legacyImage)
})

test('IndexedDB unavailability is reported instead of silently losing an image', async () => {
  await assert.rejects(
    storeDiceImage(new Blob(['image']), 'sigilo.png', null),
    /IndexedDB não está disponível/,
  )
})
