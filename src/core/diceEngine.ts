export type DiceRule = 'normal' | 'advantage' | 'disadvantage' | 'highest'
export type DicePoolModifier = 'kh' | 'kl' | 'dh' | 'dl'
export const SUPPORTED_DICE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const

export type DiceRollOptions = {
  additionalModifier?: number
  d100Mode?: 'standard' | 'percentile'
  rule?: DiceRule
  randomInt?: (maxExclusive: number) => number
}

export type DiceRollGroup =
  | {
      kind: 'constant'
      value: number
      signedValue: number
    }
  | {
      kind: 'dice'
      label: string
      sides: number
      count: number
      sign: 1 | -1
      poolModifier: DicePoolModifier | null
      modifierCount: number | null
      values: number[]
      keptIndices: number[]
      keptValues: number[]
      subtotal: number
      signedSubtotal: number
      termIndex: number
    }

export type DiceRollVisual = {
  key: string
  value: number
  kept: boolean
  termIndex: number
  ordinal: number
}

export type DiceRollResult = {
  formula: string
  values: number[]
  keptValues: number[]
  naturalTotal: number
  modifier: number
  total: number
  detail: string
  groups: DiceRollGroup[]
  visual: DiceRollVisual[]
}

export type DiceRollRecord = DiceRollResult & {
  id: number
  at: string
}

type DiceFormulaTerm =
  | {
      kind: 'dice'
      count: number
      sides: number
      poolModifier: DicePoolModifier | null
      modifierCount: number | null
      sign: 1 | -1
    }
  | {
      kind: 'constant'
      value: number
      sign: 1 | -1
    }

type RollPlan = {
  terms: DiceFormulaTerm[]
  formula: string
}

export class DiceFormulaError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DiceFormulaError'
  }
}

function parseFormula(formula: string): DiceFormulaTerm[] {
  const normalized = formula.toLowerCase().replace(/\s/g, '')
  if (!normalized) throw new DiceFormulaError('Digite uma fórmula, como 1d20+5.')

  const pattern = /([+-]?)(?:(\d*)d(\d+)(?:(kh|kl|dh|dl)(\d+))?|(\d+))/gy
  const terms: DiceFormulaTerm[] = []
  let position = 0
  let totalDice = 0

  while (position < normalized.length) {
    pattern.lastIndex = position
    const match = pattern.exec(normalized)
    if (!match) {
      throw new DiceFormulaError(`Não foi possível interpretar a fórmula perto de "${normalized.slice(position)}".`)
    }

    const sign: 1 | -1 = match[1] === '-' ? -1 : 1
    if (match[3]) {
      const count = Number(match[2] || 1)
      const sides = Number(match[3])
      const poolModifier = (match[4] || null) as DicePoolModifier | null
      const modifierCount = match[5] ? Number(match[5]) : null

      if (!Number.isSafeInteger(count) || count < 1 || count > 100) {
        throw new DiceFormulaError('A quantidade de dados por grupo deve ficar entre 1 e 100.')
      }
      if (!Number.isSafeInteger(sides) || sides < 2 || sides > 1_000_000) {
        throw new DiceFormulaError('Cada dado deve ter entre 2 e 1.000.000 faces.')
      }
      if (!SUPPORTED_DICE_SIDES.some((supportedSides) => supportedSides === sides)) {
        throw new DiceFormulaError(`O modelo d${sides} não está disponível. Use d4, d6, d8, d10, d12, d20 ou d100.`)
      }
      totalDice += count
      if (totalDice > 100) throw new DiceFormulaError('A rolagem pode ter no máximo 100 dados.')
      if (poolModifier && (!Number.isSafeInteger(modifierCount) || !modifierCount || modifierCount > count)) {
        throw new DiceFormulaError('A quantidade do modificador deve ficar entre 1 e o total rolado.')
      }

      terms.push({ kind: 'dice', count, sides, poolModifier, modifierCount, sign })
    } else {
      const value = Number(match[6])
      if (!Number.isSafeInteger(value)) {
        throw new DiceFormulaError('O modificador precisa ser um número inteiro válido.')
      }
      terms.push({ kind: 'constant', value, sign })
    }

    position = pattern.lastIndex
  }

  return terms
}

function secureRandomInt(maxExclusive: number): number {
  const cryptoApi = globalThis.crypto
  if (!cryptoApi?.getRandomValues) return Math.floor(Math.random() * maxExclusive)

  const range = 0x100000000
  const limit = range - (range % maxExclusive)
  const buffer = new Uint32Array(1)
  do cryptoApi.getRandomValues(buffer)
  while (buffer[0] >= limit)
  return buffer[0] % maxExclusive
}

function getRollPlan(formula: string, options: DiceRollOptions): RollPlan {
  const terms = parseFormula(formula)
  const rule = options.rule ?? 'normal'

  if (rule !== 'normal' && rule !== 'advantage' && rule !== 'disadvantage' && rule !== 'highest') {
    throw new DiceFormulaError('A regra de rolagem não é compatível.')
  }

  if (rule === 'advantage' || rule === 'disadvantage') {
    const diceTerms = terms.filter((term): term is Extract<DiceFormulaTerm, { kind: 'dice' }> => term.kind === 'dice')
    if (diceTerms.length !== 1) {
      throw new DiceFormulaError('Vantagem e desvantagem precisam de um único grupo de dados.')
    }
    diceTerms[0].count = Math.max(2, diceTerms[0].count)
    diceTerms[0].poolModifier = rule === 'advantage' ? 'kh' : 'kl'
    diceTerms[0].modifierCount = 1
  }

  if (rule === 'highest' && !terms.some((term) => term.kind === 'dice')) {
    throw new DiceFormulaError('A regra de maior resultado precisa de pelo menos um dado.')
  }

  const additionalModifier = options.additionalModifier ?? 0
  if (!Number.isSafeInteger(additionalModifier)) {
    throw new DiceFormulaError('O bônus adicional precisa ser um número inteiro válido.')
  }

  const constantTotal = terms.reduce(
    (sum, term) => sum + (term.kind === 'constant' ? term.sign * term.value : 0),
    additionalModifier,
  )
  if (!Number.isSafeInteger(constantTotal)) {
    throw new DiceFormulaError('A soma dos modificadores excede o limite permitido.')
  }

  const normalizedTerms: DiceFormulaTerm[] = terms.filter((term) => term.kind === 'dice')
  if (constantTotal !== 0 || !normalizedTerms.length) {
    normalizedTerms.push({
      kind: 'constant',
      value: Math.abs(constantTotal),
      sign: constantTotal < 0 ? -1 : 1,
    })
  }

  const formulaParts = normalizedTerms.map((term, index) => {
    const prefix = term.sign < 0 ? '-' : index > 0 ? '+' : ''
    if (term.kind === 'constant') return `${prefix}${term.value}`
    const modifier = term.poolModifier ? `${term.poolModifier}${term.modifierCount}` : ''
    return `${prefix}${term.count}d${term.sides}${modifier}`
  })

  return { terms: normalizedTerms, formula: formulaParts.join('') }
}

export function formatDiceFormula(formula: string, options: DiceRollOptions = {}): string {
  return getRollPlan(formula, options).formula
}

export function rollDiceFormula(formula: string, options: DiceRollOptions = {}): DiceRollResult {
  const plan = getRollPlan(formula, options)
  const randomInt = options.randomInt ?? secureRandomInt
  const groups: DiceRollGroup[] = []
  const visual: DiceRollVisual[] = []
  const values: number[] = []
  const keptValues: number[] = []
  let naturalTotal = 0
  let modifier = 0

  plan.terms.forEach((term, termIndex) => {
    if (term.kind === 'constant') {
      const signedValue = term.sign * term.value
      modifier += signedValue
      groups.push({ kind: 'constant', value: term.value, signedValue })
      return
    }

    const groupValues = Array.from({ length: term.count }, () => {
      const randomRange = term.sides === 100 && options.d100Mode === 'percentile' ? 10 : term.sides
      const value = randomInt(randomRange)
      if (!Number.isSafeInteger(value) || value < 0 || value >= randomRange) {
        throw new DiceFormulaError('A fonte de aleatoriedade retornou um valor inválido.')
      }
      return term.sides === 100 && options.d100Mode === 'percentile' ? (value + 1) * 10 : value + 1
    })
    const indices = getKeptIndices(groupValues, term.poolModifier, term.modifierCount)
    const selectedValues = indices.map((index) => groupValues[index])
    const subtotal = selectedValues.reduce((sum, value) => sum + value, 0)
    const signedSubtotal = term.sign * subtotal
    const label = `${term.count}d${term.sides}${term.poolModifier ? `${term.poolModifier}${term.modifierCount}` : ''}`

    naturalTotal += signedSubtotal
    values.push(...groupValues)
    keptValues.push(...selectedValues)
    groups.push({
      kind: 'dice',
      label,
      sides: term.sides,
      count: term.count,
      sign: term.sign,
      poolModifier: term.poolModifier,
      modifierCount: term.modifierCount,
      values: groupValues,
      keptIndices: indices,
      keptValues: selectedValues,
      subtotal,
      signedSubtotal,
      termIndex,
    })

    groupValues.forEach((value, ordinal) => {
      visual.push({
        key: term.sides === 100 ? 'd100' : `d${term.sides}`,
        value,
        kept: indices.includes(ordinal),
        termIndex,
        ordinal,
      })
    })
  })

  if (options.rule === 'highest') {
    const highestDie = visual.reduce<DiceRollVisual | undefined>(
      (highest, die) => !highest || die.value > highest.value ? die : highest,
      undefined,
    )
    if (highestDie) {
      naturalTotal = 0
      keptValues.length = 0
      visual.forEach((die) => {
        die.kept = die.termIndex === highestDie.termIndex && die.ordinal === highestDie.ordinal
      })
      groups.forEach((group) => {
        if (group.kind === 'constant') return
        const isWinner = group.termIndex === highestDie.termIndex
        const kept = isWinner ? [highestDie.ordinal] : []
        group.keptIndices = kept
        group.keptValues = isWinner ? [highestDie.value] : []
        group.subtotal = group.keptValues.reduce((sum, value) => sum + value, 0)
        group.signedSubtotal = group.sign * group.subtotal
        naturalTotal += group.signedSubtotal
        keptValues.push(...group.keptValues)
      })
    }
  }

  const total = naturalTotal + modifier
  if (!Number.isSafeInteger(total)) {
    throw new DiceFormulaError('O resultado excede o limite numérico permitido.')
  }

  return {
    formula: plan.formula,
    values,
    keptValues,
    naturalTotal,
    modifier,
    total,
    detail: formatRollDetail(groups, total, options.rule ?? 'normal'),
    groups,
    visual,
  }
}

function getKeptIndices(
  values: number[],
  modifier: DicePoolModifier | null,
  modifierCount: number | null,
): number[] {
  if (!modifier || !modifierCount) return values.map((_, index) => index)

  const ascending = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value || a.index - b.index)
  if (modifier === 'kl') return ascending.slice(0, modifierCount).map(({ index }) => index)
  if (modifier === 'kh') return ascending.slice().reverse().slice(0, modifierCount).map(({ index }) => index)
  if (modifier === 'dl') return ascending.slice(modifierCount).reverse().map(({ index }) => index)
  return ascending.slice(0, values.length - modifierCount).map(({ index }) => index)
}

function formatRollDetail(groups: DiceRollGroup[], total: number, rule: DiceRule): string {
  if (rule === 'highest') {
    const diceGroups = groups.filter((group): group is Extract<DiceRollGroup, { kind: 'dice' }> => group.kind === 'dice')
    const rolledValues = diceGroups.flatMap((group) => group.values)
    const selectedGroup = diceGroups.find((group) => group.keptValues.length > 0)
    const selectedValue = selectedGroup ? selectedGroup.sign * selectedGroup.keptValues[0] : 0
    let expression = selectedValue < 0 ? `− ${Math.abs(selectedValue)}` : String(selectedValue)

    groups.forEach((group) => {
      if (group.kind !== 'constant') return
      expression += group.signedValue < 0
        ? ` − ${Math.abs(group.signedValue)}`
        : ` + ${group.signedValue}`
    })

    return `Maior entre [${rolledValues.join(', ')}] → ${expression} = ${total}`
  }

  const parts: string[] = []
  for (const group of groups) {
    let sign: 1 | -1
    let value: string

    if (group.kind === 'constant') {
      sign = group.signedValue < 0 ? -1 : 1
      value = String(Math.abs(group.signedValue))
    } else {
      sign = group.sign
      const naturalValues = group.values.join(' + ')
      const selectedValues = group.keptValues.join(' + ')
      value = group.keptIndices.length === group.values.length
        ? naturalValues
        : `${naturalValues} → ${selectedValues}`
    }

    const operator = parts.length === 0
      ? sign < 0 ? '− ' : ''
      : sign < 0 ? ' − ' : ' + '
    parts.push(`${operator}${sign < 0 && group.kind === 'dice' ? `(${value})` : value}`)
  }

  return `${parts.join('')} = ${total}`
}
