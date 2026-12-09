import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'

const require = createRequire(import.meta.url)

test('월급 설정은 월·연 수입 원금과 수령일·선택 시간대를 서버에 전달한다', async () => {
  const calls = [], exports = {}
  const data = { amount: 30000001, incomePeriod: 'annual', monthlyAmount: 2500000, paymentDay: 25, startMonth: '2026-11' }
  const apiClient = {
    get: async (...args) => { calls.push(['get', ...args]); return { data } },
    put: async (...args) => { calls.push(['put', ...args]); return { data } },
  }
  const source = readFileSync(new URL('../src/features/life/salaryApi.ts', import.meta.url), 'utf8')
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: () => ({ apiClient }) })
  assert.equal(await exports.getSalary(), data)
  assert.equal(calls[0][1], '/me/salary')
  for (const incomePeriod of ['monthly', 'annual']) {
    const input = { amount: incomePeriod === 'monthly' ? 2500000 : 30000001, incomePeriod, paymentDay: 25 }
    await exports.saveSalary(input, 'Asia/Seoul')
    const call = calls.at(-1)
    assert.equal(call[0], 'put')
    assert.equal(call[1], '/me/salary')
    assert.equal(call[2], input)
    assert.equal(call[3].params.timeZone, 'Asia/Seoul')
  }
  const input = { autoRegister: false }
  await exports.saveSalary(input, 'Asia/Seoul')
  assert.equal(calls.at(-1)[2], input)
  assert.equal(calls.at(-1)[3].params.timeZone, 'Asia/Seoul')
})

test('변동 월급 선택 시 금액·수령일 없이 기록 방식을 저장한다', async () => {
  const exports = {}, values = [], writes = [], invalidations = [], cached = []
  const user = { user: { id: 'member' }, sessionKey: 'session' }
  let index = 0
  let settings = { amount: 2700000, incomePeriod: 'monthly', paymentDay: 21, startMonth: '2026-11', autoRegister: true }
  const source = readFileSync(new URL('../src/features/life/components/SalaryInfo.tsx', import.meta.url), 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
  vm.runInNewContext(code, { exports, require: (name) => {
    if (name === 'react') return {
      useState(initial) { const slot = index++; if (!(slot in values)) values[slot] = initial; return [values[slot], (value) => { values[slot] = value }] },
      useRef(initial) { const slot = index++; return values[slot] ??= { current: initial } },
    }
    if (name === '@tanstack/react-query') return { useQueryClient: () => ({ setQueryData: (key, value) => cached.push([key, value]) }) }
    if (name === '@/components/ui') return { Button: 'button', AmountInput: 'amount-input' }
    if (name === 'react-router-dom') return { useNavigate: () => () => {} }
    if (name === '@/features/auth') return { useAuthStore: (select) => select(user) }
    if (name === '@/features/onboarding/store') return { useHousingSurveyStore: () => null }
    if (name === '@/features/documents/IncomeDocumentImport') return { SalaryDocumentButton: 'salary-document-button' }
    if (name === '@/lib/apiMode') return { isMockApi: false }
    if (name === '@/lib/apiClient') return { getErrorMessage: (error) => error.message }
    if (name === '@/lib/date') return { won: (amount) => String(amount) }
    if (name === '../useBillingTimeZone') return { useBillingTimeZone: () => ({ resolving: true }) }
    if (name === '../monthlyPeriod') return { deviceTimeZone: () => 'Asia/Seoul' }
    if (name === '../useSalarySettings') return { useSalarySettings: () => ({ data: settings }) }
    if (name === '../ledgerQueries') return {
      salarySettingsKey: (...scope) => ['salary-settings', ...scope],
      invalidateSalaryIncome: async (client, ...scope) => { invalidations.push(scope) },
    }
    if (name === '../salaryApi') return { saveSalary: async (input, zone) => {
      writes.push([input, zone]); settings = { ...settings, ...input }; return settings
    } }
    if (name.endsWith('.css')) return { default: {} }
    return require(name)
  } })
  const find = (predicate) => {
    index = 0
    function visit(node) {
      if (Array.isArray(node)) return node.map(visit).find(Boolean)
      if (!node?.props) return undefined
      if (predicate(node)) return node
      return visit(typeof node.type === 'function' ? node.type(node.props) : node.props.children)
    }
    return visit(exports.SalaryInfo({ startEditing: true }))
  }
  const submit = () => find((node) => node.type === 'button' && node.props.type === 'submit')
  assert.equal(submit().props.disabled, true)
  find((node) => node.type === 'select' && node.props.value === 'automatic').props.onChange({ target: { value: 'manual' } })
  assert.equal(find((node) => node.type === 'amount-input' || node.props.type === 'number'), undefined)
  assert.equal(find((node) => node.type === 'salary-document-button').props.disabled, false)
  assert.ok(find((node) => node.type === 'button' && node.props.children === '수입 직접 입력'))
  assert.equal(submit().props.disabled, false)
  await find((node) => node.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.deepEqual(JSON.parse(JSON.stringify(writes)), [[{ autoRegister: false }, 'Asia/Seoul']])
  assert.deepEqual(invalidations, [['member', 'session']])
  assert.deepEqual(cached, [[['salary-settings', 'member', 'session'], settings]])
  assert.ok(find((node) => node.type === 'dd' && node.props.children === '매달 실제 수령액 기록'))
  assert.equal(find((node) => node.type === 'salary-document-button').props.disabled, false)
})
