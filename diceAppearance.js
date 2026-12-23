export const DICE_MODELS = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']
export const APPEARANCE_STORAGE_KEY = 'toca-do-coelho.dice-appearance-standalone.v1'
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024
export const MAX_IMAGE_PIXELS = 16_000_000
export const MAX_TEXTURE_DATA_URL_LENGTH = 350_000
export const IMAGE_REFERENCE_PREFIX = 'idb:'

export const DICE_FACE_VALUES = Object.freeze({
  d4: [1, 2, 3, 4],
  d6: [1, 2, 3, 4, 5, 6],
  d8: [1, 2, 3, 4, 5, 6, 7, 8],
  d10: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  d12: Array.from({ length: 12 }, (_, index) => index + 1),
  d20: Array.from({ length: 20 }, (_, index) => index + 1),
  d100: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
})

export const DEFAULT_APPEARANCE = Object.freeze({
  numberColor: '#17131c',
  borderColor: '#a58a5a',
  bodyColor: null,
  opacity: 1,
  palette: 'pearl',
  material: 'resin',
  finish: 'satin',
  texture: null,
  textureFit: 'cover',
  textureScale: 1,
  textureOffsetX: 0,
  textureOffsetY: 0,
  textureRotation: 0,
})

const PALETTES = ['pearl', 'obsidian', 'amethyst', 'emerald', 'gold', 'crystal']
const MATERIALS = ['resin', 'metal', 'glass', 'stone']
const FINISHES = ['matte', 'satin', 'glossy']
const COLOR_PATTERN = /^#[\da-f]{6}$/i
const IMAGE_DATA_URL_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,[\da-z+/]+={0,2}$/i
const IMAGE_REFERENCE_PATTERN = /^idb:[\w-]{8,128}$/
const APPEARANCE_PROPERTIES = Object.keys(DEFAULT_APPEARANCE)

export function createDefaultAppearanceSettings() {
  return { version: 2, global: { ...DEFAULT_APPEARANCE }, individual: {} }
}

export function resolveAppearance(settings, die) {
  const individual = settings.individual[die] ?? {}
  return { ...settings.global, ...individual, faceTextures: { ...individual.faceTextures } }
}

export function updateAppearance(settings, scope, die, property, value) {
  if (!APPEARANCE_PROPERTIES.includes(property)) throw new Error('Propriedade de aparência desconhecida.')
  if (scope !== 'global' && scope !== 'individual') throw new Error('Escopo de aparência desconhecido.')
  if (scope === 'individual' && !isDiceModel(die)) throw new Error('Modelo de dado desconhecido.')
  const validatedValue = validateProperty(property, value)
  const next = {
    ...settings,
    global: { ...settings.global },
    individual: { ...settings.individual },
  }
  if (scope === 'global') {
    next.global[property] = validatedValue
  } else {
    next.individual[die] = { ...next.individual[die], [property]: validatedValue }
  }
  return next
}

export function inheritAppearanceProperty(settings, die, property) {
  if (!isDiceModel(die) || !APPEARANCE_PROPERTIES.includes(property)) throw new Error('Personalização de dado desconhecida.')
  const individual = { ...settings.individual }
  const overrides = { ...individual[die] }
  delete overrides[property]
  if (Object.keys(overrides).length) individual[die] = overrides
  else delete individual[die]
  return { ...settings, individual }
}

export function resetGlobalAppearance(settings) {
  return { ...settings, global: { ...DEFAULT_APPEARANCE } }
}

export function resetIndividualAppearance(settings, die) {
  if (!isDiceModel(die)) throw new Error('Modelo de dado desconhecido.')
  const individual = { ...settings.individual }
  delete individual[die]
  return { ...settings, individual }
}

export function updateFaceTexture(settings, die, face, value) {
  if (!isDiceModel(die) || !DICE_FACE_VALUES[die].includes(Number(face))) {
    throw new Error('A face selecionada não pertence a este modelo de dado.')
  }
  if (!isRecord(value)) throw new Error('A imagem da face não é válida.')
  const faceTexture = validateFaceTexture(value)
  const current = settings.individual[die] ?? {}
  return {
    ...settings,
    individual: {
      ...settings.individual,
      [die]: {
        ...current,
        faceTextures: { ...current.faceTextures, [face]: faceTexture },
      },
    },
  }
}

export function removeFaceTexture(settings, die, face) {
  if (!isDiceModel(die) || !DICE_FACE_VALUES[die].includes(Number(face))) {
    throw new Error('A face selecionada não pertence a este modelo de dado.')
  }
  const individual = { ...settings.individual }
  const current = { ...individual[die] }
  const faceTextures = { ...current.faceTextures }
  delete faceTextures[face]
  if (Object.keys(faceTextures).length) current.faceTextures = faceTextures
  else delete current.faceTextures
  if (Object.keys(current).length) individual[die] = current
  else delete individual[die]
  return { ...settings, individual }
}

export function getAppearanceImageReferences(settings) {
  const references = new Set()
  const collect = (appearance) => {
    if (isImageReference(appearance.texture)) references.add(appearance.texture)
    for (const texture of Object.values(appearance.faceTextures ?? {})) {
      if (isImageReference(texture.imageId)) references.add(texture.imageId)
    }
  }
  collect(settings.global)
  Object.values(settings.individual).forEach(collect)
  return references
}

export function resetAllAppearance() {
  return createDefaultAppearanceSettings()
}

export function isDiceModel(value) {
  return DICE_MODELS.includes(value)
}

export function validateImportedImage(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Escolha uma imagem PNG, JPEG ou WebP.')
  }
  if (file.size <= 0) throw new Error('O arquivo de imagem está vazio.')
  if (file.size > MAX_IMAGE_SIZE_BYTES) throw new Error('A imagem deve ter no máximo 5 MB.')
}

export function validateImportedImageDimensions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new Error('As dimensões da imagem não são válidas.')
  }
  if (width * height > MAX_IMAGE_PIXELS) throw new Error('A imagem não pode ultrapassar 16 milhões de pixels.')
}

export function isImageDataUrl(value) {
  return typeof value === 'string'
    && value.length <= MAX_TEXTURE_DATA_URL_LENGTH
    && IMAGE_DATA_URL_PATTERN.test(value)
}

export function isImageReference(value) {
  return typeof value === 'string' && IMAGE_REFERENCE_PATTERN.test(value)
}

export function parseAppearanceSettings(serialized) {
  const parsed = JSON.parse(serialized)
  if (!isRecord(parsed)) throw new Error('O formato das configurações de aparência é inválido.')
  if ('version' in parsed && parsed.version !== 1 && parsed.version !== 2) {
    throw new Error('A versão das configurações de aparência não é compatível.')
  }

  const global = { ...DEFAULT_APPEARANCE, ...parsePatch(parsed.global ?? {}) }
  const individual = {}
  const storedIndividual = parsed.individual ?? {}
  if (!isRecord(storedIndividual)) throw new Error('As personalizações individuais estão inválidas.')

  for (const [die, value] of Object.entries(storedIndividual)) {
    if (!isDiceModel(die)) throw new Error(`O modelo de dado salvo não é compatível: ${die}.`)
    if (!isRecord(value)) throw new Error('Uma configuração de aparência salva não é válida.')
    const { faceTextures: storedFaceTextures, ...appearancePatch } = value
    const overrides = parsePatch(appearancePatch)
    if (storedFaceTextures !== undefined) {
      overrides.faceTextures = parseFaceTextures(die, storedFaceTextures)
    }
    if (Object.keys(overrides).length) individual[die] = overrides
  }

  return { version: 2, global, individual }
}

export function loadAppearanceSettings(storage) {
  const serialized = storage.getItem(APPEARANCE_STORAGE_KEY)
  return serialized ? parseAppearanceSettings(serialized) : createDefaultAppearanceSettings()
}

export function saveAppearanceSettings(storage, settings) {
  storage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(parseAppearanceSettings(JSON.stringify(settings))))
}

function parsePatch(value) {
  if (!isRecord(value)) throw new Error('Uma configuração de aparência salva não é válida.')
  const patch = {}
  for (const property of APPEARANCE_PROPERTIES) {
    if (!(property in value)) continue
    if (property === 'material' && !('palette' in value) && PALETTES.includes(value.material)) {
      patch.palette = value.material
    } else {
      patch[property] = validateProperty(property, value[property])
    }
  }
  return patch
}

function validateProperty(property, value) {
  if (property === 'numberColor' || property === 'borderColor') {
    if (typeof value !== 'string' || !COLOR_PATTERN.test(value)) throw new Error('Uma cor salva não é válida.')
    return value
  }
  if (property === 'bodyColor') {
    if (value !== null && (typeof value !== 'string' || !COLOR_PATTERN.test(value))) {
      throw new Error('A cor do corpo salva não é válida.')
    }
    return value
  }
  if (property === 'opacity') {
    if (typeof value !== 'number' || value < 0.1 || value > 1) throw new Error('A transparência salva deve estar entre 10% e 100%.')
    return value
  }
  if (property === 'palette') {
    if (!PALETTES.includes(value)) throw new Error('A paleta salva não é reconhecida.')
    return value
  }
  if (property === 'material') {
    if (!MATERIALS.includes(value)) throw new Error('O material salvo não é reconhecido.')
    return value
  }
  if (property === 'finish') {
    if (!FINISHES.includes(value)) throw new Error('O acabamento salvo não é reconhecido.')
    return value
  }
  if (property === 'texture') {
    if (value === null || isImageDataUrl(value) || isImageReference(value)) return value
    throw new Error('A imagem salva deve ser PNG, JPEG ou WebP e ter no máximo 5 MB.')
  }
  if (property === 'textureFit') {
    if (value !== 'cover' && value !== 'contain') throw new Error('O ajuste da imagem não é reconhecido.')
    return value
  }
  if (property === 'textureScale') {
    if (typeof value !== 'number' || value < 0.25 || value > 2) throw new Error('A escala da imagem deve ficar entre 25% e 200%.')
    return value
  }
  if (property === 'textureOffsetX' || property === 'textureOffsetY') {
    if (typeof value !== 'number' || value < -0.5 || value > 0.5) throw new Error('A posição da imagem deve ficar entre -50% e 50%.')
    return value
  }
  if (property === 'textureRotation') {
    if (typeof value !== 'number' || value < -180 || value > 180) throw new Error('A rotação da imagem deve ficar entre -180° e 180°.')
    return value
  }
  throw new Error('Propriedade de aparência desconhecida.')
}

function parseFaceTextures(die, value) {
  if (!isRecord(value)) throw new Error('As imagens das faces estão inválidas.')
  const faceTextures = {}
  for (const [face, texture] of Object.entries(value)) {
    if (!DICE_FACE_VALUES[die].includes(Number(face))) throw new Error(`A face ${face} não pertence ao modelo ${die}.`)
    faceTextures[face] = validateFaceTexture(texture)
  }
  return faceTextures
}

function validateFaceTexture(value) {
  if (!isImageReference(value.imageId)) throw new Error('A imagem da face precisa de uma referência IndexedDB válida.')
  const scale = value.scale ?? 1
  const offsetX = value.offsetX ?? 0
  const offsetY = value.offsetY ?? 0
  const rotation = value.rotation ?? 0
  const fit = value.fit ?? 'cover'
  if (typeof scale !== 'number' || scale < 0.25 || scale > 3) throw new Error('A escala da imagem deve ficar entre 25% e 300%.')
  if (typeof offsetX !== 'number' || offsetX < -0.5 || offsetX > 0.5) throw new Error('A posição horizontal deve ficar entre -50% e 50%.')
  if (typeof offsetY !== 'number' || offsetY < -0.5 || offsetY > 0.5) throw new Error('A posição vertical deve ficar entre -50% e 50%.')
  if (typeof rotation !== 'number' || rotation < -180 || rotation > 180) throw new Error('A rotação da imagem deve ficar entre -180° e 180°.')
  if (fit !== 'cover' && fit !== 'contain') throw new Error('O ajuste da imagem não é reconhecido.')
  return { imageId: value.imageId, scale, offsetX, offsetY, rotation, fit }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
