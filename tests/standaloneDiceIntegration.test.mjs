import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const pagePath = fileURLToPath(new URL('../index.html', import.meta.url))
const page = await readFile(pagePath, 'utf8')
const inlineModule = page.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1]

test('standalone page parses and delegates formula evaluation to the shared engine', () => {
  assert.ok(inlineModule)
  const { diagnostics } = ts.transpileModule(inlineModule, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  })
  const syntaxErrors = (diagnostics ?? []).filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)

  assert.deepEqual(syntaxErrors, [])
  assert.match(inlineModule, /import \{ DiceFormulaError, rollDiceFormula \} from '\.\/src\/core\/diceEngine\.ts'/)
  assert.match(inlineModule, /rollDiceFormula\(formula,\{d100Mode:'percentile',rule\}\)/)
  assert.match(inlineModule, /createDicePhysicsSimulation/)
  assert.match(inlineModule, /import \{ selectDieType \} from '\.\/src\/core\/diceSelection\.js'/)
  assert.match(inlineModule, /physicsRoll\.step/)
  assert.doesNotMatch(inlineModule, /function parseFormula|function evaluateTerms/)
})

test('standalone interface no longer exposes roll history controls', () => {
  assert.doesNotMatch(page, /id="historyList"|id="clearHistory"|<h3>Histórico<\/h3>/)
})

test('standalone rule selector exposes normal, highest, advantage, and disadvantage', () => {
  const options = [...page.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]
    .map(([, value, label]) => ({ value, label }))
    .filter(({ value }) => ['none', 'highest', 'adv', 'dis', 'kh', 'kl', 'dh', 'dl'].includes(value))

  assert.deepEqual(options, [
    { value: 'none', label: 'Normal · somar todos' },
    { value: 'highest', label: 'Maior resultado · usar um só' },
    { value: 'adv', label: 'Vantagem · D20 maior' },
    { value: 'dis', label: 'Desvantagem · D20 menor' },
  ])
  assert.doesNotMatch(page, /id="modifierCount"|Manter maiores|Manter menores|Descartar menores|Descartar maiores/)
})

test('formula is generated from controls and the numeric modifier has dedicated steppers', () => {
  assert.match(page, /id="formulaInput"[^>]*readonly[^>]*aria-readonly="true"/)
  assert.match(page, /<label for="rollBonus">Modificador<\/label>/)
  assert.match(page, /id="rollBonus"[^>]*readonly[^>]*aria-readonly="true"/)
  assert.match(page, /id="decreaseRollBonus"[^>]*aria-label="Diminuir modificador"/)
  assert.match(page, /id="increaseRollBonus"[^>]*aria-label="Aumentar modificador"/)
  assert.match(inlineModule, /function changeRollModifier\(delta\)/)
  assert.match(inlineModule, /runFormula\(buildFormulaFromControls\(\)\)/)
  assert.doesNotMatch(inlineModule, /\$\('formulaInput'\)\.addEventListener\('input'/)
})

test('advantage formulas show only the dice expression without rule explanations', () => {
  assert.match(inlineModule, /function formatFormulaForDisplay\(formula\)/)
  assert.doesNotMatch(inlineModule, /vantagem: mantém o maior|desvantagem: mantém o menor/)
  assert.match(inlineModule, /\.replace\(\/\(\\d\+d20\)\(\?:kh1\|kl1\)\/g,'\$1'\)/)
  assert.match(inlineModule, /\$\('modifierNote'\)\.hidden=mode==='adv'\|\|mode==='dis'/)
  assert.match(inlineModule, /\$\('formulaInput'\)\.value=formatFormulaForDisplay\(formula\)/)
  assert.match(inlineModule, /runFormula\(buildFormulaFromControls\(\)\)/)
  assert.match(inlineModule, /formatFormulaForDisplay\(evaluation\.formula\)/)
})

test('choosing a new die type refreshes the generated formula and prior result', () => {
  assert.match(inlineModule, /dieCounts=selectDieType\(dieCounts,selectedDieType,nextDieType\)/)
  assert.match(inlineModule, /selectedDieType=nextDieType;[\s\S]*?refreshDiceBuilder\(\)/)
})

test('animated rolls hide previous dice values until the final face alignment completes', () => {
  const animation = inlineModule.slice(
    inlineModule.indexOf('function animatePhysicsRoll('),
    inlineModule.indexOf('\nfunction runFormula('),
  )

  assert.match(animation, /Os dados estão rolando; o resultado final aparecerá quando pararem\./)
  assert.match(animation, /breakdownList'\)\.innerHTML='<div class="empty">Aguardando o fim da rolagem para mostrar os valores finais\.<\/div>'/)
  assert.ok(animation.indexOf('Aguardando o fim da rolagem') < animation.indexOf('requestAnimationFrame(animate)'))
})

test('roll sound still plays when animation is disabled or reduced by system preferences', () => {
  const rollFormula = inlineModule.slice(
    inlineModule.indexOf('function runFormula('),
    inlineModule.indexOf('\nfunction setControlsDisabled('),
  )

  assert.match(rollFormula, /else\{playRollSound\(evaluation\.visual\.length\);/)
})

test('result view displays the complete calculation returned by the dice engine', () => {
  assert.match(page, /id="calculationSummary"[^>]*aria-live="polite"/)
  assert.match(inlineModule, /detail:result\.detail/)
  assert.match(inlineModule, /\$\('calculationDetail'\)\.textContent=evaluation\.detail/)
  assert.match(inlineModule, /\$\('calculationSummary'\)\.hidden=false/)
  assert.match(inlineModule, /\$\('calculationSummary'\)\.hidden=true/)
})

test('highest result rule is passed into the dice engine and repeated with the same rule', () => {
  assert.match(inlineModule, /function selectedDiceRule/)
  assert.match(inlineModule, /rollDiceFormula\(formula,\{d100Mode:'percentile',rule\}\)/)
  assert.match(inlineModule, /\.\.\.lastRoll\.meta,label:'Repetição'/)
  assert.match(inlineModule, /maior resultado entre todos/)
  assert.match(inlineModule, /const rule=lastRoll\.meta\.rule==='highest'\?/)
})

test('a face image can be applied to every face of the selected die', () => {
  assert.match(page, /<button id="applyFaceTextureToAll"[^>]*>Aplicar em todas as faces<\/button>/)
  assert.match(inlineModule, /applyPendingImage\('all-faces-from-face'\)/)
  assert.match(inlineModule, /const applyFaceImageToAll=target==='all-faces-from-face'&&edit\?\.target==='face'/)
  assert.match(inlineModule, /for\(const face of DICE_FACE_VALUES\[edit\.die\]\)next=removeFaceTexture\(next,edit\.die,face\)/)
})
