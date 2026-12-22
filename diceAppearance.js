export const DICE_MODELS = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']
export const APPEARANCE_STORAGE_KEY = 'toca-do-coelho.dice-appearance-standalone.v1'
export const MAX_IMAGE_SIZE_BYTES = 256 * 1024
export const MAX_IMAGE_PIXELS = 4_000_000
export const MAX_TEXTURE_DATA_URL_LENGTH = 350_000

export const DEFAULT_APPEARANCE = Object.freeze({
  numberColor: '#17131c',
  borderColor: '#a58a5a',
  bodyColor: null,
  opacity: 1,
  palette: 'pearl',
  material: 'resin',
  finish: 'satin',
  texture: null,
  textureScale: 1,
  textureOffsetX: 0,
  textureOffsetY: 0,
})

const PALETTES = ['pearl', 'obsidian', 'amethyst', 'emerald', 'gold', 'crystal']
const MATERIALS = ['resin', 'metal', 'glass', 'stone']
const FINISHES = ['matte', 'satin', 'glossy']
const COLOR_PATTERN = /^#[\da-f]{6}$/i
const IMAGE_DATA_URL_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,[\da-z+/]+={0,2}$/i
const APPEARANCE_PROPERTIES = Object.keys(DEFAULT_APPEARANCE)

export function createDefaultAppearanceSettings() {
  return { version: 1, global: { ...DEFAULT_APPEARANCE }, individual: {} }
}

export function resolveAppearance(settings, die) {
  return { ...settings.global, ...settings.individual[die] }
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
  if (file.size > MAX_IMAGE_SIZE_BYTES) throw new Error('A imagem deve ter no máximo 256 KB.')
}

export function validateImportedImageDimensions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new Error('As dimensões da imagem não são válidas.')
  }
  if (width * height > MAX_IMAGE_PIXELS) throw new Error('A imagem não pode ultrapassar 4 milhões de pixels.')
}

export function isImageDataUrl(value) {
  return typeof value === 'string'
    && value.length <= MAX_TEXTURE_DATA_URL_LENGTH
    && IMAGE_DATA_URL_PATTERN.test(value)
}

export function parseAppearanceSettings(serialized) {
  const parsed = JSON.parse(serialized)
  if (!isRecord(parsed)) throw new Error('O formato das configurações de aparência é inválido.')
  if ('version' in parsed && parsed.version !== 1) {
    throw new Error('A versão das configurações de aparência não é compatível.')
  }

  const global = { ...DEFAULT_APPEARANCE, ...parsePatch(parsed.global ?? {}) }
  const individual = {}
  const storedIndividual = parsed.individual ?? {}
  if (!isRecord(storedIndividual)) throw new Error('As personalizações individuais estão inválidas.')

  for (const [die, value] of Object.entries(storedIndividual)) {
    if (!isDiceModel(die)) throw new Error(`O modelo de dado salvo não é compatível: ${die}.`)
    const overrides = parsePatch(value)
    if (Object.keys(overrides).length) individual[die] = overrides
  }

  return { version: 1, global, individual }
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
    if (value !== null && !isImageDataUrl(value)) throw new Error('A imagem salva deve ser PNG, JPEG ou WebP e ter no máximo 256 KB.')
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
  throw new Error('Propriedade de aparência desconhecida.')
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
