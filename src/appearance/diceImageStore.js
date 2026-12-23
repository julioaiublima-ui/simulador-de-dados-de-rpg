import { IMAGE_REFERENCE_PREFIX, isImageDataUrl, isImageReference } from '../../diceAppearance.js'

const DATABASE_NAME = 'dados-do-destino-images'
const DATABASE_VERSION = 1
const IMAGE_STORE_NAME = 'images'

function openDatabase(factory = globalThis.indexedDB) {
  if (!factory?.open) throw new Error('O armazenamento de imagens IndexedDB não está disponível neste navegador.')

  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(IMAGE_STORE_NAME)) {
        database.createObjectStore(IMAGE_STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir o armazenamento de imagens.'))
    request.onblocked = () => reject(new Error('O armazenamento de imagens está bloqueado por outra aba.'))
  })
}

function imageId(reference) {
  if (!isImageReference(reference)) throw new Error('A referência da imagem não é válida.')
  return reference.slice(IMAGE_REFERENCE_PREFIX.length)
}

function createImageId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export async function storeDiceImage(blob, name, factory = globalThis.indexedDB) {
  if (!(blob instanceof Blob) || blob.size < 1) throw new Error('O arquivo de imagem está vazio.')
  const database = await openDatabase(factory)
  const id = createImageId()
  const reference = `${IMAGE_REFERENCE_PREFIX}${id}`
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(IMAGE_STORE_NAME, 'readwrite')
      transaction.objectStore(IMAGE_STORE_NAME).put({
        id,
        name: typeof name === 'string' && name.trim() ? name.trim() : 'Imagem personalizada',
        type: blob.type,
        blob,
        createdAt: new Date().toISOString(),
      })
      transaction.oncomplete = resolve
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível salvar a imagem.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('O salvamento da imagem foi cancelado.'))
    })
  } finally {
    database.close()
  }
  return reference
}

export async function readDiceImage(reference, factory = globalThis.indexedDB) {
  const id = imageId(reference)
  const database = await openDatabase(factory)
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(IMAGE_STORE_NAME, 'readonly')
      const request = transaction.objectStore(IMAGE_STORE_NAME).get(id)
      request.onsuccess = () => {
        if (!request.result) reject(new Error('A imagem salva não foi encontrada.'))
        else resolve(request.result)
      }
      request.onerror = () => reject(request.error ?? new Error('Não foi possível recuperar a imagem salva.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('A leitura da imagem foi cancelada.'))
    })
  } finally {
    database.close()
  }
}

export async function deleteDiceImage(reference, factory = globalThis.indexedDB) {
  const id = imageId(reference)
  const database = await openDatabase(factory)
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(IMAGE_STORE_NAME, 'readwrite')
      transaction.objectStore(IMAGE_STORE_NAME).delete(id)
      transaction.oncomplete = resolve
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível remover a imagem.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('A remoção da imagem foi cancelada.'))
    })
  } finally {
    database.close()
  }
}

export async function migrateLegacyAppearanceImages(settings, saveImage) {
  const next = JSON.parse(JSON.stringify(settings))
  const migratedReferences = new Map()
  let migratedCount = 0
  const migrateAppearance = async (appearance) => {
    if (typeof appearance.texture !== 'string' || !isImageDataUrl(appearance.texture)) return
    let reference = migratedReferences.get(appearance.texture)
    if (!reference) {
      const blob = imageBlobFromDataUrl(appearance.texture)
      reference = await saveImage(blob, 'Imagem importada anteriormente')
      migratedReferences.set(appearance.texture, reference)
      migratedCount += 1
    }
    appearance.texture = reference
  }

  await migrateAppearance(next.global)
  for (const appearance of Object.values(next.individual)) await migrateAppearance(appearance)
  return { settings: next, migratedCount }
}

function imageBlobFromDataUrl(dataUrl) {
  if (!isImageDataUrl(dataUrl)) throw new Error('A imagem antiga salva não tem um formato compatível.')
  const separator = dataUrl.indexOf(',')
  const mimeType = dataUrl.slice(5, dataUrl.indexOf(';'))
  const binary = atob(dataUrl.slice(separator + 1))
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return new Blob([bytes], { type: mimeType })
}
