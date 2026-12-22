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
  assert.match(inlineModule, /rollDiceFormula\(formula,\{d100Mode:'percentile'\}\)/)
  assert.doesNotMatch(inlineModule, /function parseFormula|function evaluateTerms/)
})

test('standalone interface no longer exposes roll history controls', () => {
  assert.doesNotMatch(page, /id="historyList"|id="clearHistory"|<h3>Histórico<\/h3>/)
})
