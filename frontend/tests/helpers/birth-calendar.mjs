import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const exports = {}
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../../src/lib/birthCalendar.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports, require: () => JSON.parse(readFileSync(new URL('../../../shared/korean-lunar-years.json', import.meta.url), 'utf8')) })
export const birthCalendar = exports
