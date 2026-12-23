export const SETTINGS_STORAGE_KEY = 'dados-do-destino.settings.v1'
export const DEFAULT_DICE_SETTINGS = Object.freeze({
  animation: true,
  sound: true,
  numbers: true,
  speed: 1,
  volume: 0.65,
  glow: 38,
  zoom: 1,
})

const SPEEDS = [0.72, 1, 1.35]

export function loadDiceSettings(storage) {
  const serialized = storage.getItem(SETTINGS_STORAGE_KEY)
  return serialized ? parseDiceSettings(serialized) : { ...DEFAULT_DICE_SETTINGS }
}

export function saveDiceSettings(storage, settings) {
  storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(parseDiceSettings(JSON.stringify(settings))))
}

export function parseDiceSettings(serialized) {
  const parsed = JSON.parse(serialized)
  if (!isRecord(parsed)) throw new Error('As configurações do simulador não têm um formato válido.')
  const settings = { ...DEFAULT_DICE_SETTINGS }
  for (const key of ['animation', 'sound', 'numbers']) {
    if (key in parsed) {
      if (typeof parsed[key] !== 'boolean') throw new Error(`A configuração "${key}" precisa ser verdadeira ou falsa.`)
      settings[key] = parsed[key]
    }
  }
  if ('speed' in parsed) {
    if (typeof parsed.speed !== 'number' || !SPEEDS.includes(parsed.speed)) {
      throw new Error('A velocidade salva não é compatível.')
    }
    settings.speed = parsed.speed
  }
  if ('volume' in parsed) {
    if (typeof parsed.volume !== 'number' || parsed.volume < 0 || parsed.volume > 1) {
      throw new Error('O volume salvo deve ficar entre 0% e 100%.')
    }
    settings.volume = parsed.volume
  }
  if ('glow' in parsed) {
    if (!Number.isSafeInteger(parsed.glow) || parsed.glow < 0 || parsed.glow > 100) {
      throw new Error('A intensidade do brilho salva deve ficar entre 0% e 100%.')
    }
    settings.glow = parsed.glow
  }
  if ('zoom' in parsed) {
    if (typeof parsed.zoom !== 'number' || parsed.zoom < 0.7 || parsed.zoom > 1.35) {
      throw new Error('O zoom salvo deve ficar entre 70% e 135%.')
    }
    settings.zoom = parsed.zoom
  }
  return settings
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
